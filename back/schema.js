const crypto = require('crypto');
const db = require('./db');

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

function initializeDatabase() {
  db.serialize(() => {
    // جدول الأفراد
    db.run(`
      CREATE TABLE IF NOT EXISTS personnel (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        rank_title TEXT NOT NULL,
        service_number TEXT DEFAULT '',
        department TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'نشط',
        notes TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول المواقع والورش
    db.run(`
      CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'workshop' CHECK(type IN ('building', 'workshop', 'office', 'warehouse', 'room')),
        parent_id INTEGER REFERENCES locations(id) ON DELETE SET NULL,
        description TEXT DEFAULT '',
        created_by TEXT DEFAULT 'مسؤول الفرع',
        updated_by TEXT DEFAULT 'مسؤول الفرع',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول العهدة والمعدات
    db.run(`
      CREATE TABLE IF NOT EXISTS equipment (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        serial_number TEXT DEFAULT '',
        category TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'سليم',
        location_name TEXT DEFAULT '',
        ip_address TEXT DEFAULT '',
        domain_name TEXT DEFAULT '',
        custodian_name TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    db.run(`ALTER TABLE equipment ADD COLUMN location_name TEXT DEFAULT ''`, () => {});
    db.run(`ALTER TABLE equipment ADD COLUMN ip_address TEXT DEFAULT ''`, () => {});
    db.run(`ALTER TABLE equipment ADD COLUMN domain_name TEXT DEFAULT ''`, () => {});

    // جدول نقل الأجهزة
    db.run(`
      CREATE TABLE IF NOT EXISTS equipment_transfers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
        from_location TEXT DEFAULT '',
        to_location TEXT NOT NULL,
        from_custodian TEXT DEFAULT '',
        to_custodian TEXT DEFAULT '',
        transfer_date TEXT NOT NULL,
        notes TEXT DEFAULT '',
        created_by TEXT DEFAULT 'مسؤول الفرع',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول أوامر الصيانة
    db.run(`
      CREATE TABLE IF NOT EXISTS maintenance_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        equipment_name TEXT NOT NULL,
        priority TEXT NOT NULL DEFAULT 'عادي',
        status TEXT NOT NULL DEFAULT 'مفتوح',
        assigned_to TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول المهام
    db.run(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        requester_section TEXT DEFAULT '',
        assigned_to TEXT DEFAULT '',
        priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent')),
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'in_progress', 'completed', 'cancelled')),
        due_date TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_by TEXT DEFAULT 'مسؤول الفرع',
        updated_by TEXT DEFAULT 'مسؤول الفرع',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول أصناف المخزن
    db.run(`
      CREATE TABLE IF NOT EXISTS custody_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT DEFAULT '',
        unit TEXT NOT NULL DEFAULT 'قطعة',
        current_balance INTEGER NOT NULL DEFAULT 0,
        min_quantity INTEGER NOT NULL DEFAULT 5,
        reorder_quantity INTEGER NOT NULL DEFAULT 10,
        lead_time_days INTEGER NOT NULL DEFAULT 7,
        alert_enabled INTEGER NOT NULL DEFAULT 1,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_by TEXT DEFAULT 'مسؤول الفرع',
        updated_by TEXT DEFAULT 'مسؤول الفرع',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول الحركات المخزنية
    db.run(`
      CREATE TABLE IF NOT EXISTS custody_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL REFERENCES custody_items(id),
        movement_type TEXT NOT NULL CHECK(movement_type IN ('in', 'out', 'return', 'reversal')),
        quantity INTEGER NOT NULL,
        reference_number TEXT DEFAULT '',
        receiver_name TEXT DEFAULT '',
        movement_date TEXT NOT NULL,
        notes TEXT DEFAULT '',
        is_cancelled INTEGER NOT NULL DEFAULT 0,
        cancelled_reason TEXT DEFAULT '',
        reversed_movement_id INTEGER REFERENCES custody_movements(id),
        created_by TEXT DEFAULT 'مسؤول الفرع',
        updated_by TEXT DEFAULT 'مسؤول الفرع',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول تاريخ المخزن
    db.run(`
      CREATE TABLE IF NOT EXISTS custody_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity TEXT NOT NULL CHECK(entity IN ('item', 'movement')),
        entity_id INTEGER NOT NULL,
        action TEXT NOT NULL CHECK(action IN ('create', 'update', 'cancel', 'restore')),
        changed_by TEXT NOT NULL DEFAULT 'مسؤول الفرع',
        changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        changes_json TEXT NOT NULL,
        reason TEXT DEFAULT ''
      )
    `);

    // جدول التنبيهات
    db.run(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        severity TEXT NOT NULL CHECK(severity IN ('info', 'warning', 'critical')),
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        module TEXT NOT NULL,
        entity_id INTEGER,
        dedupe_key TEXT UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        resolved_at DATETIME
      )
    `);

    // جدول مستلمي التنبيهات
    db.run(`
      CREATE TABLE IF NOT EXISTS notification_recipients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
        user_key TEXT NOT NULL DEFAULT 'default',
        read_at DATETIME,
        snoozed_until DATETIME,
        acknowledged_by TEXT,
        acknowledged_at DATETIME,
        UNIQUE(notification_id, user_key)
      )
    `);

    // جدول إعدادات التنبيهات
    db.run(`
      CREATE TABLE IF NOT EXISTS notification_settings (
        user_key TEXT NOT NULL DEFAULT 'default',
        type TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (user_key, type)
      )
    `);

    // جدول إعدادات النظام
    db.run(`
      CREATE TABLE IF NOT EXISTS system_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    // جدول سجل الدخول
    db.run(`
      CREATE TABLE IF NOT EXISTS login_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username_tried TEXT NOT NULL,
        success INTEGER NOT NULL,
        ip TEXT DEFAULT '',
        user_agent TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول سجل العمليات
    db.run(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        module TEXT NOT NULL,
        action TEXT NOT NULL,
        summary TEXT NOT NULL,
        actor TEXT NOT NULL DEFAULT 'النظام',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    db.run(`ALTER TABLE audit_logs ADD COLUMN actor TEXT NOT NULL DEFAULT 'النظام'`, () => {});

    // جدول سجل الاستيراد
    db.run(`
      CREATE TABLE IF NOT EXISTS import_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        module TEXT NOT NULL,
        file_name TEXT NOT NULL,
        actor TEXT NOT NULL DEFAULT 'مسؤول الفرع',
        total_rows INTEGER NOT NULL,
        inserted INTEGER NOT NULL DEFAULT 0,
        updated INTEGER NOT NULL DEFAULT 0,
        skipped INTEGER NOT NULL DEFAULT 0,
        failed INTEGER NOT NULL DEFAULT 0,
        report_json TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // جدول المستخدمين
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'مشرف',
        password_hash TEXT NOT NULL,
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until TEXT DEFAULT '',
        last_login_at TEXT DEFAULT '',
        must_change_password INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    db.run(`ALTER TABLE users ADD COLUMN failed_attempts INTEGER NOT NULL DEFAULT 0`, () => {});
    db.run(`ALTER TABLE users ADD COLUMN locked_until TEXT DEFAULT ''`, () => {});
    db.run(`ALTER TABLE users ADD COLUMN last_login_at TEXT DEFAULT ''`, () => {});
    db.run(`ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 1`, () => {});

    // إنشاء حساب المدير الافتراضي
    db.get('SELECT COUNT(*) AS count FROM users', [], (err, row) => {
      if (!err && row && row.count === 0) {
        db.run(
          `INSERT INTO users (username, display_name, role, password_hash, must_change_password)
           VALUES (?, ?, ?, ?, 0)`,
          ['admin', 'مسؤول الفرع', 'مدير', hashPassword('admin123')]
        );
      }
    });

    // جدول أذون صرف الورق
    db.run(`
      CREATE TABLE IF NOT EXISTS paper_issue_vouchers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        voucher_number TEXT DEFAULT 'بدون رقم',
        issue_date TEXT NOT NULL,
        custody_item_id INTEGER,
        item_name TEXT NOT NULL DEFAULT 'ورق تصوير / طباعة',
        target_entity TEXT NOT NULL,
        recipient_name TEXT NOT NULL,
        approver_name TEXT NOT NULL DEFAULT 'العقيد البير سامي',
        unit_type TEXT NOT NULL DEFAULT 'رزمة',
        quantity REAL NOT NULL,
        sheets_count REAL NOT NULL DEFAULT 0,
        reams_count REAL NOT NULL DEFAULT 0,
        stock_deducted INTEGER NOT NULL DEFAULT 0,
        notes TEXT DEFAULT '',
        actor TEXT DEFAULT 'النظام',
        created_at TEXT DEFAULT (datetime('now', 'localtime'))
      )
    `);

    // ✅ جدول كروكي الشبكة الداخلية (جديد)
    db.run(`
      CREATE TABLE IF NOT EXISTS network_switches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        location_name TEXT NOT NULL DEFAULT 'غير محدد',
        ip_address TEXT DEFAULT '',
        ports TEXT DEFAULT '',
        uplink TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_by TEXT DEFAULT 'مسؤول الفرع',
        created_at TEXT DEFAULT (datetime('now', 'localtime'))
      )
    `);

    // إدراج سويتش افتراضي لو الجدول فاضي
    db.get('SELECT COUNT(*) AS count FROM network_switches', [], (err, row) => {
      if (!err && row && row.count === 0) {
        db.run(
          `INSERT INTO network_switches (name, location_name, ip_address, ports, uplink, notes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            'سويتش الفرع الرئيسي (Core Switch)',
            'الفرع الرئيسي',
            '192.168.1.1',
            '24 Port',
            'السيرفر الرئيسي / الراوتر الداخلي',
            'التوزيع الرئيسي لكافة الورش والمكاتب',
          ]
        );
      }
    });

    // إعدادات النظام الافتراضية
    db.run(`INSERT OR IGNORE INTO system_settings (key, value) VALUES ('forecast_window_days', '14')`);
    db.run(`INSERT OR IGNORE INTO system_settings (key, value) VALUES ('unit_name', 'فرع نظم معلومات — الورشة الرئيسية للمعدات الصاروخية')`);
    db.run(`INSERT OR IGNORE INTO system_settings (key, value) VALUES ('max_login_attempts', '5')`);
    db.run(`INSERT OR IGNORE INTO system_settings (key, value) VALUES ('lockout_minutes', '15')`);

    // إعدادات التنبيهات الافتراضية
    db.run(`INSERT OR IGNORE INTO notification_settings (user_key, type, enabled) VALUES ('default', 'low_stock', 1)`);
    db.run(`INSERT OR IGNORE INTO notification_settings (user_key, type, enabled) VALUES ('default', 'depletion_forecast', 1)`);
    db.run(`INSERT OR IGNORE INTO notification_settings (user_key, type, enabled) VALUES ('default', 'overdue_task', 1)`);
  });
}

module.exports = { initializeDatabase, hashPassword };