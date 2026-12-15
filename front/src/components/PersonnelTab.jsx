import { useMemo, useState } from 'react';

const PERSONNEL_STATUSES = ['نشط', 'إجازة', 'مأمورية', 'منتدب'];

const EMPTY_PERSON_FORM = {
  full_name: '',
  rank_title: '',
  service_number: '',
  department: '',
  status: 'نشط',
  notes: '',
};

const PERSONNEL_BADGE_MAP = {
  نشط: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  إجازة: 'bg-amber-50 text-amber-700 border-amber-200',
  مأمورية: 'bg-sky-50 text-sky-700 border-sky-200',
  منتدب: 'bg-purple-50 text-purple-700 border-purple-200',
};

export default function PersonnelTab({
  personnel,
  loading,
  saving,
  onSave,
  onDelete,
  onNotifyError,
}) {
  const [form, setForm] = useState(EMPTY_PERSON_FORM);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('الكل');

  const stats = useMemo(() => {
    const total = personnel.length;
    const active = personnel.filter((p) => p.status === 'نشط').length;
    const away = total - active;
    return { total, active, away };
  }, [personnel]);

  const filteredPersonnel = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return personnel.filter((person) => {
      const matchesStatus = statusFilter === 'الكل' || person.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;

      const haystack = [
        person.full_name,
        person.rank_title,
        person.service_number || '',
        person.department,
        person.notes || '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [personnel, searchQuery, statusFilter]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function startEdit(person) {
    setEditingId(person.id);
    setForm({
      full_name: person.full_name || '',
      rank_title: person.rank_title || '',
      service_number: person.service_number || '',
      department: person.department || '',
      status: person.status || 'نشط',
      notes: person.notes || '',
    });
    onNotifyError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_PERSON_FORM);
    onNotifyError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    onNotifyError('');

    if (!form.full_name.trim() || !form.rank_title.trim() || !form.department.trim()) {
      onNotifyError('يرجى إدخال الاسم والرتبة والقسم.');
      return;
    }

    const ok = await onSave(form, editingId);
    if (ok) {
      setEditingId(null);
      setForm(EMPTY_PERSON_FORM);
    }
  }

  async function handleDeleteClick(person) {
    const deleted = await onDelete(person);
    if (deleted && editingId === person.id) {
      cancelEdit();
    }
  }

  return (
    <>
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي قوة الفرع</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">متواجد (نشط)</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{stats.active}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">خارج التواجد (إجازة / مأمورية / منتدب)</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">{stats.away}</div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 print:hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800">
            {editingId ? 'تعديل بيانات فرد' : 'إضافة فرد جديد'}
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
            <label className="block text-xs font-medium text-slate-700 mb-1">الاسم الكامل *</label>
            <input
              type="text"
              name="full_name"
              value={form.full_name}
              onChange={handleChange}
              placeholder="مثال: أحمد محمود حسن"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الرتبة / الدرجة *</label>
            <input
              type="text"
              name="rank_title"
              value={form.rank_title}
              onChange={handleChange}
              placeholder="مثال: رائد / مهندس / فني"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الرقم العسكري / الوظيفي</label>
            <input
              type="text"
              name="service_number"
              value={form.service_number}
              onChange={handleChange}
              placeholder="مثال: 10452"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">القسم / التخصص *</label>
            <input
              type="text"
              name="department"
              value={form.department}
              onChange={handleChange}
              placeholder="مثال: الشبكات / الصيانة"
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
              {PERSONNEL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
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
              {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة الفرد'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-800">سجل الأفراد ({filteredPersonnel.length})</h2>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم، الرقم، أو القسم..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-60 focus:outline-none focus:border-slate-600"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="الكل">كل الحالات</option>
              {PERSONNEL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">جاري تحميل البيانات...</div>
        ) : filteredPersonnel.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">لا توجد سجلات مطابقة.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2.5 px-3 font-semibold">الاسم</th>
                  <th className="py-2.5 px-3 font-semibold">الرتبة / الدرجة</th>
                  <th className="py-2.5 px-3 font-semibold">الرقم</th>
                  <th className="py-2.5 px-3 font-semibold">القسم</th>
                  <th className="py-2.5 px-3 font-semibold">الحالة</th>
                  <th className="py-2.5 px-3 font-semibold">ملاحظات</th>
                  <th className="py-2.5 px-3 font-semibold print:hidden">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPersonnel.map((person) => (
                  <tr key={person.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-medium text-slate-900">{person.full_name}</td>
                    <td className="py-2.5 px-3 text-slate-700">{person.rank_title}</td>
                    <td className="py-2.5 px-3 text-slate-600">{person.service_number || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-700">{person.department}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          PERSONNEL_BADGE_MAP[person.status] ||
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {person.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">{person.notes || '—'}</td>
                    <td className="py-2.5 px-3 print:hidden">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(person)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(person)}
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