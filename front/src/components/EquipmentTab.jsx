import { useMemo, useState } from 'react';

const EQUIPMENT_STATUSES = ['سليم', 'تحت الصيانة', 'مستهلك'];

const EMPTY_EQUIPMENT_FORM = {
  name: '',
  serial_number: '',
  category: '',
  quantity: 1,
  status: 'سليم',
  location_name: '',
  ip_address: '',
  domain_name: '',
  custodian_name: '',
  notes: '',
};

const EQUIPMENT_BADGE_MAP = {
  سليم: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'تحت الصيانة': 'bg-amber-50 text-amber-700 border-amber-200',
  مستهلك: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function EquipmentTab({
  equipment,
  loading,
  saving,
  onSave,
  onDelete,
  onNotifyError,
}) {
  const [form, setForm] = useState(EMPTY_EQUIPMENT_FORM);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('الكل');
  const [locationFilter, setLocationFilter] = useState('الكل');

  const stats = useMemo(() => {
    const totalRecords = equipment.length;
    const totalDevices = equipment.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const maintenanceCount = equipment.filter((item) => item.status === 'تحت الصيانة').length;
    return { totalRecords, totalDevices, maintenanceCount };
  }, [equipment]);

  const workshopSummary = useMemo(() => {
    const map = new Map();
    for (const item of equipment) {
      const loc = (item.location_name || '').trim() || 'غير محدد';
      const qty = Number(item.quantity) || 0;
      const current = map.get(loc) || { location: loc, devicesCount: 0, recordsCount: 0 };
      current.devicesCount += qty;
      current.recordsCount += 1;
      map.set(loc, current);
    }
    return Array.from(map.values()).sort((a, b) => b.devicesCount - a.devicesCount);
  }, [equipment]);

  const locationOptions = useMemo(() => {
    return workshopSummary.map((w) => w.location);
  }, [workshopSummary]);

  const filteredEquipment = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return equipment.filter((item) => {
      const itemLoc = (item.location_name || '').trim() || 'غير محدد';
      const matchesLocation = locationFilter === 'الكل' || itemLoc === locationFilter;
      if (!matchesLocation) return false;

      const matchesStatus = statusFilter === 'الكل' || item.status === statusFilter;
      if (!matchesStatus) return false;

      if (!q) return true;

      const haystack = [
        item.name,
        item.serial_number || '',
        item.category,
        item.location_name || '',
        item.ip_address || '',
        item.domain_name || '',
        item.custodian_name || '',
        item.notes || '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [equipment, searchQuery, statusFilter, locationFilter]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function startEdit(item) {
    setEditingId(item.id);
    setForm({
      name: item.name || '',
      serial_number: item.serial_number || '',
      category: item.category || '',
      quantity: item.quantity ?? 1,
      status: item.status || 'سليم',
      location_name: item.location_name || '',
      ip_address: item.ip_address || '',
      domain_name: item.domain_name || '',
      custodian_name: item.custodian_name || '',
      notes: item.notes || '',
    });
    onNotifyError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_EQUIPMENT_FORM);
    onNotifyError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    onNotifyError('');

    const qtyNumber = Number(form.quantity);
    if (!form.name.trim() || !form.category.trim()) {
      onNotifyError('يرجى إدخال اسم الجهاز والفئة.');
      return;
    }
    if (!Number.isInteger(qtyNumber) || qtyNumber < 0) {
      onNotifyError('يرجى إدخال عدد صحيح أكبر من أو يساوي صفر.');
      return;
    }

    const ok = await onSave({ ...form, quantity: qtyNumber }, editingId);
    if (ok) {
      setEditingId(null);
      setForm(EMPTY_EQUIPMENT_FORM);
    }
  }

  async function handleDeleteClick(item) {
    const deleted = await onDelete(item);
    if (deleted && editingId === item.id) {
      cancelEdit();
    }
  }

  return (
    <>
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي الأجهزة في الفرع</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{stats.totalDevices}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">عدد الورش / المواقع المسجلة</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{workshopSummary.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">أجهزة تحت الصيانة</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">{stats.maintenanceCount}</div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">عدد الأجهزة في كل ورشة / مكان</h2>
          {locationFilter !== 'الكل' && (
            <button
              type="button"
              onClick={() => setLocationFilter('الكل')}
              className="text-xs text-slate-600 hover:text-slate-900 underline cursor-pointer print:hidden"
            >
              إلغاء فلتر المكان ({locationFilter})
            </button>
          )}
        </div>

        {workshopSummary.length === 0 ? (
          <div className="text-xs text-slate-500">لا توجد أجهزة مسجلة بالورش بعد.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {workshopSummary.map((ws) => {
              const active = locationFilter === ws.location;
              return (
                <button
                  key={ws.location}
                  type="button"
                  onClick={() => setLocationFilter(active ? 'الكل' : ws.location)}
                  className={`text-right rounded-xl border p-3.5 transition cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-slate-50/70 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-xs opacity-80 truncate">{ws.location}</div>
                  <div className="flex items-baseline justify-between mt-1.5">
                    <span className="text-xl font-bold">{ws.devicesCount}</span>
                    <span className="text-[11px] opacity-75">جهاز ({ws.recordsCount} سجل)</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 print:hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800">
            {editingId ? 'تعديل بيانات جهاز / عهدة' : 'إضافة جهاز أو عهدة جديدة'}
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

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">اسم الجهاز / الصنف *</label>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="مثال: جهاز عمل / محطة اختبار"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">المكان / الورشة *</label>
            <input
              type="text"
              list="workshops-list"
              name="location_name"
              value={form.location_name}
              onChange={handleChange}
              placeholder="مثال: الورشة الرئيسية / ورشة الصيانة 1"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
            <datalist id="workshops-list">
              {locationOptions
                .filter((loc) => loc !== 'غير محدد')
                .map((loc) => (
                  <option key={loc} value={loc} />
                ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">عنوان IP</label>
            <input
              type="text"
              name="ip_address"
              value={form.ip_address}
              onChange={handleChange}
              placeholder="مثال: 192.168.10.25"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الاسم على الدومين</label>
            <input
              type="text"
              name="domain_name"
              value={form.domain_name}
              onChange={handleChange}
              placeholder="مثال: ws-01.branch.local"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الفئة *</label>
            <input
              type="text"
              name="category"
              value={form.category}
              onChange={handleChange}
              placeholder="مثال: حواسب / أجهزة قياس / شبكات"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">العدد / الكمية *</label>
            <input
              type="number"
              min="0"
              name="quantity"
              value={form.quantity}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الحالة</label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              {EQUIPMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الرقم التسلسلي</label>
            <input
              type="text"
              name="serial_number"
              value={form.serial_number}
              onChange={handleChange}
              placeholder="مثال: SN-88912"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">المسؤول عن العهدة</label>
            <input
              type="text"
              name="custodian_name"
              value={form.custodian_name}
              onChange={handleChange}
              placeholder="اسم المسؤول أو الفني"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">ملاحظات</label>
            <input
              type="text"
              name="notes"
              value={form.notes}
              onChange={handleChange}
              placeholder="أي ملاحظات إضافية"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div className="md:col-span-3 flex justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-800 text-white px-5 py-2 text-sm font-medium hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة الجهاز'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-800">
            سجل الأجهزة والعهدة ({filteredEquipment.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالجهاز، الورشة، IP، أو الدومين..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-64 focus:outline-none focus:border-slate-600"
            />

            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="الكل">كل الورش / الأماكن</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="الكل">كل الحالات</option>
              {EQUIPMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">جاري تحميل البيانات...</div>
        ) : filteredEquipment.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">لا توجد أجهزة مطابقة.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2.5 px-3 font-semibold">الجهاز</th>
                  <th className="py-2.5 px-3 font-semibold">المكان / الورشة</th>
                  <th className="py-2.5 px-3 font-semibold">IP</th>
                  <th className="py-2.5 px-3 font-semibold">الاسم على الدومين</th>
                  <th className="py-2.5 px-3 font-semibold">الفئة</th>
                  <th className="py-2.5 px-3 font-semibold">العدد</th>
                  <th className="py-2.5 px-3 font-semibold">الحالة</th>
                  <th className="py-2.5 px-3 font-semibold print:hidden">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEquipment.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{item.name}</td>
                    <td className="py-2.5 px-3 text-slate-700">{item.location_name || 'غير محدد'}</td>
                    <td className="py-2.5 px-3 text-slate-700 font-mono text-xs">{item.ip_address || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-700 font-mono text-xs">{item.domain_name || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-700">{item.category}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{item.quantity}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          EQUIPMENT_BADGE_MAP[item.status] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 print:hidden">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item)}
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