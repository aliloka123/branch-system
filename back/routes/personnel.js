const express = require('express');
const db = require('../db');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

const ALLOWED_STATUSES = ['نشط', 'إجازة', 'مأمورية', 'منتدب'];

function getActor(req) {
  return (req.body && req.body.actor) || req.headers['x-actor'] || 'مسؤول الفرع';
}

router.get('/', (_req, res) => {
  db.all('SELECT * FROM personnel ORDER BY id DESC', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل جلب بيانات الأفراد', error: err.message });
    }
    return res.json({ ok: true, data: rows });
  });
});

router.post('/', (req, res) => {
  const {
    full_name,
    rank_title,
    service_number = '',
    department,
    status = 'نشط',
    notes = '',
  } = req.body;

  if (!full_name || !full_name.trim() || !rank_title || !rank_title.trim() || !department || !department.trim()) {
    return res.status(400).json({ ok: false, message: 'الاسم والرتبة والقسم حقول مطلوبة' });
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'حالة الفرد غير صالحة' });
  }

  const sql = `
    INSERT INTO personnel (full_name, rank_title, service_number, department, status, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sql,
    [
      full_name.trim(),
      rank_title.trim(),
      (service_number || '').trim(),
      department.trim(),
      status,
      (notes || '').trim(),
    ],
    function onInsert(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل إضافة الفرد', error: err.message });
      }

      recordAudit(
        'الأفراد',
        'إضافة',
        `إضافة الفرد: ${rank_title.trim()} / ${full_name.trim()}`,
        getActor(req)
      );

      db.get('SELECT * FROM personnel WHERE id = ?', [this.lastID], (selectErr, row) => {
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
    return res.status(400).json({ ok: false, message: 'معرف الفرد غير صالح' });
  }

  const { full_name, rank_title, service_number = '', department, status, notes = '' } = req.body;

  if (!full_name || !full_name.trim() || !rank_title || !rank_title.trim() || !department || !department.trim()) {
    return res.status(400).json({ ok: false, message: 'الاسم والرتبة والقسم حقول مطلوبة' });
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'حالة الفرد غير صالحة' });
  }

  const sql = `
    UPDATE personnel
    SET full_name = ?, rank_title = ?, service_number = ?, department = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(
    sql,
    [
      full_name.trim(),
      rank_title.trim(),
      (service_number || '').trim(),
      department.trim(),
      status,
      (notes || '').trim(),
      id,
    ],
    function onUpdate(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل تحديث بيانات الفرد', error: err.message });
      }

      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'الفرد غير موجود' });
      }

      recordAudit(
        'الأفراد',
        'تعديل',
        `تحديث بيانات الفرد: ${rank_title.trim()} / ${full_name.trim()} (${status})`,
        getActor(req)
      );

      db.get('SELECT * FROM personnel WHERE id = ?', [id], (selectErr, row) => {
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
    return res.status(400).json({ ok: false, message: 'معرف الفرد غير صالح' });
  }

  db.get('SELECT full_name, rank_title FROM personnel WHERE id = ?', [id], (findErr, existing) => {
    if (findErr) {
      return res.status(500).json({ ok: false, message: 'فشل حذف الفرد', error: findErr.message });
    }

    db.run('DELETE FROM personnel WHERE id = ?', [id], function onDelete(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل حذف الفرد', error: err.message });
      }
      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'الفرد غير موجود' });
      }

      const label = existing ? `${existing.rank_title} / ${existing.full_name}` : `رقم #${id}`;
      recordAudit('الأفراد', 'حذف', `حذف سجل الفرد: ${label}`, getActor(req));

      return res.json({ ok: true, message: 'تم حذف الفرد بنجاح' });
    });
  });
});

module.exports = router;