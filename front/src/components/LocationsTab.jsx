import { useMemo, useState } from 'react';

const LOCATION_TYPES = [
  { value: 'building', label: 'مبنى' },
  { value: 'workshop', label: 'ورشة' },
  { value: 'office', label: 'مكتب' },
  { value: 'warehouse', label: 'مخزن' },
  { value: 'room', label: 'غرفة' },
];

const TYPE_LABEL_MAP = {
  building: 'مبنى',
  workshop: 'ورشة',
  office: 'مكتب',
  warehouse: 'مخزن',
  room: 'غرفة',
};

const EMPTY_LOCATION_FORM = {
  name: '',
  type: 'workshop',
  parent_id: '',
  description: '',
};

export default function LocationsTab({
  locations,
  equipment,
  loading,
  saving,
  onSave,
  onDelete,
  onNotifyError,
}) {
  const [form, setForm] = useState(EMPTY_LOCATION_FORM);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('الكل');

  const deviceCountByLocation = useMemo(() => {
    const map = new Map();
    for (const item of equipment) {
      const loc = (item.location_name || '').trim();
      if (!loc) continue;
      const qty = Number(item.quantity) || 0;
      map.set(loc, (map.get(loc) || 0) + qty);
    }
    return map;
  }, [equipment]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locations.filter((loc) => {
      const matchesType = typeFilter === 'الكل' || loc.type === typeFilter;
      if (!matchesType) return false;
      if (!q) return true;

      const haystack = [
        loc.name,
        TYPE_LABEL_MAP[loc.type] || loc.type,
        loc.parent_name || '',
        loc.description || '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [locations, searchQuery, typeFilter]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function startEdit(loc) {
    setEditingId(loc.id);
    setForm({
      name: loc.name || '',
      type: loc.type || 'workshop',
      parent_id: loc.parent_id ? String(loc.parent_id) : '',
      description: loc.description || '',
    });
    onNotifyError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_LOCATION_FORM);
    onNotifyError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    onNotifyError('');

    if (!form.name.trim()) {
      onNotifyError('يرجى إدخال اسم الموقع أو الورشة.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      type: form.type,
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      description: form.description.trim(),
    };

    const ok = await onSave(payload, editingId);
    if (ok) {
      setEditingId(null);
      setForm(EMPTY_LOCATION_FORM);
    }
  }

  async function handleDeleteClick(loc) {
    const deleted = await onDelete(loc);
    if (deleted && editingId === loc.id) {
      cancelEdit();
    }
  }

  const parentCandidates = locations.filter((loc) => loc.id !== editingId);

  return (
    <>
      <section className="bg-white rounded-xl border border-slate-200 p-5 print:hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800">
            {editingId ? 'تعديل موقع / ورشة' : 'إضافة موقع أو ورشة جديدة'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-xs text-slate-600 hover:text-slate-900 underline cursor-pointer"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">اسم الموقع / الورشة *</label>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="مثال: ورشة الصيانة 1 / مبنى القيادة"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">نوع الموقع</label>
            <select
              name="type"
              value={form.type}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              {LOCATION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">يتبع موقعاً أعلى (اختياري)</label>
            <select
              name="parent_id"
              value={form.parent_id}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="">بدون موقع أب (مستوى رئيسي)</option>
              {parentCandidates.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({TYPE_LABEL_MAP[p.type] || p.type})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">وصف أو ملاحظات</label>
            <input
              type="text"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="مثال: الدور الأرضي - جناح المعدات"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div className="md:col-span-4 flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-800 text-white px-5 py-2 text-sm font-medium hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة الموقع'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-800">
            دليل المواقع والورش ({filteredLocations.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث باسم الموقع أو التبعية..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-60 focus:outline-none focus:border-slate-600"
            />

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="الكل">كل الأنواع</option>
              {LOCATION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">جاري تحميل المواقع...</div>
        ) : filteredLocations.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">لا توجد مواقع مسجلة بعد.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2.5 px-3 font-semibold">الاسم</th>
                  <th className="py-2.5 px-3 font-semibold">النوع</th>
                  <th className="py-2.5 px-3 font-semibold">يتبع</th>
                  <th className="py-2.5 px-3 font-semibold">عدد الأجهزة</th>
                  <th className="py-2.5 px-3 font-semibold">الوصف</th>
                  <th className="py-2.5 px-3 font-semibold print:hidden">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLocations.map((loc) => (
                  <tr key={loc.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{loc.name}</td>
                    <td className="py-2.5 px-3 text-slate-700">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        {TYPE_LABEL_MAP[loc.type] || loc.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{loc.parent_name || '—'}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">
                      {deviceCountByLocation.get(loc.name) || 0}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{loc.description || '—'}</td>
                    <td className="py-2.5 px-3 print:hidden">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(loc)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(loc)}
                          className="rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}