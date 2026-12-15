import { useMemo, useState } from 'react';

export default function AuditLogTab({ logs, loading, onRefresh }) {
  const [moduleFilter, setModuleFilter] = useState('الكل');
  const [searchQuery, setSearchQuery] = useState('');

  const modules = useMemo(() => {
    const set = new Set((logs || []).map((l) => l.module).filter(Boolean));
    return ['الكل', ...Array.from(set)];
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (logs || []).filter((entry) => {
      const matchMod = moduleFilter === 'الكل' || entry.module === moduleFilter;
      if (!matchMod) return false;
      if (!q) return true;
      return [entry.module, entry.action, entry.summary, entry.actor, entry.created_at]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [logs, moduleFilter, searchQuery]);

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-800">
          سجل العمليات والتعديلات ({filteredLogs.length})
        </h2>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-slate-600"
          >
            {modules.map((m) => (
              <option key={m} value={m}>
                {m === 'الكل' ? 'كل الأقسام' : m}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في السجل أو المنفّذ..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-60 focus:outline-none focus:border-slate-600"
          />

          <button
            type="button"
            onClick={onRefresh}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            تحديث
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-8 text-center text-sm text-slate-500">جاري تحميل سجل العمليات...</div>
      ) : filteredLogs.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">لا توجد عمليات مسجلة مطابقة.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="py-2.5 px-3 font-semibold">القسم</th>
                <th className="py-2.5 px-3 font-semibold">نوع العملية</th>
                <th className="py-2.5 px-3 font-semibold">البيان</th>
                <th className="py-2.5 px-3 font-semibold">المنفّذ</th>
                <th className="py-2.5 px-3 font-semibold">التوقيت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-medium text-slate-800">{entry.module}</td>
                  <td className="py-2.5 px-3 text-slate-700">{entry.action}</td>
                  <td className="py-2.5 px-3 text-slate-700">{entry.summary}</td>
                  <td className="py-2.5 px-3 text-slate-600">{entry.actor || 'النظام'}</td>
                  <td className="py-2.5 px-3 text-xs text-slate-500">{entry.created_at || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}