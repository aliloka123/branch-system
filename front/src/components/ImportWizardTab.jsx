import { useState } from 'react';

const MODULES = [
  { key: 'personnel', label: 'شؤون الأفراد' },
  { key: 'equipment', label: 'العهدة والمعدات' },
  { key: 'locations', label: 'المواقع والورش' },
  { key: 'custody', label: 'عهدة المخزن' },
  { key: 'tasks', label: 'مهام الفرع' },
];

export default function ImportWizardTab({
  actorName = 'مسؤول الفرع',
  importLogs = [],
  onAfterImport,
  onNotifyError,
  onNotifySuccess,
}) {
  const [selectedModule, setSelectedModule] = useState('personnel');
  const [duplicatePolicy, setDuplicatePolicy] = useState('skip');
  const [file, setFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [commitResult, setCommitResult] = useState(null);
  const [busy, setBusy] = useState(false);

  function handleDownloadTemplate() {
    window.open(`/api/import/${selectedModule}/template`, '_blank');
  }

  function handleExportFiltered() {
    window.open(`/api/export/${selectedModule}`, '_blank');
  }

  function handleExportAll() {
    window.open('/api/export/all', '_blank');
  }

  function handleDownloadErrorReport(base64Str) {
    if (!base64Str) return;
    const binary = atob(base64Str);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `import-errors-${selectedModule}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handlePreview() {
    onNotifyError && onNotifyError('');
    setCommitResult(null);
    if (!file) {
      onNotifyError && onNotifyError('يرجى اختيار ملف Excel (.xlsx) أولاً.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`/api/import/${selectedModule}/preview`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'فشل معاينة الملف');
      }
      setPreviewData(data);
    } catch (err) {
      onNotifyError && onNotifyError(err.message || 'حدث خطأ أثناء معاينة الملف');
    } finally {
      setBusy(false);
    }
  }

  async function handleCommit() {
    onNotifyError && onNotifyError('');
    if (!file) {
      onNotifyError && onNotifyError('يرجى اختيار ملف Excel (.xlsx) أولاً.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('duplicatePolicy', duplicatePolicy);
      fd.append('actor', actorName || 'مسؤول الفرع');

      // ✅ التصحيح: إزالة header x-actor (لا يقبل العربية)
      // السيرفر يقرأ actor من body مباشرة
      const res = await fetch(`/api/import/${selectedModule}/commit`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'فشل تنفيذ الاستيراد');
      }
      setCommitResult(data);
      if (onNotifySuccess) {
        onNotifySuccess(
          `تم استيراد الملف (مضاف: ${data.summary.inserted}، محدث: ${data.summary.updated}، فاشل: ${data.summary.failed}).`
        );
      }
      if (onAfterImport) {
        await onAfterImport();
      }
    } catch (err) {
      onNotifyError && onNotifyError(err.message || 'حدث خطأ أثناء اعتماد الاستيراد');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-2xl border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3>معالج الاستيراد والتصدير عبر Excel</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              معاينة وتحقق قبل الاعتماد، نسخة احتياطية تلقائية قبل الاستيراد، معاملة واحدة، وتقرير أخطاء Excel
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer text-xs font-bold"
            >
              تحميل قالب القسم
            </button>
            <button
              type="button"
              onClick={handleExportFiltered}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer text-xs font-bold"
            >
              تصدير القسم (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportAll}
              className="px-3.5 py-1.5 rounded-xl bg-[#0F2C59] text-white hover:bg-[#1864B8] cursor-pointer text-xs font-bold"
            >
              تصدير شامل لكل الأقسام (.xlsx)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">القسم المستهدف</label>
            <select
              value={selectedModule}
              onChange={(e) => {
                setSelectedModule(e.target.value);
                setPreviewData(null);
                setCommitResult(null);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {MODULES.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">سياسة السجلات المكررة</label>
            <select
              value={duplicatePolicy}
              onChange={(e) => setDuplicatePolicy(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="skip">تخطي المكرر (Skip)</option>
              <option value="update">تحديث المكرر (Update)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">ملف Excel (.xlsx)</label>
            <input
              type="file"
              accept=".xlsx"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setPreviewData(null);
                setCommitResult(null);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm bg-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy || !file}
            onClick={handlePreview}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'جاري المعالجة...' : '1. معاينة والتحقق من الملف'}
          </button>
          <button
            type="button"
            disabled={busy || !file}
            onClick={handleCommit}
            className="rounded-xl bg-emerald-700 text-white px-5 py-2 text-sm font-bold hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'جاري التنفيذ...' : '2. اعتماد الاستيراد'}
          </button>
        </div>
      </section>

      {previewData && (
        <section className="bg-white rounded-2xl border p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-800">
              نتيجة المعاينة ({previewData.fileName}) — إجمالي الصفوف: {previewData.totalRows}
            </h4>
            <div className="text-xs space-x-3 space-x-reverse">
              <span className="text-emerald-700 font-bold">صالح: {previewData.validCount}</span>
              <span className="text-rose-700 font-bold">يحتاج تصحيح: {previewData.invalidCount}</span>
            </div>
          </div>
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2 px-3">الصف</th>
                  <th className="py-2 px-3">الحالة</th>
                  <th className="py-2 px-3">البيانات</th>
                  <th className="py-2 px-3">ملاحظات التحقق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(previewData.rows || []).map((r) => (
                  <tr key={r.rowNumber}>
                    <td className="py-2 px-3 font-mono">{r.rowNumber}</td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full border ${
                          r.valid
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {r.valid ? 'صالح' : 'خطأ'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-700">
                      {Object.values(r.data || {})
                        .filter(Boolean)
                        .join(' | ')}
                    </td>
                    <td className="py-2 px-3 text-rose-700">{(r.errors || []).join('، ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {commitResult && (
        <section className="bg-white rounded-2xl border p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-800">ملخص تنفيذ الاستيراد</h4>
              <p className="text-xs text-slate-600">
                نسخة احتياطية قبل الاستيراد: <span className="font-mono">{commitResult.backupFileName}</span> | مضاف:{' '}
                <b>{commitResult.summary.inserted}</b> | محدث: <b>{commitResult.summary.updated}</b> | متخطى:{' '}
                <b>{commitResult.summary.skipped}</b> | فاشل: <b>{commitResult.summary.failed}</b>
              </p>
            </div>
            {commitResult.errorReportBase64 && (
              <button
                type="button"
                onClick={() => handleDownloadErrorReport(commitResult.errorReportBase64)}
                className="rounded-xl bg-rose-700 text-white px-3.5 py-1.5 text-xs font-bold hover:bg-rose-800 cursor-pointer"
              >
                تحميل تقرير الأخطاء (.xlsx)
              </button>
            )}
          </div>
        </section>
      )}

      <section className="bg-white rounded-2xl border p-5 space-y-3">
        <h4 className="text-sm font-bold text-slate-800">
          سجل عمليات الاستيراد السابقة ({importLogs.length})
        </h4>
        {importLogs.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد عمليات استيراد مسجلة بعد.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2 px-3">القسم</th>
                  <th className="py-2 px-3">الملف</th>
                  <th className="py-2 px-3">الإجمالي</th>
                  <th className="py-2 px-3">مضاف</th>
                  <th className="py-2 px-3">محدث</th>
                  <th className="py-2 px-3">متخطى</th>
                  <th className="py-2 px-3">فاشل</th>
                  <th className="py-2 px-3">المنفّذ</th>
                  <th className="py-2 px-3">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {importLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 px-3 font-bold">{log.module}</td>
                    <td className="py-2 px-3 font-mono">{log.file_name}</td>
                    <td className="py-2 px-3">{log.total_rows}</td>
                    <td className="py-2 px-3 text-emerald-700 font-bold">{log.inserted}</td>
                    <td className="py-2 px-3 text-sky-700 font-bold">{log.updated}</td>
                    <td className="py-2 px-3 text-slate-600">{log.skipped}</td>
                    <td className="py-2 px-3 text-rose-700 font-bold">{log.failed}</td>
                    <td className="py-2 px-3">{log.actor}</td>
                    <td className="py-2 px-3 text-slate-500">{log.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}