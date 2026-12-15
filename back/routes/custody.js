const express = require('express');
const db = require('../db');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

const ALLOWED_MOVEMENT_TYPES = ['in', 'out', 'return'];

function getActor(req) {
  return (req.body && req.body.actor) || req.headers['x-actor'] || 'مسؤول الفرع';
}

function logCustodyHistory(entity, entityId, action, changedBy, changesObj, reason = '') {
  db.run(
    `INSERT INTO custody_history (entity, entity_id, action, changed_by, changes_json, reason)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [entity, entityId, action, changedBy, JSON.stringify(changesObj || {}), reason || ''],
    (err) => {
      if (err) {
        console.error('Failed to write custody_history:', err.message);
      }
    }
  );
}

function computeBalanceFromMovements(movements) {
  let balance = 0;
  for (const m of movements) {
    if (m.is_cancelled) continue;
    const qty = Number(m.quantity) || 0;
    if (m.movement_type === 'in' || m.movement_type === 'return') {
      balance += qty;
    } else if (m.movement_type === 'out' || m.movement_type === 'reversal') {
      balance -= qty;
    }
  }
  return balance;
}

function recalculateItemBalance(itemId, callback) {
  db.all(
    'SELECT movement_type, quantity, is_cancelled FROM custody_movements WHERE item_id = ? ORDER BY id ASC',
    [itemId],
    (err, movs) => {
      if (err) return callback(err);
      const balance = computeBalanceFromMovements(movs || []);
      db.run(
        'UPDATE custody_items SET current_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [balance, itemId],
        (updErr) => callback(updErr, balance)
      );
    }
  );
}

// جلب الأصناف
router.get('/items', (_req, res) => {
  db.all(
    'SELECT * FROM custody_items WHERE is_deleted = 0 ORDER BY id DESC',
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل جلب أصناف المخزن', error: err.message });
      }
      return res.json({ ok: true, data: rows });
    }
  );
});

// إضافة صنف جديد
router.post('/items', (req, res) => {
  const {
    item_code,
    name,
    category = '',
    unit = 'قطعة',
    opening_balance = 0,
    min_quantity = 5,
    reorder_quantity = 10,
    lead_time_days = 7,
    alert_enabled = 1,
  } = req.body || {};

  const actor = getActor(req);
  const cleanCode = String(item_code || '').trim();
  const cleanName = String(name || '').trim();

  if (!cleanCode || !cleanName) {
    return res.status(400).json({ ok: false, message: 'كود الصنف واسم الصنف حقول مطلوبة' });
  }

  const openQty = Number(opening_balance) || 0;
  const minQty = Number(min_quantity);
  const reorderQty = Number(reorder_quantity);
  const leadDays = Number(lead_time_days);

  if (openQty < 0 || !Number.isInteger(openQty)) {
    return res.status(400).json({ ok: false, message: 'الرصيد الافتتاحي يجب أن يكون رقماً صحيحاً غير سالب' });
  }
  if (!Number.isInteger(minQty) || minQty < 0) {
    return res.status(400).json({ ok: false, message: 'الحد الأدنى يجب أن يكون رقماً صحيحاً غير سالب' });
  }

  const sql = `
    INSERT INTO custody_items (
      item_code, name, category, unit, current_balance,
      min_quantity, reorder_quantity, lead_time_days, alert_enabled,
      created_by, updated_by
    )
    VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sql,
    [
      cleanCode,
      cleanName,
      String(category || '').trim(),
      String(unit || 'قطعة').trim() || 'قطعة',
      minQty,
      Number.isInteger(reorderQty) && reorderQty >= 0 ? reorderQty : 10,
      Number.isInteger(leadDays) && leadDays >= 0 ? leadDays : 7,
      alert_enabled ? 1 : 0,
      actor,
      actor,
    ],
    function onInsert(err) {
      if (err) {
        if (err.message && err.message.includes('UNIQUE')) {
          return res.status(400).json({ ok: false, message: 'كود الصنف مستخدم مسبقاً' });
        }
        return res.status(500).json({ ok: false, message: 'فشل إضافة الصنف', error: err.message });
      }

      const itemId = this.lastID;

      const finishCreate = () => {
        logCustodyHistory('item', itemId, 'create', actor, {
          item_code: cleanCode,
          name: cleanName,
          opening_balance: openQty,
          min_quantity: minQty,
        });
        recordAudit('عهدة المخزن', 'إضافة', `إضافة صنف مخزني: ${cleanName} (${cleanCode})`, actor);

        db.get('SELECT * FROM custody_items WHERE id = ?', [itemId], (selectErr, row) => {
          if (selectErr) {
            return res.status(201).json({ ok: true, id: itemId });
          }
          return res.status(201).json({ ok: true, data: row });
        });
      };

      if (openQty > 0) {
        const today = new Date().toISOString().slice(0, 10);
        db.run(
          `INSERT INTO custody_movements (
            item_id, movement_type, quantity, reference_number, receiver_name,
            movement_date, notes, created_by, updated_by
          )
          VALUES (?, 'in', ?, 'OPENING', 'رصيد افتتاحي', ?, 'رصيد افتتاحي عند إنشاء الصنف', ?, ?)`,
          [itemId, openQty, today, actor, actor],
          (movErr) => {
            if (movErr) {
              return res.status(500).json({ ok: false, message: 'فشل تسجيل الرصيد الافتتاحي', error: movErr.message });
            }
            recalculateItemBalance(itemId, (balErr) => {
              if (balErr) {
                return res.status(500).json({ ok: false, message: 'فشل احتساب الرصيد', error: balErr.message });
              }
              return finishCreate();
            });
          }
        );
      } else {
        return finishCreate();
      }
    }
  );
});

// تعديل بيانات صنف
router.put('/items/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف الصنف غير صالح' });
  }

  const actor = getActor(req);
  const { name, category = '', unit = 'قطعة', min_quantity = 5, alert_enabled = 1 } = req.body || {};

  if (!name || !String(name).trim()) {
    return res.status(400).json({ ok: false, message: 'اسم الصنف مطلوب' });
  }

  const minQty = Number(min_quantity);
  if (!Number.isInteger(minQty) || minQty < 0) {
    return res.status(400).json({ ok: false, message: 'الحد الأدنى يجب أن يكون رقماً صحيحاً غير سالب' });
  }

  db.get('SELECT * FROM custody_items WHERE id = ? AND is_deleted = 0', [id], (findErr, existing) => {
    if (findErr) {
      return res.status(500).json({ ok: false, message: 'فشل تحديث الصنف', error: findErr.message });
    }
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'الصنف غير موجود' });
    }

    const cleanName = String(name).trim();
    const cleanCategory = String(category || '').trim();
    const cleanUnit = String(unit || 'قطعة').trim() || 'قطعة';
    const cleanAlert = alert_enabled ? 1 : 0;

    db.run(
      `UPDATE custody_items
       SET name = ?, category = ?, unit = ?, min_quantity = ?, alert_enabled = ?,
           updated_by = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [cleanName, cleanCategory, cleanUnit, minQty, cleanAlert, actor, id],
      (updErr) => {
        if (updErr) {
          return res.status(500).json({ ok: false, message: 'فشل تحديث الصنف', error: updErr.message });
        }

        logCustodyHistory('item', id, 'update', actor, {
          before: {
            name: existing.name,
            category: existing.category,
            unit: existing.unit,
            min_quantity: existing.min_quantity,
            alert_enabled: existing.alert_enabled,
          },
          after: {
            name: cleanName,
            category: cleanCategory,
            unit: cleanUnit,
            min_quantity: minQty,
            alert_enabled: cleanAlert,
          },
        });

        recordAudit('عهدة المخزن', 'تعديل', `تحديث الصنف المخزني: ${cleanName}`, actor);

        db.get('SELECT * FROM custody_items WHERE id = ?', [id], (_sErr, row) => {
          return res.json({ ok: true, data: row });
        });
      }
    );
  });
});

// جلب الحركات المخزنية
router.get('/movements', (_req, res) => {
  const sql = `
    SELECT
      m.*,
      i.name AS item_name,
      i.item_code,
      i.unit
    FROM custody_movements m
    JOIN custody_items i ON i.id = m.item_id
    ORDER BY m.id DESC
  `;

  db.all(sql, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل جلب حركات المخزن', error: err.message });
    }
    return res.json({ ok: true, data: rows });
  });
});

// تسجيل حركة (توريد / صرف / ارتجاع)
router.post('/movements', (req, res) => {
  const {
    item_id,
    movement_type,
    quantity,
    reference_number = '',
    receiver_name = '',
    movement_date,
    notes = '',
  } = req.body || {};

  const actor = getActor(req);
  const itemId = Number(item_id);
  const qty = Number(quantity);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    return res.status(400).json({ ok: false, message: 'يرجى اختيار الصنف المخزني' });
  }
  if (!ALLOWED_MOVEMENT_TYPES.includes(movement_type)) {
    return res.status(400).json({ ok: false, message: 'نوع الحركة غير صالح' });
  }
  if (!Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ ok: false, message: 'الكمية يجب أن تكون رقماً صحيحاً أكبر من صفر' });
  }

  const cleanDate = String(movement_date || '').trim() || new Date().toISOString().slice(0, 10);
  const cleanRef = String(reference_number || '').trim();
  const cleanReceiver = String(receiver_name || '').trim();
  const cleanNotes = String(notes || '').trim();

  db.get('SELECT * FROM custody_items WHERE id = ? AND is_deleted = 0', [itemId], (itemErr, item) => {
    if (itemErr) {
      return res.status(500).json({ ok: false, message: 'فشل التحقق من الصنف', error: itemErr.message });
    }
    if (!item) {
      return res.status(404).json({ ok: false, message: 'الصنف غير موجود' });
    }

    db.all(
      'SELECT movement_type, quantity, is_cancelled FROM custody_movements WHERE item_id = ?',
      [itemId],
      (movErr, existingMovs) => {
        if (movErr) {
          return res.status(500).json({ ok: false, message: 'فشل حساب رصيد الصنف', error: movErr.message });
        }

        const currentBal = computeBalanceFromMovements(existingMovs || []);
        const delta = movement_type === 'out' ? -qty : qty;
        const nextBal = currentBal + delta;

        if (nextBal < 0) {
          return res.status(400).json({
            ok: false,
            message: `الرصيد المتاح (${currentBal}) لا يكفي لصرف (${qty}) — لا يُسمح برصيد سالب`,
          });
        }

        const insertSql = `
          INSERT INTO custody_movements (
            item_id, movement_type, quantity, reference_number, receiver_name,
            movement_date, notes, created_by, updated_by
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        db.run(
          insertSql,
          [itemId, movement_type, qty, cleanRef, cleanReceiver, cleanDate, cleanNotes, actor, actor],
          function onInsertMov(insErr) {
            if (insErr) {
              return res.status(500).json({ ok: false, message: 'فشل تسجيل الحركة المخزنية', error: insErr.message });
            }

            const movId = this.lastID;
            recalculateItemBalance(itemId, (balErr, updatedBalance) => {
              if (balErr) {
                return res.status(500).json({ ok: false, message: 'فشل تحديث رصيد الصنف', error: balErr.message });
              }

              logCustodyHistory('movement', movId, 'create', actor, {
                item_id: itemId,
                item_name: item.name,
                movement_type,
                quantity: qty,
                reference_number: cleanRef,
                receiver_name: cleanReceiver,
                movement_date: cleanDate,
                resulting_balance: updatedBalance,
              });

              recordAudit(
                'عهدة المخزن',
                'إضافة',
                `حركة (${movement_type}) على الصنف ${item.name}: الكمية ${qty} — الرصيد الجديد: ${updatedBalance}`,
                actor
              );

              const fetchMovSql = `
                SELECT m.*, i.name AS item_name, i.item_code, i.unit
                FROM custody_movements m
                JOIN custody_items i ON i.id = m.item_id
                WHERE m.id = ?
              `;

              db.get(fetchMovSql, [movId], (_fErr, movRow) => {
                db.get('SELECT * FROM custody_items WHERE id = ?', [itemId], (_iErr, itemRow) => {
                  return res.status(201).json({
                    ok: true,
                    data: {
                      movement: movRow,
                      item: itemRow,
                    },
                  });
                });
              });
            });
          }
        );
      }
    );
  });
});

// إلغاء حركة بسبب إلزامي مع إنشاء حركة عكسية
router.post('/movements/:id/cancel', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف الحركة غير صالح' });
  }

  const actor = getActor(req);
  const reason = String((req.body && req.body.reason) || '').trim();

  if (!reason) {
    return res.status(400).json({ ok: false, message: 'سبب الإلغاء إلزامي لتوثيق العملية' });
  }

  db.get(
    `SELECT m.*, i.name AS item_name
     FROM custody_movements m
     JOIN custody_items i ON i.id = m.item_id
     WHERE m.id = ?`,
    [id],
    (findErr, mov) => {
      if (findErr) {
        return res.status(500).json({ ok: false, message: 'فشل إلغاء الحركة', error: findErr.message });
      }
      if (!mov) {
        return res.status(404).json({ ok: false, message: 'الحركة غير موجودة' });
      }
      if (mov.is_cancelled) {
        return res.status(400).json({ ok: false, message: 'هذه الحركة ملغاة مسبقاً' });
      }
      if (mov.movement_type === 'reversal') {
        return res.status(400).json({ ok: false, message: 'لا يمكن إلغاء حركة عكسية مباشرة' });
      }

      db.all(
        'SELECT movement_type, quantity, is_cancelled FROM custody_movements WHERE item_id = ?',
        [mov.item_id],
        (balErr, allMovs) => {
          if (balErr) {
            return res.status(500).json({ ok: false, message: 'فشل التحقق من الرصيد', error: balErr.message });
          }

          const currentBal = computeBalanceFromMovements(allMovs || []);
          const qty = Number(mov.quantity) || 0;

          // إذا كانت الحركة توريداً أو ارتجاعاً، فإلغاؤها ينقص الرصيد
          const cancelDelta = mov.movement_type === 'in' || mov.movement_type === 'return' ? -qty : qty;
          const nextBal = currentBal + cancelDelta;

          if (nextBal < 0) {
            return res.status(400).json({
              ok: false,
              message: `تعذر إلغاء الحركة لأن ذلك سيؤدي إلى رصيد سالب (${nextBal}) للصنف ${mov.item_name}`,
            });
          }

          db.run(
            `UPDATE custody_movements
             SET is_cancelled = 1, cancelled_reason = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [reason, actor, id],
            (updErr) => {
              if (updErr) {
                return res.status(500).json({ ok: false, message: 'فشل تحديث حالة الحركة', error: updErr.message });
              }

              const today = new Date().toISOString().slice(0, 10);
              db.run(
                `INSERT INTO custody_movements (
                  item_id, movement_type, quantity, reference_number, receiver_name,
                  movement_date, notes, reversed_movement_id, created_by, updated_by
                )
                VALUES (?, 'reversal', ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                  mov.item_id,
                  qty,
                  `REV-${id}`,
                  mov.receiver_name || '',
                  today,
                  `حركة عكسية لإلغاء الحركة #${id}: ${reason}`,
                  id,
                  actor,
                  actor,
                ],
                function onRevInsert(revErr) {
                  if (revErr) {
                    return res.status(500).json({ ok: false, message: 'فشل إنشاء الحركة العكسية', error: revErr.message });
                  }

                  const revId = this.lastID;
                  recalculateItemBalance(mov.item_id, (recalcErr, finalBalance) => {
                    if (recalcErr) {
                      return res.status(500).json({ ok: false, message: 'فشل تحديث الرصيد', error: recalcErr.message });
                    }

                    logCustodyHistory(
                      'movement',
                      id,
                      'cancel',
                      actor,
                      {
                        cancelled_movement_id: id,
                        reversal_movement_id: revId,
                        item_id: mov.item_id,
                        item_name: mov.item_name,
                        quantity: qty,
                        resulting_balance: finalBalance,
                      },
                      reason
                    );

                    recordAudit(
                      'عهدة المخزن',
                      'حذف',
                      `إلغاء حركة #${id} للصنف ${mov.item_name} (السبب: ${reason}) — الرصيد: ${finalBalance}`,
                      actor
                    );

                    return res.json({
                      ok: true,
                      message: 'تم إلغاء الحركة وإنشاء حركة عكسية بنجاح',
                    });
                  });
                }
              );
            }
          );
        }
      );
    }
  );
});

// جلب سجل تاريخ العهدة
router.get('/history', (_req, res) => {
  db.all(
    'SELECT * FROM custody_history ORDER BY id DESC LIMIT 200',
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل جلب سجل تاريخ العهدة', error: err.message });
      }
      return res.json({ ok: true, data: rows });
    }
  );
});

module.exports = router;