const crypto = require('crypto');
const express = require('express');
const db = require('../db');
const { hashPassword } = require('../schema');
const { recordAudit } = require('../utils/audit');

const router = express.Router();
const activeSessions = new Map();

function createToken(username) {
  return crypto
    .createHash('sha256')
    .update(`${username}:${Date.now()}:${crypto.randomBytes(16).toString('hex')}`)
    .digest('hex');
}

function getBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function requireAuth(req, res, next) {
  const token = getBearerToken(req);
  const session = activeSessions.get(token);
  if (!session) {
    return res.status(401).json({ ok: false, message: 'انتهت الجلسة أو يلزم تسجيل الدخول' });
  }
  req.authToken = token;
  req.user = session.user;
  return next();
}

function requireManager(req, res, next) {
  if (!req.user || req.user.role !== 'مدير') {
    return res.status(403).json({ ok: false, message: 'هذه العملية متاحة لمدير النظام فقط' });
  }
  return next();
}

function logLoginAttempt(usernameTried, success, req) {
  const ip =
    (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    '';
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 250);

  db.run(
    `INSERT INTO login_log (username_tried, success, ip, user_agent) VALUES (?, ?, ?, ?)`,
    [usernameTried, success ? 1 : 0, ip, userAgent],
    () => {}
  );
}

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const cleanUsername = String(username || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanUsername || !cleanPassword) {
    logLoginAttempt(cleanUsername || 'غير محدد', false, req);
    return res.status(400).json({ ok: false, message: 'اسم المستخدم وكلمة المرور مطلوبان' });
  }

  const passwordHash = hashPassword(cleanPassword);

  db.get(
    `SELECT id, username, display_name, role, created_at
     FROM users
     WHERE username = ? AND password_hash = ?`,
    [cleanUsername, passwordHash],
    (err, user) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'خطأ في قاعدة البيانات', error: err.message });
      }
      if (!user) {
        logLoginAttempt(cleanUsername, false, req);
        return res.status(401).json({ ok: false, message: 'بيانات الدخول غير صحيحة' });
      }

      logLoginAttempt(cleanUsername, true, req);
      const token = createToken(user.username);
      activeSessions.set(token, { user, createdAt: Date.now() });

      recordAudit('المستخدمون', 'دخول', `تسجيل دخول المستخدم (${user.display_name})`, user.display_name);

      return res.json({
        ok: true,
        token,
        user,
      });
    }
  );
});

router.post('/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) {
    activeSessions.delete(token);
  }
  return res.json({ ok: true, message: 'تم تسجيل الخروج' });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ ok: true, user: req.user });
});

router.get('/login-log', requireAuth, requireManager, (_req, res) => {
  db.all(
    `SELECT id, username_tried, success, ip, user_agent, created_at
     FROM login_log
     ORDER BY id DESC
     LIMIT 100`,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل جلب سجل الدخول', error: err.message });
      }
      return res.json({ ok: true, data: rows || [] });
    }
  );
});

router.put('/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const cleanCurrent = String(currentPassword || '');
  const cleanNew = String(newPassword || '');

  if (!cleanCurrent || !cleanNew) {
    return res.status(400).json({ ok: false, message: 'يرجى إدخال كلمة المرور الحالية والجديدة' });
  }
  if (cleanNew.length < 6) {
    return res.status(400).json({ ok: false, message: 'كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف' });
  }

  const currentHash = hashPassword(cleanCurrent);
  const nextHash = hashPassword(cleanNew);

  db.get(
    `SELECT id FROM users WHERE id = ? AND password_hash = ?`,
    [req.user.id, currentHash],
    (err, row) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'خطأ في التحقق من كلمة المرور', error: err.message });
      }
      if (!row) {
        return res.status(400).json({ ok: false, message: 'كلمة المرور الحالية غير صحيحة' });
      }

      db.run(
        `UPDATE users SET password_hash = ? WHERE id = ?`,
        [nextHash, req.user.id],
        (updErr) => {
          if (updErr) {
            return res.status(500).json({ ok: false, message: 'فشل تحديث كلمة المرور', error: updErr.message });
          }

          recordAudit(
            'المستخدمون',
            'تعديل',
            `تغيير كلمة المرور للحساب (${req.user.username})`,
            req.user.display_name
          );

          return res.json({ ok: true, message: 'تم تغيير كلمة المرور بنجاح' });
        }
      );
    }
  );
});

router.get('/users', requireAuth, requireManager, (_req, res) => {
  db.all(
    `SELECT id, username, display_name, role, created_at FROM users ORDER BY id ASC`,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ ok: false, message: 'فشل جلب المستخدمين', error: err.message });
      }
      return res.json({ ok: true, data: rows || [] });
    }
  );
});

router.post('/users', requireAuth, requireManager, (req, res) => {
  const { username, display_name, role = 'مشرف', password } = req.body || {};
  const cleanUsername = String(username || '').trim();
  const cleanDisplayName = String(display_name || '').trim();
  const cleanRole = String(role || 'مشرف').trim();
  const cleanPassword = String(password || '');

  if (!cleanUsername || !cleanDisplayName || !cleanPassword) {
    return res.status(400).json({ ok: false, message: 'اسم المستخدم والاسم الظاهر وكلمة المرور مطلوبة' });
  }
  if (cleanPassword.length < 6) {
    return res.status(400).json({ ok: false, message: 'كلمة المرور يجب ألا تقل عن 6 أحرف' });
  }

  db.run(
    `INSERT INTO users (username, display_name, role, password_hash) VALUES (?, ?, ?, ?)`,
    [cleanUsername, cleanDisplayName, cleanRole, hashPassword(cleanPassword)],
    function onInsert(err) {
      if (err) {
        if (String(err.message || '').includes('UNIQUE')) {
          return res.status(409).json({ ok: false, message: 'اسم المستخدم مسجل مسبقاً' });
        }
        return res.status(500).json({ ok: false, message: 'فشل إنشاء المستخدم', error: err.message });
      }

      recordAudit(
        'المستخدمون',
        'إضافة',
        `إنشاء حساب مستخدم (${cleanDisplayName} - ${cleanRole})`,
        req.user.display_name
      );

      db.get(
        `SELECT id, username, display_name, role, created_at FROM users WHERE id = ?`,
        [this.lastID],
        (_e, created) => res.status(201).json({ ok: true, data: created })
      );
    }
  );
});

router.delete('/users/:id', requireAuth, requireManager, (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) {
    return res.status(400).json({ ok: false, message: 'لا يمكنك حذف حسابك الحالي أثناء الجلسة' });
  }

  db.get(`SELECT id, username, display_name FROM users WHERE id = ?`, [targetId], (err, row) => {
    if (err) {
      return res.status(500).json({ ok: false, message: 'خطأ في البحث عن المستخدم', error: err.message });
    }
    if (!row) {
      return res.status(404).json({ ok: false, message: 'المستخدم غير موجود' });
    }

    db.run(`DELETE FROM users WHERE id = ?`, [targetId], (delErr) => {
      if (delErr) {
        return res.status(500).json({ ok: false, message: 'فشل حذف المستخدم', error: delErr.message });
      }

      recordAudit(
        'المستخدمون',
        'حذف',
        `حذف حساب المستخدم (${row.display_name})`,
        req.user.display_name
      );

      return res.json({ ok: true, message: 'تم حذف المستخدم بنجاح' });
    });
  });
});

module.exports = router;