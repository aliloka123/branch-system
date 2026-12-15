const express = require('express');
const db = require('../db');
const { recordAudit } = require('../utils/audit');

const router = express.Router();

const ALLOWED_STATUSES = ['سليم', 'تحت الصيانة', 'مستهلك'];

function getActor(req) {
  return (req.body && req.body.actor) || req.headers['x-actor'] || 'مسؤول الفرع';
}

router.get('/', (_req, res) => {
  db.all('SELECT * FROM equipment ORDER BY id DESC', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل جلب بيانات العهدة والمعدات', error: err.message });
    }
    return res.json({ ok: true, data: rows });
  });
});

router.post('/', (req, res) => {
  const {
    name,
    serial_number = '',
    category,
    quantity = 1,
    status = 'سليم',
    location_name = '',
    ip_address = '',
    domain_name = '',
    custodian_name = '',
    notes = '',
  } = req.body;

  const qtyNumber = Number(quantity);
  if (!name || !name.trim() || !category || !category.trim()) {
    return res.status(400).json({ ok: false, message: 'اسم الجهاز والفئة حقول مطلوبة' });
  }
  if (!Number.isInteger(qtyNumber) || qtyNumber < 0) {
    return res.status(400).json({ ok: false, message: 'الكمية يجب أن تكون رقماً صحيحاً أكبر من أو يساوي صفر' });
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'حالة الجهاز غير صالحة' });
  }

  const cleanName = name.trim();
  const cleanLocation = (location_name || '').trim();
  const cleanIp = (ip_address || '').trim();
  const cleanDomain = (domain_name || '').trim();

  const sql = `
    INSERT INTO equipment (
      name, serial_number, category, quantity, status,
      location_name, ip_address, domain_name, custodian_name, notes
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sql,
    [
      cleanName,
      (serial_number || '').trim(),
      category.trim(),
      qtyNumber,
      status,
      cleanLocation,
      cleanIp,
      cleanDomain,
      (custodian_name || '').trim(),
      (notes || '').trim(),
    ],
    function onInsert(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل إضافة الجهاز', error: err.message });
      }

      const locText = cleanLocation ? ` — المكان: ${cleanLocation}` : '';
      const ipText = cleanIp ? ` — IP: ${cleanIp}` : '';
      const domText = cleanDomain ? ` — الدومين: ${cleanDomain}` : '';

      recordAudit(
        'العهدة والمعدات',
        'إضافة',
        `إضافة الجهاز: ${cleanName} (العدد: ${qtyNumber})${locText}${ipText}${domText}`,
        getActor(req)
      );

      db.get('SELECT * FROM equipment WHERE id = ?', [this.lastID], (selectErr, row) => {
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
    return res.status(400).json({ ok: false, message: 'معرف الجهاز غير صالح' });
  }

  const {
    name,
    serial_number = '',
    category,
    quantity = 1,
    status,
    location_name = '',
    ip_address = '',
    domain_name = '',
    custodian_name = '',
    notes = '',
  } = req.body;

  const qtyNumber = Number(quantity);
  if (!name || !name.trim() || !category || !category.trim()) {
    return res.status(400).json({ ok: false, message: 'اسم الجهاز والفئة حقول مطلوبة' });
  }
  if (!Number.isInteger(qtyNumber) || qtyNumber < 0) {
    return res.status(400).json({ ok: false, message: 'الكمية يجب أن تكون رقماً صحيحاً أكبر من أو يساوي صفر' });
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ ok: false, message: 'حالة الجهاز غير صالحة' });
  }

  const cleanName = name.trim();
  const cleanLocation = (location_name || '').trim();
  const cleanIp = (ip_address || '').trim();
  const cleanDomain = (domain_name || '').trim();

  const sql = `
    UPDATE equipment
    SET name = ?, serial_number = ?, category = ?, quantity = ?, status = ?,
        location_name = ?, ip_address = ?, domain_name = ?, custodian_name = ?, notes = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(
    sql,
    [
      cleanName,
      (serial_number || '').trim(),
      category.trim(),
      qtyNumber,
      status,
      cleanLocation,
      cleanIp,
      cleanDomain,
      (custodian_name || '').trim(),
      (notes || '').trim(),
      id,
    ],
    function onUpdate(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل تحديث بيانات الجهاز', error: err.message });
      }
      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'الجهاز غير موجود' });
      }

      const locText = cleanLocation ? ` — المكان: ${cleanLocation}` : '';
      const ipText = cleanIp ? ` — IP: ${cleanIp}` : '';
      const domText = cleanDomain ? ` — الدومين: ${cleanDomain}` : '';

      recordAudit(
        'العهدة والمعدات',
        'تعديل',
        `تحديث الجهاز: ${cleanName} (العدد: ${qtyNumber}، الحالة: ${status})${locText}${ipText}${domText}`,
        getActor(req)
      );

      db.get('SELECT * FROM equipment WHERE id = ?', [id], (selectErr, row) => {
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
    return res.status(400).json({ ok: false, message: 'معرف الجهاز غير صالح' });
  }

  db.get('SELECT name, location_name FROM equipment WHERE id = ?', [id], (findErr, existing) => {
    if (findErr) {
      return res.status(500).json({ ok: false, message: 'فشل حذف الجهاز', error: findErr.message });
    }

    db.run('DELETE FROM equipment WHERE id = ?', [id], function onDelete(err) {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل حذف الجهاز', error: err.message });
      }
      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'الجهاز غير موجود' });
      }

      const label = existing
        ? `${existing.name}${existing.location_name ? ` (${existing.location_name})` : ''}`
        : `رقم #${id}`;
      recordAudit('العهدة والمعدات', 'حذف', `حذف الجهاز: ${label}`, getActor(req));

      return res.json({ ok: true, message: 'تم حذف الجهاز بنجاح' });
    });
  });
});

module.exports = router;