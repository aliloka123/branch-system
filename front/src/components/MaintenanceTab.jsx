import { useMemo, useState } from 'react';

const ORDER_PRIORITIES = ['عادي', 'عاجل', 'طارئ'];
const ORDER_STATUSES = ['مفتوح', 'جاري العمل', 'مكتمل'];

const EMPTY_ORDER_FORM = {
  title: '',
  equipment_name: '',
  priority: 'عادي',
  status: 'مفتوح',
  assigned_to: '',
  notes: '',
};

const PRIORITY_BADGE_MAP = {
  عادي: 'bg-slate-100 text-slate-700 border-slate-200',
  عاجل: 'bg-amber-50 text-amber-700 border-amber-200',
  طارئ: 'bg-rose-50 text-rose-700 border-rose-200',
};

const ORDER_STATUS_BADGE_MAP = {
  مفتوح: 'bg-sky-50 text-sky-700 border-sky-200',
  'جاري العمل': 'bg-amber-50 text-amber-700 border-amber-200',
  مكتمل: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function MaintenanceTab({
  orders,
  equipment,
  personnel,
  loading,
  saving,
  onSave,
  onDelete,
  onNotifyError,
}) {
  const [form, setForm] = useState(EMPTY_ORDER_FORM);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('الكل');

  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const openOrInProgress = orders.filter((o) => o.status !== 'مكتمل').length;
    const completedOrders = orders.filter((o) => o.status === 'مكتمل').length;
    return { totalOrders, openOrInProgress, completedOrders };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = statusFilter === 'الكل' || order.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;

      const haystack = [
        order.title,
        order.equipment_name,
        order.priority,
        order.assigned_to || '',
        order.notes || '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [orders, searchQuery, statusFilter]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function startEdit(order) {
    setEditingId(order.id);
    setForm({
      title: order.title || '',
      equipment_name: order.equipment_name || '',
      priority: order.priority || 'عادي',
      status: order.status || 'مفتوح',
      assigned_to: order.assigned_to || '',
      notes: order.notes || '',
    });
    onNotifyError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_ORDER_FORM);
    onNotifyError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    onNotifyError('');

    if (!form.title.trim() || !form.equipment_name.trim()) {
      onNotifyError('يرجى إدخال عنوان أمر الصيانة واسم المعدة.');
      return;
    }

    const ok = await onSave(form, editingId);
    if (ok) {
      setEditingId(null);
      setForm(EMPTY_ORDER_FORM);
    }
  }

  async function handleDeleteClick(order) {
    const deleted = await onDelete(order);
    if (deleted && editingId === order.id) {
      cancelEdit();
    }
  }

  return (
    <>
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي أوامر الصيانة</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{stats.totalOrders}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">مفتوح / جاري العمل</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">{stats.openOrInProgress}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">مكتمل</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{stats.completedOrders}</div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 print:hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800">
            {editingId ? 'تعديل أمر صيانة' : 'إنشاء أمر صيانة جديد'}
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
            <label className="block text-xs font-medium text-slate-700 mb-1">عنوان المهمة / العطل *</label>
            <input
              type="text"
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="مثال: فحص وتبديل كابل الشبكة الرئيسي"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">اسم أو رقم المعدة *</label>
            <input
              type="text"
              list="equipment-suggestions"
              name="equipment_name"
              value={form.equipment_name}
              onChange={handleChange}
              placeholder="اختر من العهدة أو اكتب اسم المعدة"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
            <datalist id="equipment-suggestions">
              {equipment.map((item) => (
                <option
                  key={item.id}
                  value={item.serial_number ? `${item.name} (${item.serial_number})` : item.name}
                />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">درجة الأولوية</label>
            <select
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              {ORDER_PRIORITIES.map((pr) => (
                <option key={pr} value={pr}>
                  {pr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الحالة</label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الفني / المسؤول المكلف</label>
            <input
              type="text"
              list="personnel-suggestions"
              name="assigned_to"
              value={form.assigned_to}
              onChange={handleChange}
              placeholder="اختر من الأفراد أو اكتب الاسم"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
            <datalist id="personnel-suggestions">
              {personnel.map((person) => (
                <option key={person.id} value={`${person.rank_title} / ${person.full_name}`} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ملاحظات</label>
            <input
              type="text"
              name="notes"
              value={form.notes}
              onChange={handleChange}
              placeholder="تفاصيل إضافية أو قطع غيار مطلوبة"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div className="md:col-span-3 flex justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-800 text-white px-5 py-2 text-sm font-medium hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة أمر الصيانة'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-800">
            سجل أوامر الصيانة ({filteredOrders.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالعنوان، المعدة، أو الفني..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-64 focus:outline-none focus:border-slate-600"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="الكل">كل الحالات</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">جاري تحميل البيانات...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">لا توجد أوامر صيانة مطابقة.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2.5 px-3 font-semibold">المهمة / العطل</th>
                  <th className="py-2.5 px-3 font-semibold">المعدة</th>
                  <th className="py-2.5 px-3 font-semibold">الأولوية</th>
                  <th className="py-2.5 px-3 font-semibold">الحالة</th>
                  <th className="py-2.5 px-3 font-semibold">المكلف</th>
                  <th className="py-2.5 px-3 font-semibold">ملاحظات</th>
                  <th className="py-2.5 px-3 font-semibold print:hidden">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{order.title}</td>
                    <td className="py-2.5 px-3 text-slate-700">{order.equipment_name}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          PRIORITY_BADGE_MAP[order.priority] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {order.priority}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          ORDER_STATUS_BADGE_MAP[order.status] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{order.assigned_to || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-500">{order.notes || '—'}</td>
                    <td className="py-2.5 px-3 print:hidden">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(order)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(order)}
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