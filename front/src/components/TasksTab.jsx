import { useMemo, useState } from 'react';

const PRIORITIES = [
  { value: 'low', label: 'منخفض' },
  { value: 'medium', label: 'متوسط' },
  { value: 'high', label: 'عالي' },
  { value: 'urgent', label: 'عاجل' },
];

const STATUSES = [
  { value: 'pending', label: 'قيد الانتظار' },
  { value: 'in_progress', label: 'جاري التنفيذ' },
  { value: 'completed', label: 'مكتمل' },
  { value: 'cancelled', label: 'ملغي' },
];

const PRIORITY_LABEL_MAP = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'عالي',
  urgent: 'عاجل',
};

const STATUS_LABEL_MAP = {
  pending: 'قيد الانتظار',
  in_progress: 'جاري التنفيذ',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

const PRIORITY_BADGE_MAP = {
  low: 'bg-slate-100 text-slate-700 border-slate-200',
  medium: 'bg-sky-50 text-sky-700 border-sky-200',
  high: 'bg-amber-50 text-amber-700 border-amber-200',
  urgent: 'bg-rose-50 text-rose-700 border-rose-200',
};

const STATUS_BADGE_MAP = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-sky-50 text-sky-700 border-sky-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
};

const EMPTY_TASK_FORM = {
  title: '',
  requester_section: '',
  assigned_to: '',
  priority: 'medium',
  status: 'pending',
  due_date: '',
  notes: '',
};

function isTaskOverdue(task) {
  if (!task.due_date) return false;
  if (task.status === 'completed' || task.status === 'cancelled') return false;
  const today = new Date().toISOString().slice(0, 10);
  return task.due_date < today;
}

export default function TasksTab({
  tasks,
  personnel,
  loading,
  saving,
  onSave,
  onDelete,
  onNotifyError,
}) {
  const [form, setForm] = useState(EMPTY_TASK_FORM);
  const [editingId, setEditingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('الكل');
  const [priorityFilter, setPriorityFilter] = useState('الكل');
  const [searchQuery, setSearchQuery] = useState('');

  const stats = useMemo(() => {
    const total = tasks.length;
    const open = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress').length;
    const overdue = tasks.filter(isTaskOverdue).length;
    return { total, open, overdue };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesStatus = statusFilter === 'الكل' || t.status === statusFilter;
      if (!matchesStatus) return false;

      const matchesPriority = priorityFilter === 'الكل' || t.priority === priorityFilter;
      if (!matchesPriority) return false;

      if (!q) return true;
      const haystack = [
        t.title,
        t.requester_section || '',
        t.assigned_to || '',
        t.due_date || '',
        t.notes || '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [tasks, statusFilter, priorityFilter, searchQuery]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function startEdit(task) {
    setEditingId(task.id);
    setForm({
      title: task.title || '',
      requester_section: task.requester_section || '',
      assigned_to: task.assigned_to || '',
      priority: task.priority || 'medium',
      status: task.status || 'pending',
      due_date: task.due_date || '',
      notes: task.notes || '',
    });
    onNotifyError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_TASK_FORM);
    onNotifyError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    onNotifyError('');

    if (!form.title.trim()) {
      onNotifyError('يرجى إدخال عنوان المهمة.');
      return;
    }

    const ok = await onSave(form, editingId);
    if (ok) {
      setEditingId(null);
      setForm(EMPTY_TASK_FORM);
    }
  }

  async function handleDeleteClick(task) {
    const deleted = await onDelete(task);
    if (deleted && editingId === task.id) {
      cancelEdit();
    }
  }

  return (
    <>
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">إجمالي مهام الفرع</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">مهام قيد التنفيذ / الانتظار</div>
          <div className="text-2xl font-bold text-sky-700 mt-1">{stats.open}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">مهام متأخرة عن الموعد</div>
          <div className="text-2xl font-bold text-rose-700 mt-1">{stats.overdue}</div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 print:hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-800">
            {editingId ? 'تعديل مهمة' : 'إضافة مهمة جديدة للفرع'}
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
            <label className="block text-xs font-medium text-slate-700 mb-1">عنوان المهمة *</label>
            <input
              type="text"
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="مثال: جرد أجهزة الورشة الرئيسية"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">المكلف بالتنفيذ</label>
            <input
              type="text"
              list="task-assignees-list"
              name="assigned_to"
              value={form.assigned_to}
              onChange={handleChange}
              placeholder="اسم الفرد أو المساعد"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
            <datalist id="task-assignees-list">
              {personnel.map((p) => (
                <option key={p.id} value={p.full_name} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الجهة / القسم الطالب</label>
            <input
              type="text"
              name="requester_section"
              value={form.requester_section}
              onChange={handleChange}
              placeholder="مثال: قيادة الفرع / الورشة"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الأولوية</label>
            <select
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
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
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">تاريخ الاستحقاق</label>
            <input
              type="date"
              name="due_date"
              value={form.due_date}
              onChange={handleChange}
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
              placeholder="تفاصيل إضافية أو تعليمات التنفيذ"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div className="md:col-span-3 flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-800 text-white px-5 py-2 text-sm font-medium hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة المهمة'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-800">
            سجل مهام الفرع ({filteredTasks.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالعنوان أو المكلف..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-56 focus:outline-none focus:border-slate-600"
            />

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="الكل">كل الأولويات</option>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-slate-600"
            >
              <option value="الكل">كل الحالات</option>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">جاري تحميل المهام...</div>
        ) : filteredTasks.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">لا توجد مهام مطابقة.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2.5 px-3 font-semibold">المهمة</th>
                  <th className="py-2.5 px-3 font-semibold">المكلف</th>
                  <th className="py-2.5 px-3 font-semibold">الأولوية</th>
                  <th className="py-2.5 px-3 font-semibold">الحالة</th>
                  <th className="py-2.5 px-3 font-semibold">تاريخ الاستحقاق</th>
                  <th className="py-2.5 px-3 font-semibold">ملاحظات</th>
                  <th className="py-2.5 px-3 font-semibold print:hidden">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.map((t) => {
                  const overdue = isTaskOverdue(t);
                  return (
                    <tr
                      key={t.id}
                      className={overdue ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        <div>{t.title}</div>
                        {t.requester_section && (
                          <div className="text-[11px] text-slate-500">الجهة: {t.requester_section}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{t.assigned_to || '—'}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            PRIORITY_BADGE_MAP[t.priority] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {PRIORITY_LABEL_MAP[t.priority] || t.priority}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            STATUS_BADGE_MAP[t.status] ||
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {STATUS_LABEL_MAP[t.status] || t.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        {t.due_date ? (
                          <span className={overdue ? 'text-rose-700 font-semibold' : 'text-slate-600'}>
                            {t.due_date} {overdue ? '(متأخرة)' : ''}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{t.notes || '—'}</td>
                      <td className="py-2.5 px-3 print:hidden">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(t)}
                            className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(t)}
                            className="rounded border border-rose-200 px-2.5 py-1 text-xs text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            حذف
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}