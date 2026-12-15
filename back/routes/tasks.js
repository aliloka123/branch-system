const express = require('express');
const db = require('../db');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

const ALLOWED_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const ALLOWED_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled'];

function getActor(req) {
  return (req.body && req.body.actor) || req.headers['x-actor'] || 'مسؤول الفرع';
}

router.get('/', (_req, res) => {
  db.all('SELECT * FROM tasks ORDER BY id DESC', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل جلب مهام الفرع', error: err.message });
    }
    return res.json({ ok: true, data: rows });
  });
});

router.post('/', (req, res) => {
  const {
    title,
    requester_section = '',
    assigned_to = '',
    priority = 'medium',
    status = 'pending',
    due_date = '',
    notes = '',
  } = req.body || {};

  const actor = getActor(req);

  if (!title || !String(title).trim()) {
    return res.status(400).json({ ok: false, message: 'عنوان المهمة مطلوب' });
  }
  if (!ALLOWED_PRIORITIES.includes(priority)) {
    return res.status(400).json({ ok: false, message: 'أولوية المهمة غير صالحة' });
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'حالة المهمة غير صالحة' });
  }

  const cleanTitle = String(title).trim();
  const cleanSection = String(requester_section || '').trim();
  const cleanAssignee = String(assigned_to || '').trim();
  const cleanDueDate = String(due_date || '').trim();
  const cleanNotes = String(notes || '').trim();

  const sql = `
    INSERT INTO tasks (
      title, requester_section, assigned_to, priority, status,
      due_date, notes, created_by, updated_by
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sql,
    [cleanTitle, cleanSection, cleanAssignee, priority, status, cleanDueDate, cleanNotes, actor, actor],
    function onInsert(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل إضافة المهمة', error: err.message });
      }

      const assigneeText = cleanAssignee ? ` — المكلف: ${cleanAssignee}` : '';
      recordAudit('مهام الفرع', 'إضافة', `إضافة مهمة: ${cleanTitle}${assigneeText}`, actor);

      db.get('SELECT * FROM tasks WHERE id = ?', [this.lastID], (selectErr, row) => {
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
    return res.status(400).json({ ok: false, message: 'معرف المهمة غير صالح' });
  }

  const {
    title,
    requester_section = '',
    assigned_to = '',
    priority = 'medium',
    status = 'pending',
    due_date = '',
    notes = '',
  } = req.body || {};

  const actor = getActor(req);

  if (!title || !String(title).trim()) {
    return res.status(400).json({ ok: false, message: 'عنوان المهمة مطلوب' });
  }
  if (!ALLOWED_PRIORITIES.includes(priority)) {
    return res.status(400).json({ ok: false, message: 'أولوية المهمة غير صالحة' });
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'حالة المهمة غير صالحة' });
  }

  const cleanTitle = String(title).trim();
  const cleanSection = String(requester_section || '').trim();
  const cleanAssignee = String(assigned_to || '').trim();
  const cleanDueDate = String(due_date || '').trim();
  const cleanNotes = String(notes || '').trim();

  const sql = `
    UPDATE tasks
    SET title = ?, requester_section = ?, assigned_to = ?, priority = ?, status = ?,
        due_date = ?, notes = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(
    sql,
    [cleanTitle, cleanSection, cleanAssignee, priority, status, cleanDueDate, cleanNotes, actor, id],
    function onUpdate(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل تحديث المهمة', error: err.message });
      }
      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'المهمة غير موجودة' });
      }

      recordAudit('مهام الفرع', 'تعديل', `تحديث مهمة: ${cleanTitle} (الحالة: ${status})`, actor);

      db.get('SELECT * FROM tasks WHERE id = ?', [id], (selectErr, row) => {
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
    return res.status(400).json({ ok: false, message: 'معرف المهمة غير صالح' });
  }

  const actor = getActor(req);

  db.get('SELECT title FROM tasks WHERE id = ?', [id], (findErr, existing) => {
    if (findErr) {
      return res.status(500).json({ ok: false, message: 'فشل حذف المهمة', error: findErr.message });
    }

    db.run('DELETE FROM tasks WHERE id = ?', [id], function onDelete(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل حذف المهمة', error: err.message });
      }
      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'المهمة غير موجودة' });
      }

      const label = existing ? existing.title : `رقم #${id}`;
      recordAudit('مهام الفرع', 'حذف', `حذف مهمة: ${label}`, actor);

      return res.json({ ok: true, message: 'تم حذف المهمة بنجاح' });
    });
  });
});

module.exports = router;