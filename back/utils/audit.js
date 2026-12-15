const db = require('../db');

function recordAudit(module, action, summary, actor = 'النظام') {
  const safeModule = String(module || 'عام').trim();
  const safeAction = String(action || 'تحديث').trim();
  const safeSummary = String(summary || '').trim();
  const safeActor = String(actor || 'النظام').trim();

  if (!safeSummary) return;

  db.run(
    `INSERT INTO audit_logs (module, action, summary, actor) VALUES (?, ?, ?, ?)`,
    [safeModule, safeAction, safeSummary, safeActor],
    (err) => {
      if (err) {
        console.error('Failed to record audit log:', err.message);
      }
    }
  );
}

module.exports = { recordAudit };