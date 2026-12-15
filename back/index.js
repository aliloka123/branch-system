const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();
const db = require('./db');
const { initializeDatabase } = require('./schema');
const { evaluateStockAndTaskAlerts } = require('./services/stockAlerts');

const authRoutes = require('./routes/auth');
const locationsRoutes = require('./routes/locations');
const personnelRoutes = require('./routes/personnel');
const equipmentRoutes = require('./routes/equipment');
const transfersRoutes = require('./routes/transfers');
const maintenanceOrdersRoutes = require('./routes/maintenanceOrders');
const tasksRoutes = require('./routes/tasks');
const custodyRoutes = require('./routes/custody');
const notificationsRoutes = require('./routes/notifications');
const reportsRoutes = require('./routes/reports');
const auditLogsRoutes = require('./routes/auditLogs');
const importExportRoutes = require('./routes/importExport');
const paperIssuesRoutes = require('./routes/paperIssues');
const networkSwitchesRoutes = require('./routes/networkSwitches');

initializeDatabase();

const app = express();
const PORT = process.env.PORT || 4000;
const HOST = '0.0.0.0';

const BACKUPS_DIR = path.join(__dirname, 'backups');
const MAX_BACKUPS_TO_KEEP = 14;
const AUTO_BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
const ALERT_EVAL_INTERVAL_MS = 15 * 60 * 1000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());

function pruneOldBackups() {
  try {
    const files = fs
      .readdirSync(BACKUPS_DIR)
      .filter((name) => name.endsWith('.sqlite'))
      .map((name) => {
        const fullPath = path.join(BACKUPS_DIR, name);
        const stat = fs.statSync(fullPath);
        return { name, fullPath, mtimeMs: stat.mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    if (files.length > MAX_BACKUPS_TO_KEEP) {
      for (const oldFile of files.slice(MAX_BACKUPS_TO_KEEP)) {
        fs.unlinkSync(oldFile.fullPath);
      }
    }
  } catch (err) {
    console.error('Failed to prune old backups:', err.message);
  }
}

function createDatabaseBackup(prefix = 'branch-backup') {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `${prefix}-${stamp}.sqlite`;
    const targetPath = path.join(BACKUPS_DIR, fileName);
    const escapedPath = targetPath.replace(/'/g, "''");
    db.run(`VACUUM INTO '${escapedPath}'`, (err) => {
      if (err) return reject(err);
      pruneOldBackups();
      return resolve({ fileName, path: targetPath });
    });
  });
}

app.get('/api/health', (_req, res) => {
  db.get('SELECT 1 AS ok', (err) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'Database error', error: err.message });
    }
    return res.json({ ok: true, message: 'Backend and SQLite are running' });
  });
});

app.get('/api/backup', async (_req, res) => {
  try {
    const result = await createDatabaseBackup('branch-backup');
    return res.json({
      ok: true,
      message: 'تم إنشاء النسخة الاحتياطية بنجاح',
      fileName: result.fileName,
      path: result.path,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      message: 'فشل إنشاء النسخة الاحتياطية لقاعدة البيانات',
      error: err.message,
    });
  }
});

app.get('/api/backups', (_req, res) => {
  try {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    const list = fs
      .readdirSync(BACKUPS_DIR)
      .filter((name) => name.endsWith('.sqlite'))
      .map((name) => {
        const fullPath = path.join(BACKUPS_DIR, name);
        const stat = fs.statSync(fullPath);
        return {
          fileName: name,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.json({ ok: true, data: list });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      message: 'تعذر قراءة قائمة النسخ الاحتياطية',
      error: err.message,
    });
  }
});

// ربط مسارات الـ API
app.use('/api/auth', authRoutes);
app.use('/api/locations', locationsRoutes);
app.use('/api/personnel', personnelRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/transfers', transfersRoutes);
app.use('/api/maintenance-orders', maintenanceOrdersRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/custody', custodyRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/audit-logs', auditLogsRoutes);
app.use('/api', importExportRoutes);
app.use('/api/paper-issues', paperIssuesRoutes);
app.use('/api/network-switches', networkSwitchesRoutes);

// خدمة ملفات الواجهة المبنية (front/dist)
const distPath = path.join(__dirname, '..', 'front', 'dist');
app.use(express.static(distPath));

// توجيه أي طلب GET ليس API إلى index.html (لعمل SPA routing)
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    return res.sendFile(path.join(distPath, 'index.html'));
  }
  return next();
});

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  evaluateStockAndTaskAlerts(() => {});
  setInterval(() => {
    evaluateStockAndTaskAlerts(() => {});
  }, ALERT_EVAL_INTERVAL_MS);
  setInterval(async () => {
    try {
      const autoRes = await createDatabaseBackup('auto-backup');
      console.log(`Automatic backup created: ${autoRes.fileName}`);
    } catch (err) {
      console.error('Automatic backup failed:', err.message);
    }
  }, AUTO_BACKUP_INTERVAL_MS);
});