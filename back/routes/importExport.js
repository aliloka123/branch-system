const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const ExcelJS = require('exceljs');
const db = require('../db');
const { recordAudit } = require('../utils/audit');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const MODULE_CONFIG = {
  personnel: {
    label: 'شؤون الأفراد',
    sheetName: 'Personnel',
    columns: [
      { header: 'الاسم الكامل', key: 'full_name', required: true },
      { header: 'الرتبة أو الدرجة', key: 'rank_title', required: true },
      { header: 'الرقم العسكري أو الوظيفي', key: 'service_number', required: false },
      { header: 'القسم', key: 'department', required: true },
      { header: 'الحالة', key: 'status', required: false },
      { header: 'ملاحظات', key: 'notes', required: false },
    ],
    sampleRow: {
      full_name: 'أحمد محمود حسن',
      rank_title: 'ملازم أول',
      service_number: '10452',
      department: 'الدعم الفني',
      status: 'نشط',
      notes: '',
    },
  },
  equipment: {
    label: 'العهدة والمعدات',
    sheetName: 'Equipment',
    columns: [
      { header: 'اسم الجهاز أو المعدة', key: 'name', required: true },
      { header: 'الرقم التسلسلي', key: 'serial_number', required: false },
      { header: 'الفئة', key: 'category', required: true },
      { header: 'العدد', key: 'quantity', required: false },
      { header: 'الحالة', key: 'status', required: false },
      { header: 'المكان أو الورشة', key: 'location_name', required: false },
      { header: 'عنوان IP', key: 'ip_address', required: false },
      { header: 'الاسم على الدومين', key: 'domain_name', required: false },
      { header: 'مسؤول العهدة', key: 'custodian_name', required: false },
      { header: 'ملاحظات', key: 'notes', required: false },
    ],
    sampleRow: {
      name: 'جهاز حاسب محمول',
      serial_number: 'SN-9901',
      category: 'حواسيب',
      quantity: 1,
      status: 'سليم',
      location_name: 'الورشة الرئيسية',
      ip_address: '192.168.1.50',
      domain_name: 'ws-050.branch.local',
      custodian_name: 'محمد علي',
      notes: '',
    },
  },
  locations: {
    label: 'المواقع والورش',
    sheetName: 'Locations',
    columns: [
      { header: 'الاسم', key: 'name', required: true },
      { header: 'النوع', key: 'type', required: false },
      { header: 'الوصف', key: 'description', required: false },
    ],
    sampleRow: {
      name: 'معمل الصيانة الإلكترونية',
      type: 'workshop',
      description: 'ورشة فحص ومعايرة اللوحات',
    },
  },
  custody: {
    label: 'عهدة المخزن',
    sheetName: 'CustodyItems',
    columns: [
      { header: 'كود الصنف', key: 'item_code', required: true },
      { header: 'اسم الصنف', key: 'name', required: true },
      { header: 'الفئة', key: 'category', required: false },
      { header: 'الوحدة', key: 'unit', required: false },
      { header: 'الرصيد الابتدائي', key: 'current_balance', required: false },
      { header: 'الحد الأدنى', key: 'min_quantity', required: false },
      { header: 'كمية إعادة الطلب', key: 'reorder_quantity', required: false },
      { header: 'مدة التوريد (أيام)', key: 'lead_time_days', required: false },
    ],
    sampleRow: {
      item_code: 'ITM-201',
      name: 'كابل شبكة Cat6',
      category: 'شبكات',
      unit: 'متر',
      current_balance: 50,
      min_quantity: 10,
      reorder_quantity: 25,
      lead_time_days: 7,
    },
  },
  tasks: {
    label: 'مهام الفرع',
    sheetName: 'Tasks',
    columns: [
      { header: 'عنوان المهمة', key: 'title', required: true },
      { header: 'الجهة الطالبة', key: 'requester_section', required: false },
      { header: 'المكلف', key: 'assigned_to', required: false },
      { header: 'الأولوية', key: 'priority', required: false },
      { header: 'الحالة', key: 'status', required: false },
      { header: 'تاريخ الاستحقاق', key: 'due_date', required: false },
      { header: 'ملاحظات', key: 'notes', required: false },
    ],
    sampleRow: {
      title: 'مراجعة جرد أجهزة الشبكة',
      requester_section: 'العمليات',
      assigned_to: 'أحمد محمود حسن',
      priority: 'high',
      status: 'pending',
      due_date: '2026-12-15',
      notes: '',
    },
  },
};

function getActor(req) {
  return (req.body && req.body.actor) || req.headers['x-actor'] || 'مسؤول الفرع';
}

function getModuleConfig(mod) {
  return MODULE_CONFIG[String(mod || '').trim()] || null;
}

function cellToString(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object' && val.text) return String(val.text).trim();
  return String(val).trim();
}

async function parseWorkbookRows(buffer, config) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new Error('ملف Excel لا يحتوي على ورقة عمل صالحة');
  }

  const headerRow = sheet.getRow(1);
  const colIndexToKey = new Map();

  headerRow.eachCell((cell, colNumber) => {
    const rawHeader = cellToString(cell.value);
    const matched = config.columns.find(
      (c) => c.header === rawHeader || c.key.toLowerCase() === rawHeader.toLowerCase()
    );
    if (matched) {
      colIndexToKey.set(colNumber, matched.key);
    }
  });

  const rows = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const record = {};
    let hasAnyValue = false;

    for (const col of config.columns) {
      record[col.key] = '';
    }

    colIndexToKey.forEach((key, colNum) => {
      const textVal = cellToString(row.getCell(colNum).value);
      if (textVal !== '') hasAnyValue = true;
      record[key] = textVal;
    });

    if (hasAnyValue) {
      rows.push({ rowNumber: r, data: record });
    }
  }

  return rows;
}

function validateAndNormalizeRow(moduleKey, config, rawData) {
  const errors = [];
  const normalized = { ...rawData };

  for (const col of config.columns) {
    if (col.required && !String(normalized[col.key] || '').trim()) {
      errors.push(`الحقل (${col.header}) مطلوب`);
    }
  }

  if (moduleKey === 'personnel') {
    normalized.status = normalized.status || 'نشط';
  } else if (moduleKey === 'equipment') {
    const qty = Number(normalized.quantity || 1);
    if (!Number.isFinite(qty) || qty < 0) {
      errors.push('العدد يجب أن يكون رقماً صحيحاً غير سالب');
    } else {
      normalized.quantity = Math.floor(qty);
    }
    normalized.status = normalized.status || 'سليم';
  } else if (moduleKey === 'locations') {
    const allowedTypes = ['building', 'workshop', 'office', 'warehouse', 'room'];
    const t = (normalized.type || 'workshop').toLowerCase();
    normalized.type = allowedTypes.includes(t) ? t : 'workshop';
  } else if (moduleKey === 'custody') {
    const bal = Number(normalized.current_balance || 0);
    const minQ = Number(normalized.min_quantity ?? 5);
    const reQ = Number(normalized.reorder_quantity ?? 10);
    const leadD = Number(normalized.lead_time_days ?? 7);
    if (!Number.isFinite(bal) || bal < 0) {
      errors.push('الرصيد الابتدائي يجب ألا يكون سالباً');
    } else {
      normalized.current_balance = Math.floor(bal);
    }
    normalized.min_quantity = Number.isFinite(minQ) && minQ >= 0 ? Math.floor(minQ) : 5;
    normalized.reorder_quantity = Number.isFinite(reQ) && reQ >= 0 ? Math.floor(reQ) : 10;
    normalized.lead_time_days = Number.isFinite(leadD) && leadD >= 0 ? Math.floor(leadD) : 7;
    normalized.unit = normalized.unit || 'قطعة';
  } else if (moduleKey === 'tasks') {
    const allowedPriorities = ['low', 'medium', 'high', 'urgent'];
    const allowedStatuses = ['pending', 'in_progress', 'completed', 'cancelled'];
    const pr = (normalized.priority || 'medium').toLowerCase();
    const st = (normalized.status || 'pending').toLowerCase();
    normalized.priority = allowedPriorities.includes(pr) ? pr : 'medium';
    normalized.status = allowedStatuses.includes(st) ? st : 'pending';
  }

  return { valid: errors.length === 0, errors, normalized };
}

function dbGetAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

function dbAllAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

function dbRunAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      return resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

async function createPreImportBackup() {
  const backupsDir = path.join(__dirname, '..', 'backups');
  fs.mkdirSync(backupsDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `pre-import-${stamp}.sqlite`;
  const targetPath = path.join(backupsDir, fileName);
  const escaped = targetPath.replace(/'/g, "''");
  await dbRunAsync(`VACUUM INTO '${escaped}'`);
  return fileName;
}

async function buildErrorReportBase64(config, failedItems) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Errors');
  const headers = ['رقم الصف', ...config.columns.map((c) => c.header), 'سبب الخطأ'];
  ws.addRow(headers);
  ws.getRow(1).font = { bold: true };

  for (const item of failedItems) {
    ws.addRow([
      item.rowNumber,
      ...config.columns.map((c) => item.data[c.key] ?? ''),
      item.errors.join(' | '),
    ]);
  }

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf).toString('base64');
}

router.get('/import/:module/template', async (req, res) => {
  const config = getModuleConfig(req.params.module);
  if (!config) {
    return res.status(400).json({ ok: false, message: 'قسم غير مدعوم للاستيراد' });
  }

  try {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(config.sheetName);
    ws.views = [{ rightToLeft: true }];

    ws.addRow(config.columns.map((c) => c.header));
    ws.getRow(1).font = { bold: true };

    ws.addRow(config.columns.map((c) => config.sampleRow[c.key] ?? ''));

    ws.columns.forEach((col) => {
      col.width = 22;
    });

    const buffer = await wb.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="template-${req.params.module}.xlsx"`
    );
    return res.send(Buffer.from(buffer));
  } catch (err) {
    return res.status(500).json({ ok: false, message: 'فشل إنشاء قالب Excel', error: err.message });
  }
});

router.post('/import/:module/preview', upload.single('file'), async (req, res) => {
  const config = getModuleConfig(req.params.module);
  if (!config) {
    return res.status(400).json({ ok: false, message: 'قسم غير مدعوم للاستيراد' });
  }
  if (!req.file || !req.file.buffer) {
    return res.status(400).json({ ok: false, message: 'يرجى إرفاق ملف Excel (.xlsx)' });
  }

  try {
    const rawRows = await parseWorkbookRows(req.file.buffer, config);
    const previewRows = rawRows.map(({ rowNumber, data }) => {
      const result = validateAndNormalizeRow(req.params.module, config, data);
      return {
        rowNumber,
        valid: result.valid,
        errors: result.errors,
        data: result.normalized,
      };
    });

    const validCount = previewRows.filter((r) => r.valid).length;
    const invalidCount = previewRows.length - validCount;

    return res.json({
      ok: true,
      module: req.params.module,
      fileName: req.file.originalname || 'import.xlsx',
      totalRows: previewRows.length,
      validCount,
      invalidCount,
      rows: previewRows,
    });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message || 'تعذر قراءة ملف Excel' });
  }
});

router.post('/import/:module/commit', upload.single('file'), async (req, res) => {
  const moduleKey = String(req.params.module || '').trim();
  const config = getModuleConfig(moduleKey);
  if (!config) {
    return res.status(400).json({ ok: false, message: 'قسم غير مدعوم للاستيراد' });
  }
  if (!req.file || !req.file.buffer) {
    return res.status(400).json({ ok: false, message: 'يرجى إرفاق ملف Excel (.xlsx)' });
  }

  const duplicatePolicy = (req.body && req.body.duplicatePolicy) === 'update' ? 'update' : 'skip';
  const actor = getActor(req);
  const fileName = req.file.originalname || 'import.xlsx';

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const failedItems = [];
  let backupFileName = '';

  try {
    backupFileName = await createPreImportBackup();
    const rawRows = await parseWorkbookRows(req.file.buffer, config);

    await dbRunAsync('BEGIN TRANSACTION');

    for (const { rowNumber, data } of rawRows) {
      const check = validateAndNormalizeRow(moduleKey, config, data);
      if (!check.valid) {
        failedItems.push({ rowNumber, data: check.normalized, errors: check.errors });
        continue;
      }

      const d = check.normalized;

      if (moduleKey === 'personnel') {
        const existing =
          d.service_number
            ? await dbGetAsync('SELECT id FROM personnel WHERE service_number = ?', [d.service_number])
            : await dbGetAsync('SELECT id FROM personnel WHERE full_name = ?', [d.full_name]);

        if (existing) {
          if (duplicatePolicy === 'update') {
            await dbRunAsync(
              `UPDATE personnel
               SET full_name = ?, rank_title = ?, service_number = ?, department = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [d.full_name, d.rank_title, d.service_number, d.department, d.status, d.notes, existing.id]
            );
            updated++;
          } else {
            skipped++;
          }
        } else {
          await dbRunAsync(
            `INSERT INTO personnel (full_name, rank_title, service_number, department, status, notes)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [d.full_name, d.rank_title, d.service_number, d.department, d.status, d.notes]
          );
          inserted++;
        }
      } else if (moduleKey === 'equipment') {
        const existing =
          d.serial_number
            ? await dbGetAsync('SELECT id FROM equipment WHERE serial_number = ?', [d.serial_number])
            : null;

        if (existing) {
          if (duplicatePolicy === 'update') {
            await dbRunAsync(
              `UPDATE equipment
               SET name = ?, category = ?, quantity = ?, status = ?, location_name = ?, ip_address = ?, domain_name = ?, custodian_name = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [
                d.name,
                d.category,
                d.quantity,
                d.status,
                d.location_name,
                d.ip_address,
                d.domain_name,
                d.custodian_name,
                d.notes,
                existing.id,
              ]
            );
            updated++;
          } else {
            skipped++;
          }
        } else {
          await dbRunAsync(
            `INSERT INTO equipment (name, serial_number, category, quantity, status, location_name, ip_address, domain_name, custodian_name, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              d.name,
              d.serial_number,
              d.category,
              d.quantity,
              d.status,
              d.location_name,
              d.ip_address,
              d.domain_name,
              d.custodian_name,
              d.notes,
            ]
          );
          inserted++;
        }
      } else if (moduleKey === 'locations') {
        const existing = await dbGetAsync('SELECT id FROM locations WHERE name = ?', [d.name]);
        if (existing) {
          if (duplicatePolicy === 'update') {
            await dbRunAsync(
              `UPDATE locations
               SET type = ?, description = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [d.type, d.description, actor, existing.id]
            );
            updated++;
          } else {
            skipped++;
          }
        } else {
          await dbRunAsync(
            `INSERT INTO locations (name, type, description, created_by, updated_by)
             VALUES (?, ?, ?, ?, ?)`,
            [d.name, d.type, d.description, actor, actor]
          );
          inserted++;
        }
      } else if (moduleKey === 'custody') {
        const existing = await dbGetAsync(
          'SELECT id FROM custody_items WHERE item_code = ? AND is_deleted = 0',
          [d.item_code]
        );
        if (existing) {
          if (duplicatePolicy === 'update') {
            await dbRunAsync(
              `UPDATE custody_items
               SET name = ?, category = ?, unit = ?, min_quantity = ?, reorder_quantity = ?, lead_time_days = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [
                d.name,
                d.category,
                d.unit,
                d.min_quantity,
                d.reorder_quantity,
                d.lead_time_days,
                actor,
                existing.id,
              ]
            );
            updated++;
          } else {
            skipped++;
          }
        } else {
          await dbRunAsync(
            `INSERT INTO custody_items (
               item_code, name, category, unit, current_balance, min_quantity, reorder_quantity, lead_time_days, created_by, updated_by
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              d.item_code,
              d.name,
              d.category,
              d.unit,
              d.current_balance,
              d.min_quantity,
              d.reorder_quantity,
              d.lead_time_days,
              actor,
              actor,
            ]
          );
          inserted++;
        }
      } else if (moduleKey === 'tasks') {
        await dbRunAsync(
          `INSERT INTO tasks (title, requester_section, assigned_to, priority, status, due_date, notes, created_by, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [d.title, d.requester_section, d.assigned_to, d.priority, d.status, d.due_date, d.notes, actor, actor]
        );
        inserted++;
      }
    }

    await dbRunAsync('COMMIT');

    const failedCount = failedItems.length;
    const errorReportBase64 =
      failedCount > 0 ? await buildErrorReportBase64(config, failedItems) : null;

    await dbRunAsync(
      `INSERT INTO import_log (module, file_name, actor, total_rows, inserted, updated, skipped, failed, report_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        moduleKey,
        fileName,
        actor,
        rawRows.length,
        inserted,
        updated,
        skipped,
        failedCount,
        JSON.stringify(failedItems),
      ]
    );

    recordAudit(
      'الاستيراد والتصدير',
      'استيراد Excel',
      `استيراد (${config.label}) من (${fileName}): مضاف=${inserted}، محدث=${updated}، متخطى=${skipped}، فاشل=${failedCount}`,
      actor
    );

    return res.json({
      ok: true,
      backupFileName,
      summary: {
        totalRows: rawRows.length,
        inserted,
        updated,
        skipped,
        failed: failedCount,
      },
      errorReportBase64,
    });
  } catch (err) {
    try {
      await dbRunAsync('ROLLBACK');
    } catch {
      // تجاهل خطأ التراجع إذا لم تكن المعاملة مفتوحة
    }
    return res.status(500).json({
      ok: false,
      message: 'فشل تنفيذ الاستيراد وتم التراجع عن التغييرات',
      error: err.message,
    });
  }
});

async function appendModuleSheet(workbook, moduleKey, q = '', status = '') {
  const config = getModuleConfig(moduleKey);
  if (!config) return;

  let rows = [];
  const lowerQ = String(q || '').trim().toLowerCase();
  const cleanStatus = String(status || '').trim();

  if (moduleKey === 'personnel') {
    const all = await dbAllAsync('SELECT * FROM personnel ORDER BY id DESC');
    rows = all
      .filter((r) => (!cleanStatus || cleanStatus === 'الكل' || r.status === cleanStatus))
      .filter((r) => !lowerQ || JSON.stringify(r).toLowerCase().includes(lowerQ))
      .map((r) => [r.full_name, r.rank_title, r.service_number, r.department, r.status, r.notes]);
  } else if (moduleKey === 'equipment') {
    const all = await dbAllAsync('SELECT * FROM equipment ORDER BY id DESC');
    rows = all
      .filter((r) => (!cleanStatus || cleanStatus === 'الكل' || r.status === cleanStatus))
      .filter((r) => !lowerQ || JSON.stringify(r).toLowerCase().includes(lowerQ))
      .map((r) => [
        r.name,
        r.serial_number,
        r.category,
        r.quantity,
        r.status,
        r.location_name,
        r.ip_address,
        r.domain_name,
        r.custodian_name,
        r.notes,
      ]);
  } else if (moduleKey === 'locations') {
    const all = await dbAllAsync('SELECT * FROM locations ORDER BY id DESC');
    rows = all
      .filter((r) => !lowerQ || JSON.stringify(r).toLowerCase().includes(lowerQ))
      .map((r) => [r.name, r.type, r.description]);
  } else if (moduleKey === 'custody') {
    const all = await dbAllAsync('SELECT * FROM custody_items WHERE is_deleted = 0 ORDER BY id DESC');
    rows = all
      .filter((r) => !lowerQ || JSON.stringify(r).toLowerCase().includes(lowerQ))
      .map((r) => [
        r.item_code,
        r.name,
        r.category,
        r.unit,
        r.current_balance,
        r.min_quantity,
        r.reorder_quantity,
        r.lead_time_days,
      ]);
  } else if (moduleKey === 'tasks') {
    const all = await dbAllAsync('SELECT * FROM tasks ORDER BY id DESC');
    rows = all
      .filter((r) => (!cleanStatus || cleanStatus === 'الكل' || r.status === cleanStatus))
      .filter((r) => !lowerQ || JSON.stringify(r).toLowerCase().includes(lowerQ))
      .map((r) => [
        r.title,
        r.requester_section,
        r.assigned_to,
        r.priority,
        r.status,
        r.due_date,
        r.notes,
      ]);
  }

  const ws = workbook.addWorksheet(config.label.slice(0, 31));
  ws.views = [{ rightToLeft: true }];
  ws.addRow(config.columns.map((c) => c.header));
  ws.getRow(1).font = { bold: true };
  for (const r of rows) {
    ws.addRow(r);
  }
  ws.columns.forEach((col) => {
    col.width = 22;
  });
}

router.get('/export/all', async (_req, res) => {
  try {
    const wb = new ExcelJS.Workbook();
    for (const key of Object.keys(MODULE_CONFIG)) {
      await appendModuleSheet(wb, key);
    }
    const buffer = await wb.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="branch-full-report.xlsx"');
    return res.send(Buffer.from(buffer));
  } catch (err) {
    return res.status(500).json({ ok: false, message: 'فشل تصدير الملف الشامل', error: err.message });
  }
});

router.get('/export/:module', async (req, res) => {
  const moduleKey = String(req.params.module || '').trim();
  const config = getModuleConfig(moduleKey);
  if (!config) {
    return res.status(400).json({ ok: false, message: 'قسم غير مدعوم للتصدير' });
  }

  try {
    const wb = new ExcelJS.Workbook();
    await appendModuleSheet(wb, moduleKey, req.query.q || '', req.query.status || '');
    const buffer = await wb.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${moduleKey}-export.xlsx"`);
    return res.send(Buffer.from(buffer));
  } catch (err) {
    return res.status(500).json({ ok: false, message: 'فشل تصدير بيانات القسم', error: err.message });
  }
});

router.get('/import/logs', async (_req, res) => {
  try {
    const rows = await dbAllAsync('SELECT * FROM import_log ORDER BY id DESC LIMIT 50');
    return res.json({ ok: true, data: rows || [] });
  } catch (err) {
    return res.status(500).json({ ok: false, message: 'فشل جلب سجل الاستيراد', error: err.message });
  }
});

module.exports = router;