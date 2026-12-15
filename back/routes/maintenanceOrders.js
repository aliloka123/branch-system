const express = require('express');
const db = require('../db');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

const ALLOWED_PRIORITIES = ['عادي', 'عاجل', 'طارئ'];
const ALLOWED_STATUSES = ['مفتوح', 'جاري العمل', 'مكتمل'];

function getActor(req) {
  return (req.body && req.body.actor) || req.headers['x-actor'] || 'مسؤول الفرع';
}

router.get('/', (_req, res) => {
  db.all('SELECT * FROM maintenance_orders ORDER BY id DESC', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل جلب أوامر الصيانة', error: err.message });
    }
    return res.json({ ok: true, data: rows });
  });
});

router.post('/', (req, res) => {
  const {
    title,
    equipment_name,
    priority = 'عادي',
    status = 'مفتوح',
    assigned_to = '',
    notes = '',
  } = req.body;

  if (!title || !title.trim() || !equipment_name || !equipment_name.trim()) {
    return res.status(400).json({ ok: false, message: 'عنوان المهمة واسم المعدة حقول مطلوبة' });
  }

  if (!ALLOWED_PRIORITIES.includes(priority)) {
    return res.status(400).json({ ok: false, message: 'درجة الأولوية غير صالحة' });
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'حالة أمر الصيانة غير صالحة' });
  }

  const sql = `
    INSERT INTO maintenance_orders (title, equipment_name, priority, status, assigned_to, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sql,
    [
      title.trim(),
      equipment_name.trim(),
      priority,
      status,
      (assigned_to || '').trim(),
      (notes || '').trim(),
    ],
    function onInsert(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل إنشاء أمر الصيانة', error: err.message });
      }

      recordAudit(
        'أوامر الصيانة',
        'إضافة',
        `إنشاء أمر صيانة: ${title.trim()} (${equipment_name.trim()})`,
        getActor(req)
      );

      db.get('SELECT * FROM maintenance_orders WHERE id = ?', [this.lastID], (selectErr, row) => {
        if (selectErr) {
          return res.status(201).json({ ok: true, id: this.lastID });
        }
        return res.status(201).json({ ok: true, data: row });
      });
    }
  );
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف أمر الصيانة غير صالح' });
  }

  const { title, equipment_name, priority, status, assigned_to, notes } = req.body;

  if (!title || !title.trim() || !equipment_name || !equipment_name.trim()) {
    return res.status(400).json({ ok: false, message: 'عنوان المهمة واسم المعدة حقول مطلوبة' });
  }

  if (!ALLOWED_PRIORITIES.includes(priority)) {
    return res.status(400).json({ ok: false, message: 'درجة الأولوية غير صالحة' });
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'حالة أمر الصيانة غير صالحة' });
  }

  const sql = `
    UPDATE maintenance_orders
    SET title = ?, equipment_name = ?, priority = ?, status = ?, assigned_to = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(
    sql,
    [
      title.trim(),
      equipment_name.trim(),
      priority,
      status,
      (assigned_to || '').trim(),
      (notes || '').trim(),
      id,
    ],
    function onUpdate(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل تحديث أمر الصيانة', error: err.message });
      }

      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'أمر الصيانة غير موجود' });
      }

      recordAudit(
        'أوامر الصيانة',
        'تعديل',
        `تحديث أمر صيانة: ${title.trim()} (الحالة: ${status})`,
        getActor(req)
      );

      db.get('SELECT * FROM maintenance_orders WHERE id = ?', [id], (selectErr, row) => {
        if (selectErr) {
          return res.json({ ok: true, id });
        }
        return res.json({ ok: true, data: row });
      });
    }
  );
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف أمر الصيانة غير صالح' });
  }

  db.get('SELECT title FROM maintenance_orders WHERE id = ?', [id], (findErr, existing) => {
    if (findErr) {
      return res.status(500).json({ ok: false, message: 'فشل حذف أمر الصيانة', error: findErr.message });
    }

    db.run('DELETE FROM maintenance_orders WHERE id = ?', [id], function onDelete(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل حذف أمر الصيانة', error: err.message });
      }
      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'أمر الصيانة غير موجود' });
      }

      const label = existing ? existing.title : `رقم #${id}`;
      recordAudit('أوامر الصيانة', 'حذف', `حذف أمر صيانة: ${label}`, getActor(req));

      return res.json({ ok: true, message: 'تم حذف أمر الصيانة بنجاح' });
    });
  });
});

module.exports = router;