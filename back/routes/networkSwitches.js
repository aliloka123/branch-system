const express = require('express');
const db = require('../db');
const { recordAudit } = require('../utils/audit');
const router = express.Router();

// جلب جميع السويتشات
router.get('/', (_req, res) => {
  db.all(
    `SELECT * FROM network_switches ORDER BY id DESC`,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({
          ok: false,
          message: 'تعذر جلب بيانات كروكي الشبكة',
          error: err.message,
        });
      }
      return res.json({ ok: true, data: rows || [] });
    }
  );
});

// إضافة سويتش جديد
router.post('/', (req, res) => {
  const {
    name,
    location_name = 'غير محدد',
    ip_address = '',
    ports = '',
    uplink = '',
    notes = '',
    actor = 'مسؤول الفرع',
  } = req.body || {};

  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return res.status(400).json({
      ok: false,
      message: 'يرجى إدخال اسم السويتش أو نقطة الربط',
    });
  }

  db.run(
    `INSERT INTO network_switches (name, location_name, ip_address, ports, uplink, notes, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      cleanName,
      String(location_name || 'غير محدد').trim(),
      String(ip_address || '').trim(),
      String(ports || '').trim(),
      String(uplink || '').trim(),
      String(notes || '').trim(),
      String(actor || 'مسؤول الفرع').trim(),
    ],
    function (err) {
      if (err) {
        return res.status(500).json({
          ok: false,
          message: 'تعذر إضافة السويتش',
          error: err.message,
        });
      }
      const newId = this.lastID;
      db.get(
        `SELECT * FROM network_switches WHERE id = ?`,
        [newId],
        (_err, row) => {
          if (_err || !row) {
            return res.status(500).json({
              ok: false,
              message: 'تعذر استرجاع السويتش بعد الإضافة',
            });
          }
          recordAudit(
            'كروكي الشبكة',
            'إضافة',
            `إضافة سويتش (${cleanName}) في (${location_name || 'غير محدد'})`,
            actor
          );
          return res.status(201).json({ ok: true, data: row });
        }
      );
    }
  );
});

// تحديث سويتش موجود
router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف السويتش غير صالح' });
  }

  const {
    name,
    location_name,
    ip_address,
    ports,
    uplink,
    notes,
    actor = 'مسؤول الفرع',
  } = req.body || {};

  db.run(
    `UPDATE network_switches
     SET name = COALESCE(?, name),
         location_name = COALESCE(?, location_name),
         ip_address = COALESCE(?, ip_address),
         ports = COALESCE(?, ports),
         uplink = COALESCE(?, uplink),
         notes = COALESCE(?, notes)
     WHERE id = ?`,
    [
      name ? String(name).trim() : null,
      location_name ? String(location_name).trim() : null,
      ip_address ? String(ip_address).trim() : null,
      ports ? String(ports).trim() : null,
      uplink ? String(uplink).trim() : null,
      notes ? String(notes).trim() : null,
      id,
    ],
    function (err) {
      if (err) {
        return res.status(500).json({
          ok: false,
          message: 'تعذر تحديث السويتش',
          error: err.message,
        });
      }
      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'السويتش غير موجود' });
      }
      db.get(
        `SELECT * FROM network_switches WHERE id = ?`,
        [id],
        (_err, row) => {
          recordAudit(
            'كروكي الشبكة',
            'تعديل',
            `تعديل بيانات السويتش (معرف: ${id})`,
            actor
          );
          return res.json({ ok: true, data: row });
        }
      );
    }
  );
});

// حذف سويتش
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف السويتش غير صالح' });
  }

  db.get(`SELECT name FROM network_switches WHERE id = ?`, [id], (err, row) => {
    if (err) {
      return res.status(500).json({
        ok: false,
        message: 'خطأ في البحث عن السويتش',
        error: err.message,
      });
    }
    if (!row) {
      return res.status(404).json({ ok: false, message: 'السويتش غير موجود' });
    }

    db.run(`DELETE FROM network_switches WHERE id = ?`, [id], function (delErr) {
      if (delErr) {
        return res.status(500).json({
          ok: false,
          message: 'تعذر حذف السويتش',
          error: delErr.message,
        });
      }
      recordAudit(
        'كروكي الشبكة',
        'حذف',
        `حذف سويتش (${row.name})`,
        'مسؤول الفرع'
      );
      return res.json({ ok: true, message: 'تم حذف السويتش بنجاح' });
    });
  });
});

module.exports = router;