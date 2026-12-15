const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/summary', (_req, res) => {
  const queries = {
    personnelCount: `SELECT COUNT(*) AS count FROM personnel`,
    equipmentCount: `SELECT COUNT(*) AS count FROM equipment`,
    transfersCount: `SELECT COUNT(*) AS count FROM equipment_transfers`,
    openOrdersCount: `SELECT COUNT(*) AS count FROM maintenance_orders WHERE status != 'مغلق' AND status != 'مكتمل'`,
    pendingTasksCount: `SELECT COUNT(*) AS count FROM tasks WHERE status IN ('pending', 'in_progress')`,
    overdueTasksCount: `
      SELECT COUNT(*) AS count FROM tasks
      WHERE status IN ('pending', 'in_progress')
        AND due_date != ''
        AND date(due_date) < date('now')
    `,
    lowStockCount: `
      SELECT COUNT(*) AS count FROM custody_items
      WHERE is_deleted = 0 AND current_balance <= min_quantity
    `,
    unreadNotificationsCount: `
      SELECT COUNT(*) AS count
      FROM notifications n
      LEFT JOIN notification_recipients r
        ON r.notification_id = n.id AND r.user_key = 'default'
      WHERE r.read_at IS NULL
        AND (r.snoozed_until IS NULL OR datetime(r.snoozed_until) <= datetime('now'))
    `,
  };

  const results = {};
  const entries = Object.entries(queries);
  let i = 0;

  function step() {
    if (i >= entries.length) {
      return res.json({ ok: true, data: results });
    }
    const [key, sql] = entries[i++];
    db.get(sql, [], (err, row) => {
      results[key] = err ? 0 : Number(row?.count) || 0;
      step();
    });
  }

  step();
});

module.exports = router;