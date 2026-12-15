const express = require('express');
const db = require('../db');
const router = express.Router();

// جلب جميع أذون الصرف
router.get('/', (_req, res) => {
  db.all(
    `SELECT * FROM paper_issue_vouchers ORDER BY id DESC`,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ 
          ok: false, 
          message: 'تعذر جلب أذون صرف الورق', 
          error: err.message 
        });
      }
      return res.json({ ok: true, data: rows || [] });
    }
  );
});

// إضافة إذن صرف ورق جديد
router.post('/', (req, res) => {
  const {
    voucher_number,
    issue_date,
    custody_item_id,
    item_name,
    target_entity,
    recipient_name,
    approver_name,
    unit_type,
    quantity,
    sheets_count,
    reams_count,
    stock_deducted,
    notes,
    actor,
  } = req.body || {};

  if (!issue_date || !target_entity || !recipient_name) {
    return res.status(400).json({
      ok: false,
      message: 'يرجى استكمال التاريخ والجهة المستفيدة واسم المستلم',
    });
  }

  const qtyNum = Number(quantity);
  if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
    return res.status(400).json({
      ok: false,
      message: 'الكمية يجب أن تكون رقماً أكبر من صفر',
    });
  }

  db.run(
    `INSERT INTO paper_issue_vouchers (
      voucher_number,
      issue_date,
      custody_item_id,
      item_name,
      target_entity,
      recipient_name,
      approver_name,
      unit_type,
      quantity,
      sheets_count,
      reams_count,
      stock_deducted,
      notes,
      actor
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      (voucher_number || '').trim() || 'بدون رقم',
      String(issue_date).trim(),
      custody_item_id || null,
      (item_name || '').trim() || 'ورق تصوير / طباعة',
      String(target_entity).trim(),
      String(recipient_name).trim(),
      (approver_name || '').trim() || 'العقيد البير سامي',
      unit_type === 'ورقة' ? 'ورقة' : 'رزمة',
      qtyNum,
      Number(sheets_count || 0),
      Number(reams_count || 0),
      stock_deducted ? 1 : 0,
      (notes || '').trim(),
      (actor || '').trim() || 'مسؤول الفرع',
    ],
    function (err) {
      if (err) {
        return res.status(500).json({ 
          ok: false, 
          message: 'تعذر حفظ إذن الصرف', 
          error: err.message 
        });
      }

      const newId = this.lastID;
      db.get(
        `SELECT * FROM paper_issue_vouchers WHERE id = ?`,
        [newId],
        (_err, row) => {
          if (_err || !row) {
            return res.status(500).json({ 
              ok: false, 
              message: 'تعذر استرجاع إذن الصرف بعد الحفظ' 
            });
          }
          return res.status(201).json({ ok: true, data: row });
        }
      );
    }
  );
});

// حذف إذن صرف ورق
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, message: 'معرف الإذن غير صالح' });
  }

  db.run(
    `DELETE FROM paper_issue_vouchers WHERE id = ?`,
    [id],
    function (err) {
      if (err) {
        return res.status(500).json({ 
          ok: false, 
          message: 'تعذر حذف إذن الصرف', 
          error: err.message 
        });
      }
      if (this.changes === 0) {
        return res.status(404).json({ ok: false, message: 'إذن الصرف غير موجود' });
      }
      return res.json({ ok: true, message: 'تم حذف إذن الصرف بنجاح' });
    }
  );
});

module.exports = router;