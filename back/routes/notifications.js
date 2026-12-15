const express = require('express');
const db = require('../db');
const { addSseClient, evaluateStockAndTaskAlerts } = require('../services/stockAlerts');

const router = express.Router();

router.get('/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write(`data: ${JSON.stringify({ event: 'connected', at: new Date().toISOString() })}\n\n`);
  addSseClient(res);
});

router.get('/', (_req, res) => {
  const sql = `
    SELECT
      n.*,
      r.read_at,
      r.snoozed_until,
      r.acknowledged_by,
      r.acknowledged_at
    FROM notifications n
    LEFT JOIN notification_recipients r
      ON r.notification_id = n.id AND r.user_key = 'default'
    WHERE (r.snoozed_until IS NULL OR datetime(r.snoozed_until) <= datetime('now'))
    ORDER BY n.id DESC
    LIMIT 100
  `;

  db.all(sql, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل جلب الإشعارات', error: err.message });
    }
    return res.json({ ok: true, data: rows || [] });
  });
});

router.post('/evaluate', (_req, res) => {
  evaluateStockAndTaskAlerts((err) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'فشل تحديث التنبيهات الذكية', error: err.message });
    }
    return res.json({ ok: true, message: 'تم تحديث التنبيهات والتوقعات بنجاح' });
  });
});

router.post('/:id/read', (req, res) => {
  const id = Number(req.params.id);
  db.run(
    `INSERT INTO notification_recipients (notification_id, user_key, read_at)
     VALUES (?, 'default', datetime('now'))
     ON CONFLICT(notification_id, user_key)
     DO UPDATE SET read_at = COALESCE(notification_recipients.read_at, datetime('now'))`,
    [id],
    (err) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل تحديد الإشعار كمقروء', error: err.message });
      }
      return res.json({ ok: true });
    }
  );
});

router.post('/read-all', (_req, res) => {
  db.run(
    `INSERT OR IGNORE INTO notification_recipients (notification_id, user_key)
     SELECT id, 'default' FROM notifications`,
    [],
    () => {
      db.run(
        `UPDATE notification_recipients
         SET read_at = COALESCE(read_at, datetime('now'))
         WHERE user_key = 'default'`,
        [],
        (err) => {
          if (err) {
            return res.status(500).json({ ok: false, message: 'فشل تحديد الكل كمقروء', error: err.message });
          }
          return res.json({ ok: true });
        }
      );
    }
  );
});

router.post('/:id/ack', (req, res) => {
  const id = Number(req.params.id);
  const actor = (req.body && req.body.actor) || 'مسؤول الفرع';
  db.run(
    `INSERT INTO notification_recipients (notification_id, user_key, read_at, acknowledged_by, acknowledged_at)
     VALUES (?, 'default', datetime('now'), ?, datetime('now'))
     ON CONFLICT(notification_id, user_key)
     DO UPDATE SET
       read_at = COALESCE(notification_recipients.read_at, datetime('now')),
       acknowledged_by = excluded.acknowledged_by,
       acknowledged_at = datetime('now')`,
    [id, actor],
    (err) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل تأكيد استلام التنبيه', error: err.message });
      }
      return res.json({ ok: true });
    }
  );
});

router.post('/:id/snooze', (req, res) => {
  const id = Number(req.params.id);
  const days = Math.max(1, Math.min(30, Number(req.body && req.body.days) || 1));
  db.run(
    `INSERT INTO notification_recipients (notification_id, user_key, snoozed_until)
     VALUES (?, 'default', datetime('now', '+' || ? || ' days'))
     ON CONFLICT(notification_id, user_key)
     DO UPDATE SET snoozed_until = datetime('now', '+' || ? || ' days')`,
    [id, days, days],
    (err) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل تأجيل التنبيه', error: err.message });
      }
      return res.json({ ok: true, snoozedDays: days });
    }
  );
});

module.exports = router;