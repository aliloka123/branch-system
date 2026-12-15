const express = require('express');
const db = require('../db');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

const ALLOWED_TYPES = ['building', 'workshop', 'office', 'warehouse', 'room'];

function getActor(req) {
  return (req.body && req.body.actor) || req.headers['x-actor'] || 'مسؤول الفرع';
}

router.get('/', (_req, res) => {
  const sql = `
    SELECT
      l.id,
      l.name,
      l.type,
      l.parent_id,
      p.name AS parent_name,
      l.description,
      l.created_by,
      l.updated_by,
      l.created_at,
      l.updated_at
    FROM locations l
    LEFT JOIN locations p ON p.id = l.parent_id
    ORDER BY l.id DESC
  `;

  db.all(sql, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل جلب قائمة المواقع', error: err.message });
    }
    return res.json({ ok: true, data: rows });
  });
});

router.post('/', (req, res) => {
  const { name, type = 'workshop', parent_id = null, description = '' } = req.body || {};
  const actor = getActor(req);

  if (!name || !String(name).trim()) {
    return res.status(400).json({ ok: false, message: 'اسم الموقع مطلوب' });
  }
  if (!ALLOWED_TYPES.includes(type)) {
    return res.status(400).json({ ok: false, message: 'نوع الموقع غير صالح' });
  }

  const cleanParentId =
    parent_id === '' || parent_id === null || parent_id === undefined ? null : Number(parent_id);

  if (cleanParentId !== null && (!Number.isInteger(cleanParentId) || cleanParentId <= 0)) {
    return res.status(400).json({ ok: false, message: 'الموقع الأب غير صالح' });
  }

  const cleanName = String(name).trim();
  const cleanDesc = String(description || '').trim();

  const sql = `
    INSERT INTO locations (name, type, parent_id, description, created_by, updated_by)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.run(sql, [cleanName, type, cleanParentId, cleanDesc, actor, actor], function onInsert(err) {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل إضافة الموقع', error: err.message });
    }

    recordAudit('المواقع', 'إضافة', `إضافة الموقع: ${cleanName} (${type})`, actor);

    const selectSql = `
      SELECT
        l.id, l.name, l.type, l.parent_id, p.name AS parent_name,
        l.description, l.created_by, l.updated_by, l.created_at, l.updated_at
      FROM locations l
      LEFT JOIN locations p ON p.id = l.parent_id
      WHERE l.id = ?
    `;

    db.get(selectSql, [this.lastID], (selectErr, row) => {
      if (selectErr) {
        return res.status(201).json({ ok: true, id: this.lastID });
      }
      return res.status(201).json({ ok: true, data: row });
    });
  });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف الموقع غير صالح' });
  }

  const { name, type = 'workshop', parent_id = null, description = '' } = req.body || {};
  const actor = getActor(req);

  if (!name || !String(name).trim()) {
    return res.status(400).json({ ok: false, message: 'اسم الموقع مطلوب' });
  }
  if (!ALLOWED_TYPES.includes(type)) {
    return res.status(400).json({ ok: false, message: 'نوع الموقع غير صالح' });
  }

  const cleanParentId =
    parent_id === '' || parent_id === null || parent_id === undefined ? null : Number(parent_id);

  if (cleanParentId === id) {
    return res.status(400).json({ ok: false, message: 'لا يمكن جعل الموقع تابعاً لنفسه' });
  }
  if (cleanParentId !== null && (!Number.isInteger(cleanParentId) || cleanParentId <= 0)) {
    return res.status(400).json({ ok: false, message: 'الموقع الأب غير صالح' });
  }

  const cleanName = String(name).trim();
  const cleanDesc = String(description || '').trim();

  const sql = `
    UPDATE locations
    SET name = ?, type = ?, parent_id = ?, description = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(sql, [cleanName, type, cleanParentId, cleanDesc, actor, id], function onUpdate(err) {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل تحديث الموقع', error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ ok: false, message: 'الموقع غير موجود' });
    }

    recordAudit('المواقع', 'تعديل', `تحديث الموقع: ${cleanName} (${type})`, actor);

    const selectSql = `
      SELECT
        l.id, l.name, l.type, l.parent_id, p.name AS parent_name,
        l.description, l.created_by, l.updated_by, l.created_at, l.updated_at
      FROM locations l
      LEFT JOIN locations p ON p.id = l.parent_id
      WHERE l.id = ?
    `;

    db.get(selectSql, [id], (selectErr, row) => {
      if (selectErr) {
        return res.json({ ok: true, id });
      }
      return res.json({ ok: true, data: row });
    });
  });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف الموقع غير صالح' });
  }

  const actor = getActor(req);

  db.get('SELECT COUNT(*) AS cnt FROM locations WHERE parent_id = ?', [id], (childErr, childRow) => {
    if (childErr) {
      return res.status(500).json({ ok: false, message: 'فشل التحقق من المواقع الفرعية', error: childErr.message });
    }
    if (childRow && childRow.cnt > 0) {
      return res.status(400).json({ ok: false, message: 'لا يمكن حذف موقع يضم مواقع فرعية تابعة له' });
    }

    db.get('SELECT name FROM locations WHERE id = ?', [id], (findErr, existing) => {
      if (findErr) {
        return res.status(500).json({ ok: false, message: 'فشل حذف الموقع', error: findErr.message });
      }
      if (!existing) {
        return res.status(404).json({ ok: false, message: 'الموقع غير موجود' });
      }

      db.get('SELECT COUNT(*) AS eqCnt FROM equipment WHERE location_name = ?', [existing.name], (eqErr, eqRow) => {
        if (eqErr) {
          return res.status(500).json({ ok: false, message: 'فشل التحقق من الأجهزة المرتبطة', error: eqErr.message });
        }
        if (eqRow && eqRow.eqCnt > 0) {
          return res.status(400).json({
            ok: false,
            message: `لا يمكن حذف الموقع لوجود ${eqRow.eqCnt} سجل أجهزة مسجل به`,
          });
        }

        db.run('DELETE FROM locations WHERE id = ?', [id], function onDelete(delErr) {
          if (delErr) {
            return res.status(500).json({ ok: false, message: 'فشل حذف الموقع', error: delErr.message });
          }

          recordAudit('المواقع', 'حذف', `حذف الموقع: ${existing.name}`, actor);
          return res.json({ ok: true, message: 'تم حذف الموقع بنجاح' });
        });
      });
    });
  });
});

module.exports = router;