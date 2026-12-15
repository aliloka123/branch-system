import { useMemo, useState } from 'react';

const EMPTY_TRANSFER_FORM = {
  equipment_id: '',
  to_location: '',
  to_custodian: '',
  transfer_date: new Date().toISOString().slice(0, 10),
  notes: '',
};

export default function TransfersTab({
  transfers,
  equipment,
  locations,
  personnel,
  loading,
  saving,
  onCreateTransfer,
  onNotifyError,
}) {
  const [form, setForm] = useState(EMPTY_TRANSFER_FORM);
  const [searchQuery, setSearchQuery] = useState('');

  const selectedEquipment = useMemo(
    () => equipment.find((e) => String(e.id) === String(form.equipment_id)) || null,
    [equipment, form.equipment_id]
  );

  const filteredTransfers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transfers;
    return transfers.filter((t) =>
      [
        t.equipment_name || '',
        t.serial_number || '',
        t.from_location || '',
        t.to_location || '',
        t.from_custodian || '',
        t.to_custodian || '',
        t.notes || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [transfers, searchQuery]);

  async function handleSubmit(e) {
    e.preventDefault();
    onNotifyError('');

    if (!form.equipment_id) {
      onNotifyError('يرجى اختيار الجهاز أو المعدة المراد نقلها.');
      return;
    }
    if (!form.to_location.trim()) {
      onNotifyError('يرجى تحديد الموقع أو الورشة الجديدة.');
      return;
    }

    const ok = await onCreateTransfer({
      equipment_id: Number(form.equipment_id),
      to_location: form.to_location.trim(),
      to_custodian: form.to_custodian.trim(),
      transfer_date: form.transfer_date,
      notes: form.notes.trim(),
    });

    if (ok) {
      setForm({
        ...EMPTY_TRANSFER_FORM,
        transfer_date: form.transfer_date,
      });
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-5 print:hidden">
        <h2 className="text-base font-bold text-slate-800 mb-4">تسجيل نقل جهاز أو معدة</h2>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الجهاز / المعدة *</label>
            <select
              value={form.equipment_id}
              onChange={(e) => setForm((p) => ({ ...p, equipment_id: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="">اختر الجهاز...</option>
              {equipment.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.name} {eq.serial_number ? `(${eq.serial_number})` : ''} — {eq.location_name || 'بدون موقع'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الموقع الحالي</label>
            <input
              type="text"
              readOnly
              value={selectedEquipment ? selectedEquipment.location_name || 'غير محدد' : '—'}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الموقع / الورشة الجديدة *</label>
            <input
              type="text"
              list="transfer-locations-list"
              value={form.to_location}
              onChange={(e) => setForm((p) => ({ ...p, to_location: e.target.value }))}
              placeholder="اختر أو اكتب الموقع الجديد"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
            <datalist id="transfer-locations-list">
              {locations.map((loc) => (
                <option key={loc.id} value={loc.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">المسؤول الجديد للعهدة (اختياري)</label>
            <input
              type="text"
              list="transfer-custodians-list"
              value={form.to_custodian}
              onChange={(e) => setForm((p) => ({ ...p, to_custodian: e.target.value }))}
              placeholder={
                selectedEquipment?.custodian_name
                  ? `الحالي: ${selectedEquipment.custodian_name}`
                  : 'اسم المسؤول الجديد'
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
            <datalist id="transfer-custodians-list">
              {personnel.map((person) => (
                <option key={person.id} value={person.full_name} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">تاريخ النقل</label>
            <input
              type="date"
              value={form.transfer_date}
              onChange={(e) => setForm((p) => ({ ...p, transfer_date: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ملاحظات</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="سبب النقل أو رقم المحضر"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div className="md:col-span-3 flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-800 text-white px-5 py-2 text-sm font-medium hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'جاري التنفيذ...' : 'اعتماد النقل وتحديث الجهاز'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-800">
            سجل عمليات نقل الأجهزة ({filteredTransfers.length})
          </h2>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث باسم الجهاز أو الموقع أو المسؤول..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-64 focus:outline-none focus:border-slate-600 print:hidden"
          />
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">جاري تحميل سجل النقل...</div>
        ) : filteredTransfers.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">لا توجد عمليات نقل مسجلة بعد.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2.5 px-3 font-semibold">الجهاز</th>
                  <th className="py-2.5 px-3 font-semibold">من موقع</th>
                  <th className="py-2.5 px-3 font-semibold">إلى موقع</th>
                  <th className="py-2.5 px-3 font-semibold">من مسؤول</th>
                  <th className="py-2.5 px-3 font-semibold">إلى مسؤول</th>
                  <th className="py-2.5 px-3 font-semibold">التاريخ</th>
                  <th className="py-2.5 px-3 font-semibold">ملاحظات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransfers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {t.equipment_name || `جهاز #${t.equipment_id}`}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{t.from_location || '—'}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{t.to_location}</td>
                    <td className="py-2.5 px-3 text-slate-600">{t.from_custodian || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-700">{t.to_custodian || '—'}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{t.transfer_date}</td>
                    <td className="py-2.5 px-3 text-slate-600">{t.notes || '—'}</td>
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