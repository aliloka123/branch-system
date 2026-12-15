const db = require('../db');

const sseClients = new Set();

function addSseClient(res) {
  sseClients.add(res);
  res.on('close', () => {
    sseClients.delete(res);
  });
}

function broadcastNotificationEvent(payload) {
  const line = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(line);
    } catch {
      sseClients.delete(client);
    }
  }
}

function upsertAlert({ type, severity, title, body, module, entityId, dedupeKey }, callback) {
  db.get('SELECT id FROM notifications WHERE dedupe_key = ?', [dedupeKey], (err, existing) => {
    if (err) return callback && callback(err);

    if (existing) {
      db.run(
        `UPDATE notifications
         SET severity = ?, title = ?, body = ?, resolved_at = NULL
         WHERE id = ?`,
        [severity, title, body, existing.id],
        (updErr) => {
          if (updErr) return callback && callback(updErr);
          db.run(
            `INSERT OR IGNORE INTO notification_recipients (notification_id, user_key)
             VALUES (?, 'default')`,
            [existing.id],
            () => {
              broadcastNotificationEvent({ event: 'alert_updated', id: existing.id, type });
              if (callback) callback(null, existing.id);
            }
          );
        }
      );
      return;
    }

    db.run(
      `INSERT INTO notifications (type, severity, title, body, module, entity_id, dedupe_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [type, severity, title, body, module, entityId || null, dedupeKey],
      function onInsert(insErr) {
        if (insErr) return callback && callback(insErr);
        const notifId = this.lastID;
        db.run(
          `INSERT OR IGNORE INTO notification_recipients (notification_id, user_key)
           VALUES (?, 'default')`,
          [notifId],
          () => {
            broadcastNotificationEvent({ event: 'alert_created', id: notifId, type, severity, title });
            if (callback) callback(null, notifId);
          }
        );
      }
    );
  });
}

function evaluateStockAndTaskAlerts(callback) {
  db.all(
    `SELECT * FROM custody_items WHERE is_deleted = 0 AND alert_enabled = 1`,
    [],
    (itemErr, items) => {
      if (itemErr) return callback && callback(itemErr);

      db.all(
        `SELECT item_id, SUM(quantity) AS total_out_30d
         FROM custody_movements
         WHERE movement_type = 'out'
           AND is_cancelled = 0
           AND date(movement_date) >= date('now', '-30 days')
         GROUP BY item_id`,
        [],
        (movErr, outRows) => {
          if (movErr) return callback && callback(movErr);

          const outMap = new Map((outRows || []).map((r) => [r.item_id, Number(r.total_out_30d) || 0]));
          const pendingJobs = [];

          for (const item of items || []) {
            const balance = Number(item.current_balance) || 0;
            const minQty = Number(item.min_quantity) || 0;
            const leadDays = Number(item.lead_time_days) || 7;
            const out30 = outMap.get(item.id) || 0;
            const dailyAvg = out30 / 30;
            const daysLeft = dailyAvg > 0 ? Math.floor(balance / dailyAvg) : null;

            if (balance <= minQty) {
              pendingJobs.push((done) =>
                upsertAlert(
                  {
                    type: 'low_stock',
                    severity: balance === 0 ? 'critical' : 'warning',
                    title:
                      balance === 0
                        ? `نفاد رصيد الصنف: ${item.name}`
                        : `انخفاض رصيد الصنف: ${item.name}`,
                    body: `الرصيد الحالي (${balance} ${item.unit}) أقل من أو يساوي الحد الأدنى (${minQty} ${item.unit}).`,
                    module: 'custody',
                    entityId: item.id,
                    dedupeKey: `low_stock:${item.id}`,
                  },
                  done
                )
              );
            }

            if (daysLeft !== null && daysLeft <= leadDays + 3) {
              pendingJobs.push((done) =>
                upsertAlert(
                  {
                    type: 'depletion_forecast',
                    severity: daysLeft <= leadDays ? 'critical' : 'warning',
                    title: `توقع نفاد الصنف خلال ${daysLeft} يوم: ${item.name}`,
                    body: `بمعدل صرف يومي تقريبي (${dailyAvg.toFixed(2)} ${item.unit}/يوم)، يُتوقع نفاد الرصيد المتبقي (${balance}) خلال ${daysLeft} يوم.`,
                    module: 'custody',
                    entityId: item.id,
                    dedupeKey: `depletion_forecast:${item.id}`,
                  },
                  done
                )
              );
            }
          }

          db.all(
            `SELECT id, title, due_date, assigned_to
             FROM tasks
             WHERE status IN ('pending', 'in_progress')
               AND due_date != ''
               AND date(due_date) < date('now')`,
            [],
            (taskErr, overdueTasks) => {
              if (!taskErr && Array.isArray(overdueTasks)) {
                for (const t of overdueTasks) {
                  pendingJobs.push((done) =>
                    upsertAlert(
                      {
                        type: 'overdue_task',
                        severity: 'warning',
                        title: `مهمة متأخرة: ${t.title}`,
                        body: `تجاوزت المهمة تاريخ الاستحقاق (${t.due_date})${t.assigned_to ? ` — المكلف: ${t.assigned_to}` : ''}.`,
                        module: 'tasks',
                        entityId: t.id,
                        dedupeKey: `overdue_task:${t.id}`,
                      },
                      done
                    )
                  );
                }
              }

              let idx = 0;
              function next() {
                if (idx >= pendingJobs.length) {
                  return callback && callback(null);
                }
                const fn = pendingJobs[idx++];
                fn(() => next());
              }
              next();
            }
          );
        }
      );
    }
  );
}

module.exports = {
  addSseClient,
  broadcastNotificationEvent,
  evaluateStockAndTaskAlerts,
};