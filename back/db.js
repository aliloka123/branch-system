const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'branch.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('فشل فتح قاعدة البيانات SQLite:', err.message);
  } else {
    console.log('تم الاتصال بقاعدة البيانات بنجاح:', dbPath);
    db.run('PRAGMA journal_mode = WAL;');
    db.run('PRAGMA foreign_keys = ON;');
  }
});

module.exports = db;