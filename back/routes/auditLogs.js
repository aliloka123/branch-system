const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', (_req, res) => {
  db.all(
    `SELECT id, module, action, summary, actor, created_at
     FROM audit_logs
     ORDER BY id DESC
     LIMIT 200`,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل جلب سجل العمليات', error: err.message });
      }
      return res.json({ ok: true, data: rows || [] });
    }
  );
});

module.exports = router;