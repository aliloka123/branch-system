const express = require('express');
const db = require('../db');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

function getActor(req) {
  return (req.body && req.body.actor) || req.headers['x-actor'] || 'مسؤول الفرع';
}

router.get('/', (_req, res) => {
  const sql = `
    SELECT
      t.*,
      e.name AS equipment_name,
      e.serial_number
    FROM equipment_transfers t
    LEFT JOIN equipment e ON e.id = t.equipment_id
    ORDER BY t.id DESC
  `;

  db.all(sql, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل جلب سجل نقل الأجهزة', error: err.message });
    }
    return res.json({ ok: true, data: rows });
  });
});

router.post('/', (req, res) => {
  const {
    equipment_id,
    to_location,
    to_custodian = '',
    transfer_date,
    notes = '',
  } = req.body || {};

  const actor = getActor(req);
  const eqId = Number(equipment_id);
  const cleanToLocation = String(to_location || '').trim();
  const cleanToCustodian = String(to_custodian || '').trim();
  const cleanDate = String(transfer_date || '').trim() || new Date().toISOString().slice(0, 10);
  const cleanNotes = String(notes || '').trim();

  if (!Number.isInteger(eqId) || eqId <= 0) {
    return res.status(400).json({ ok: false, message: 'يرجى اختيار الجهاز أو المعدة' });
  }
  if (!cleanToLocation) {
    return res.status(400).json({ ok: false, message: 'الموقع الجديد مطلوب' });
  }

  db.get('SELECT * FROM equipment WHERE id = ?', [eqId], (findErr, eq) => {
    if (findErr) {
      return res.status(500).json({ ok: false, message: 'فشل التحقق من الجهاز', error: findErr.message });
    }
    if (!eq) {
      return res.status(404).json({ ok: false, message: 'الجهاز غير موجود' });
    }

    const fromLocation = eq.location_name || '';
    const fromCustodian = eq.custodian_name || '';
    const nextCustodian = cleanToCustodian || fromCustodian;

    const insertSql = `
      INSERT INTO equipment_transfers (
        equipment_id, from_location, to_location, from_custodian, to_custodian,
        transfer_date, notes, created_by
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.run(
      insertSql,
      [eqId, fromLocation, cleanToLocation, fromCustodian, nextCustodian, cleanDate, cleanNotes, actor],
      function onInsert(insErr) {
        if (insErr) {
          return res.status(500).json({ ok: false, message: 'فشل تسجيل عملية النقل', error: insErr.message });
        }

        const transferId = this.lastID;

        db.run(
          `UPDATE equipment
           SET location_name = ?, custodian_name = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [cleanToLocation, nextCustodian, eqId],
          (updErr) => {
            if (updErr) {
              return res.status(500).json({ ok: false, message: 'فشل تحديث موقع الجهاز', error: updErr.message });
            }

            recordAudit(
              'نقل الأجهزة',
              'نقل',
              `نقل الجهاز (${eq.name}) من (${fromLocation || 'غير محدد'}) إلى (${cleanToLocation})`,
              actor
            );

            const fetchTransferSql = `
              SELECT t.*, e.name AS equipment_name, e.serial_number
              FROM equipment_transfers t
              LEFT JOIN equipment e ON e.id = t.equipment_id
              WHERE t.id = ?
            `;

            db.get(fetchTransferSql, [transferId], (_tErr, transferRow) => {
              db.get('SELECT * FROM equipment WHERE id = ?', [eqId], (_eErr, eqRow) => {
                return res.status(201).json({
                  ok: true,
                  data: {
                    transfer: transferRow,
                    equipment: eqRow,
                  },
                });
              });
            });
          }
        );
      }
    );
  });
});

module.exports = router;