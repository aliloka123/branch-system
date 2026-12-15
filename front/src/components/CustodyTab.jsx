import { useEffect, useMemo, useState } from 'react';
import ConfirmModal from './ConfirmModal';

const EMPTY_ITEM = {
  item_code: '',
  name: '',
  category: '',
  unit: 'قطعة',
  current_balance: 0,
  min_quantity: 5,
  reorder_quantity: 10,
  lead_time_days: 7,
};

const EMPTY_MOVEMENT = {
  item_id: '',
  movement_type: 'in',
  quantity: '',
  reference_number: '',
  receiver_name: '',
  movement_date: new Date().toISOString().slice(0, 10),
  notes: '',
};

export default function CustodyTab({
  items = [],
  movements = [],
  history = [],
  loading = false,
  saving = false,
  onCreateItem,
  onUpdateItem,
  onCreateMovement,
  onCancelMovement,
  onNotifyError,
}) {
  const [activeSubTab, setActiveSubTab] = useState('items');
  const [itemForm, setItemForm] = useState(EMPTY_ITEM);
  const [editingItemId, setEditingItemId] = useState(null);
  const [movementForm, setMovementForm] = useState(EMPTY_MOVEMENT);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // فلاتر
  const [movementFilter, setMovementFilter] = useState('ALL');
  const [movementItemFilter, setMovementItemFilter] = useState('ALL');
  const [movementSearch, setMovementSearch] = useState('');

  const [historyEntityFilter, setHistoryEntityFilter] = useState('ALL');
  const [historyActionFilter, setHistoryActionFilter] = useState('ALL');
  const [historySearch, setHistorySearch] = useState('');

  const activeItems = useMemo(() => items.filter((it) => !it.is_deleted), [items]);
  const lowStockCount = useMemo(
    () =>
      activeItems.filter(
        (it) => Number(it.current_balance) <= Number(it.min_quantity)
      ).length,
    [activeItems]
  );
  const totalBalance = useMemo(
    () => activeItems.reduce((sum, it) => sum + Number(it.current_balance || 0), 0),
    [activeItems]
  );

  const filteredMovements = useMemo(() => {
    const q = movementSearch.trim().toLowerCase();
    return movements.filter((m) => {
      if (m.is_cancelled) return false;
      if (movementFilter !== 'ALL' && m.movement_type !== movementFilter) return false;
      if (movementItemFilter !== 'ALL' && String(m.item_id) !== String(movementItemFilter))
        return false;
      if (!q) return true;
      return (
        (m.item_name || '').toLowerCase().includes(q) ||
        (m.reference_number || '').toLowerCase().includes(q) ||
        (m.receiver_name || '').toLowerCase().includes(q) ||
        (m.notes || '').toLowerCase().includes(q)
      );
    });
  }, [movements, movementFilter, movementItemFilter, movementSearch]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return history.filter((entry) => {
      if (historyEntityFilter !== 'ALL' && entry.entity !== historyEntityFilter) return false;
      if (historyActionFilter !== 'ALL' && entry.action !== historyActionFilter) return false;
      if (!q) return true;
      return (
        (entry.entity || '').toLowerCase().includes(q) ||
        (entry.action || '').toLowerCase().includes(q) ||
        (entry.changes_json || '').toLowerCase().includes(q) ||
        (entry.changed_by || '').toLowerCase().includes(q) ||
        (entry.reason || '').toLowerCase().includes(q)
      );
    });
  }, [history, historyEntityFilter, historyActionFilter, historySearch]);

  function handleItemChange(field, value) {
    setItemForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleEditItem(item) {
    setItemForm({
      item_code: item.item_code || '',
      name: item.name || '',
      category: item.category || '',
      unit: item.unit || 'قطعة',
      current_balance: item.current_balance || 0,
      min_quantity: item.min_quantity || 5,
      reorder_quantity: item.reorder_quantity || 10,
      lead_time_days: item.lead_time_days || 7,
    });
    setEditingItemId(item.id);
    setActiveSubTab('items');
  }

  function handleResetItemForm() {
    setItemForm(EMPTY_ITEM);
    setEditingItemId(null);
  }

  async function handleItemSubmit(e) {
    e.preventDefault();
    if (!itemForm.item_code.trim() || !itemForm.name.trim()) {
      onNotifyError && onNotifyError('يرجى إدخال كود الصنف واسمه.');
      return;
    }
    const payload = {
      ...itemForm,
      current_balance: Number(itemForm.current_balance || 0),
      min_quantity: Number(itemForm.min_quantity || 5),
      reorder_quantity: Number(itemForm.reorder_quantity || 10),
      lead_time_days: Number(itemForm.lead_time_days || 7),
    };
    let ok = false;
    if (editingItemId) {
      ok = await onUpdateItem(editingItemId, payload);
    } else {
      ok = await onCreateItem(payload);
    }
    if (ok) {
      handleResetItemForm();
    }
  }

  function handleMovementChange(field, value) {
    setMovementForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleMovementSubmit(e) {
    e.preventDefault();
    if (!movementForm.item_id) {
      onNotifyError && onNotifyError('يرجى اختيار الصنف.');
      return;
    }
    const qty = Number(movementForm.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      onNotifyError && onNotifyError('يرجى إدخال كمية صحيحة أكبر من صفر.');
      return;
    }
    if (!movementForm.movement_date) {
      onNotifyError && onNotifyError('يرجى تحديد تاريخ الحركة.');
      return;
    }
    const item = activeItems.find(
      (it) => String(it.id) === String(movementForm.item_id)
    );
    if (
      movementForm.movement_type === 'out' &&
      item &&
      qty > Number(item.current_balance || 0)
    ) {
      onNotifyError &&
        onNotifyError(
          `الرصيد الحالي للصنف (${item.current_balance} ${item.unit}) أقل من الكمية المطلوبة (${qty}).`
        );
      return;
    }
    const payload = {
      ...movementForm,
      item_id: Number(movementForm.item_id),
      quantity: qty,
    };
    const ok = await onCreateMovement(payload);
    if (ok) {
      setMovementForm(EMPTY_MOVEMENT);
    }
  }

  function openCancelModal(movement) {
    setCancelTarget(movement);
    setCancelReason('');
    setShowCancelModal(true);
  }

  async function confirmCancelMovement() {
    if (!cancelReason.trim()) {
      onNotifyError && onNotifyError('يرجى إدخال سبب الإلغاء (إجباري).');
      return;
    }
    const ok = await onCancelMovement(cancelTarget.id, cancelReason.trim());
    if (ok) {
      setShowCancelModal(false);
      setCancelTarget(null);
      setCancelReason('');
    }
  }

  function openDeleteConfirm(item) {
    setDeleteTarget(item);
    setShowDeleteConfirm(true);
  }

  async function confirmDeleteItem() {
    if (!deleteTarget) return;
    // نستخدم onUpdateItem مع is_deleted = 1 للحذف الناعم
    const ok = await onUpdateItem(deleteTarget.id, {
      ...deleteTarget,
      is_deleted: 1,
    });
    if (ok) {
      setShowDeleteConfirm(false);
      setDeleteTarget(null);
    }
  }

  const selectedItemForMovement = useMemo(
    () => activeItems.find((it) => String(it.id) === String(movementForm.item_id)) || null,
    [activeItems, movementForm.item_id]
  );

  if (loading && items.length === 0) {
    return (
      <div className="bg-white rounded-2xl border p-8 text-center text-sm text-slate-500">
        جاري تحميل بيانات المخزن...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* بطاقات الإحصائيات */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-semibold text-slate-500">إجمالي الأصناف</div>
          <div className="text-2xl font-extrabold text-[#171822] mt-1">{activeItems.length}</div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-semibold text-slate-500">إجمالي الرصيد</div>
          <div className="text-2xl font-extrabold text-[#0F2C59] mt-1">
            {totalBalance.toLocaleString('ar-EG')}
          </div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-semibold text-slate-500">أصناف منخفضة الرصيد</div>
          <div
            className={`text-2xl font-extrabold mt-1 ${
              lowStockCount > 0 ? 'text-[#B83227]' : 'text-[#4E6E28]'
            }`}
          >
            {lowStockCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-semibold text-slate-500">الحركات المسجلة</div>
          <div className="text-2xl font-extrabold text-[#171822] mt-1">
            {movements.filter((m) => !m.is_cancelled).length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-semibold text-slate-500">سجلات التاريخ</div>
          <div className="text-2xl font-extrabold text-[#0F2C59] mt-1">{history.length}</div>
        </div>
      </section>

      {/* تبويبات فرعية */}
      <section className="bg-white rounded-2xl border p-2 flex flex-wrap gap-1.5">
        {[
          { key: 'items', label: 'أصناف المخزن' },
          { key: 'movements', label: 'الحركات المخزنية' },
          { key: 'history', label: 'سجل تاريخ العهدة' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveSubTab(t.key)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
              activeSubTab === t.key
                ? 'bg-[#171822] text-[#F6F3D8] shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </section>

      {/* =========================================================
          تبويب أصناف المخزن
          ========================================================= */}
      {activeSubTab === 'items' && (
        <div className="space-y-5">
          <section className="bg-white rounded-2xl border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3>{editingItemId ? 'تعديل صنف مخزني' : 'إضافة صنف مخزني جديد'}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  يتم توثيق كل إضافة أو تعديل في سجل تاريخ العهدة تلقائياً
                </p>
              </div>
              {editingItemId && (
                <button
                  type="button"
                  onClick={handleResetItemForm}
                  className="text-xs font-bold text-slate-600 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 cursor-pointer"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>
            <form
              onSubmit={handleItemSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  كود الصنف *
                </label>
                <input
                  type="text"
                  required
                  value={itemForm.item_code}
                  onChange={(e) => handleItemChange('item_code', e.target.value)}
                  placeholder="مثال: ITM-201"
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  اسم الصنف *
                </label>
                <input
                  type="text"
                  required
                  value={itemForm.name}
                  onChange={(e) => handleItemChange('name', e.target.value)}
                  placeholder="مثال: كابل شبكة Cat6"
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">الفئة</label>
                <input
                  type="text"
                  value={itemForm.category}
                  onChange={(e) => handleItemChange('category', e.target.value)}
                  placeholder="مثال: شبكات، كهرباء، ورق..."
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">الوحدة</label>
                <select
                  value={itemForm.unit}
                  onChange={(e) => handleItemChange('unit', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                >
                  <option value="قطعة">قطعة</option>
                  <option value="رزمة">رزمة</option>
                  <option value="علبة">علبة</option>
                  <option value="كرتونة">كرتونة</option>
                  <option value="متر">متر</option>
                  <option value="كيلو">كيلو</option>
                  <option value="ورقة">ورقة</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {editingItemId ? 'الرصيد الحالي' : 'الرصيد الافتتاحي'}
                </label>
                <input
                  type="number"
                  min="0"
                  value={itemForm.current_balance}
                  onChange={(e) => handleItemChange('current_balance', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">الحد الأدنى</label>
                <input
                  type="number"
                  min="0"
                  value={itemForm.min_quantity}
                  onChange={(e) => handleItemChange('min_quantity', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  كمية إعادة الطلب
                </label>
                <input
                  type="number"
                  min="0"
                  value={itemForm.reorder_quantity}
                  onChange={(e) => handleItemChange('reorder_quantity', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  مدة التوريد (أيام)
                </label>
                <input
                  type="number"
                  min="0"
                  value={itemForm.lead_time_days}
                  onChange={(e) => handleItemChange('lead_time_days', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? 'جاري الحفظ...'
                    : editingItemId
                    ? 'تحديث بيانات الصنف'
                    : 'إضافة الصنف'}
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white rounded-2xl border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4>قائمة الأصناف ({activeItems.length})</h4>
              {lowStockCount > 0 && (
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-red-50 text-[#B83227] border border-red-200">
                  ⚠ {lowStockCount} صنف منخفض الرصيد
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>الكود</th>
                    <th>الاسم</th>
                    <th>الفئة</th>
                    <th>الوحدة</th>
                    <th>الرصيد</th>
                    <th>الحد الأدنى</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {activeItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-slate-500">
                        لا توجد أصناف مسجلة في المخزن.
                      </td>
                    </tr>
                  ) : (
                    activeItems.map((it) => {
                      const isLow = Number(it.current_balance) <= Number(it.min_quantity);
                      return (
                        <tr key={it.id}>
                          <td className="font-mono font-bold text-[#0F2C59]">{it.item_code}</td>
                          <td className="font-semibold">{it.name}</td>
                          <td>{it.category || '—'}</td>
                          <td>{it.unit}</td>
                          <td className="font-extrabold">{it.current_balance}</td>
                          <td>{it.min_quantity}</td>
                          <td>
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                                isLow
                                  ? 'bg-red-50 text-[#B83227]'
                                  : 'bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {isLow ? 'منخفض' : 'متوفر'}
                            </span>
                          </td>
                          <td className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleEditItem(it)}
                              className="text-xs font-bold text-[#0F2C59] hover:underline cursor-pointer"
                            >
                              تعديل
                            </button>
                            <button
                              type="button"
                              onClick={() => openDeleteConfirm(it)}
                              className="text-xs font-bold text-[#B83227] hover:underline cursor-pointer"
                            >
                              حذف
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* =========================================================
          تبويب الحركات المخزنية
          ========================================================= */}
      {activeSubTab === 'movements' && (
        <div className="space-y-5">
          <section className="bg-white rounded-2xl border p-5 space-y-4">
            <h3>تسجيل حركة مخزنية جديدة</h3>
            <form
              onSubmit={handleMovementSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
            >
              <div className="lg:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">الصنف *</label>
                <select
                  required
                  value={movementForm.item_id}
                  onChange={(e) => handleMovementChange('item_id', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                >
                  <option value="">— اختر الصنف —</option>
                  {activeItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.item_code} — {it.name} (الرصيد: {it.current_balance} {it.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">نوع الحركة *</label>
                <select
                  value={movementForm.movement_type}
                  onChange={(e) => handleMovementChange('movement_type', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                >
                  <option value="in">وارد (إضافة للمخزن)</option>
                  <option value="out">صادر (خصم من المخزن)</option>
                  <option value="return">مرتجع</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  الكمية ({selectedItemForMovement?.unit || 'وحدة'}) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={movementForm.quantity}
                  onChange={(e) => handleMovementChange('quantity', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  رقم المرجع / الإذن
                </label>
                <input
                  type="text"
                  value={movementForm.reference_number}
                  onChange={(e) => handleMovementChange('reference_number', e.target.value)}
                  placeholder="مثال: PO-2026-014"
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  اسم المستلم / المورد
                </label>
                <input
                  type="text"
                  value={movementForm.receiver_name}
                  onChange={(e) => handleMovementChange('receiver_name', e.target.value)}
                  placeholder="اسم الشخص أو الجهة"
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  تاريخ الحركة *
                </label>
                <input
                  type="date"
                  required
                  value={movementForm.movement_date}
                  onChange={(e) => handleMovementChange('movement_date', e.target.value)}
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-bold text-slate-600 mb-1">ملاحظات</label>
                <input
                  type="text"
                  value={movementForm.notes}
                  onChange={(e) => handleMovementChange('notes', e.target.value)}
                  placeholder="أي تفاصيل إضافية"
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 px-4 text-sm cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'جاري التسجيل...' : 'تسجيل الحركة'}
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white rounded-2xl border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4>سجل الحركات المخزنية ({filteredMovements.length})</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={movementFilter}
                onChange={(e) => setMovementFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm"
              >
                <option value="ALL">كل أنواع الحركات</option>
                <option value="in">وارد</option>
                <option value="out">صادر</option>
                <option value="return">مرتجع</option>
              </select>
              <select
                value={movementItemFilter}
                onChange={(e) => setMovementItemFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm"
              >
                <option value="ALL">كل الأصناف</option>
                {activeItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.item_code} — {it.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={movementSearch}
                onChange={(e) => setMovementSearch(e.target.value)}
                placeholder="بحث في المرجع، المستلم، الملاحظات..."
                className="w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>الصنف</th>
                    <th>النوع</th>
                    <th>الكمية</th>
                    <th>المرجع</th>
                    <th>المستلم / المورد</th>
                    <th>الرصيد بعد</th>
                    <th>ملاحظات</th>
                    <th>إجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-8 text-slate-500">
                        لا توجد حركات مطابقة.
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((m) => {
                      const typeMap = {
                        in: { label: 'وارد', bg: 'bg-emerald-50', text: 'text-emerald-800', icon: '↓' },
                        out: { label: 'صادر', bg: 'bg-red-50', text: 'text-[#B83227]', icon: '↑' },
                        return: { label: 'مرتجع', bg: 'bg-blue-50', text: 'text-blue-800', icon: '↩' },
                      };
                      const style = typeMap[m.movement_type] || typeMap.in;
                      return (
                        <tr key={m.id}>
                          <td>{m.movement_date}</td>
                          <td className="font-semibold">{m.item_name}</td>
                          <td>
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-md ${style.bg} ${style.text}`}
                            >
                              <span>{style.icon}</span>
                              <span>{style.label}</span>
                            </span>
                          </td>
                          <td className="font-extrabold">{m.quantity}</td>
                          <td className="font-mono text-xs">{m.reference_number || '—'}</td>
                          <td>{m.receiver_name || '—'}</td>
                          <td className="font-bold text-[#4E6E28]">
                            {m.resulting_balance ?? '—'}
                          </td>
                          <td className="text-xs">{m.notes || '—'}</td>
                          <td>
                            <button
                              type="button"
                              onClick={() => openCancelModal(m)}
                              className="text-xs font-bold text-[#B83227] hover:underline cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* =========================================================
          تبويب سجل تاريخ العهدة
          ========================================================= */}
      {activeSubTab === 'history' && (
        <section className="bg-white rounded-2xl border overflow-hidden shadow-sm">
          {/* رأس القسم مع إحصائيات */}
          <div className="bg-gradient-to-l from-[#171822] to-[#26293a] px-5 py-4 border-b-2 border-[#4E6E28]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="!text-[#F6F3D8] text-base font-extrabold flex items-center gap-2">
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  سجل تاريخ العهدة
                </h3>
                <p className="text-xs text-[#F6F3D8]/70 mt-0.5">
                  تتبع كامل لجميع العمليات على أصناف المخزن والحركات المخزنية
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-[#4E6E28]/40 text-[#F6F3D8]">
                  إجمالي السجلات: {history.length}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#F6F3D8]/15 text-[#F6F3D8]">
                  حركات: {history.filter((h) => h.entity === 'movement').length}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#F6F3D8]/15 text-[#F6F3D8]">
                  أصناف: {history.filter((h) => h.entity === 'item').length}
                </span>
              </div>
            </div>
          </div>

          {/* الفلاتر */}
          <div className="p-5 border-b border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={historyEntityFilter}
              onChange={(e) => setHistoryEntityFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm"
            >
              <option value="ALL">كل الكيانات</option>
              <option value="item">أصناف فقط</option>
              <option value="movement">حركات فقط</option>
            </select>
            <select
              value={historyActionFilter}
              onChange={(e) => setHistoryActionFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm"
            >
              <option value="ALL">كل الإجراءات</option>
              <option value="create">إنشاء</option>
              <option value="update">تعديل</option>
              <option value="cancel">إلغاء</option>
              <option value="restore">استعادة</option>
            </select>
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="بحث في السجل..."
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          {/* محتوى الجدول */}
          <div className="p-5">
            {filteredHistory.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-sm">
                <svg
                  className="w-12 h-12 mx-auto mb-2 text-slate-300"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                لا توجد سجلات تاريخ مطابقة.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table>
                  <thead>
                    <tr>
                      <th>الكيان</th>
                      <th>نوع الإجراء</th>
                      <th>التفاصيل</th>
                      <th>السبب</th>
                      <th>بواسطة</th>
                      <th>التوقيت</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map((entry) => {
                      let details = {};
                      try {
                        details =
                          typeof entry.changes_json === 'string'
                            ? JSON.parse(entry.changes_json)
                            : entry.changes_json || {};
                      } catch {
                        details = { raw: entry.changes_json };
                      }

                      const isMovement = entry.entity === 'movement';
                      const entityLabel = isMovement ? 'حركة مخزنية' : 'صنف مخزني';
                      const entitySubLabel = isMovement
                        ? details.item_name || details.item_code || `#${entry.entity_id}`
                        : details.name || details.item_code || `#${entry.entity_id}`;

                      const actionMap = {
                        create: {
                          label: 'إنشاء',
                          bg: 'bg-emerald-50',
                          text: 'text-emerald-800',
                          border: 'border-emerald-200',
                          icon: '✚',
                        },
                        update: {
                          label: 'تعديل',
                          bg: 'bg-blue-50',
                          text: 'text-blue-800',
                          border: 'border-blue-200',
                          icon: '✎',
                        },
                        cancel: {
                          label: 'إلغاء',
                          bg: 'bg-red-50',
                          text: 'text-red-800',
                          border: 'border-red-200',
                          icon: '✕',
                        },
                        restore: {
                          label: 'استعادة',
                          bg: 'bg-amber-50',
                          text: 'text-amber-800',
                          border: 'border-amber-200',
                          icon: '↺',
                        },
                      };
                      const actionStyle = actionMap[entry.action] || actionMap.create;

                      const movementTypeMap = {
                        in: { label: 'وارد', color: 'text-emerald-700', icon: '↓' },
                        out: { label: 'صادر', color: 'text-[#B83227]', icon: '↑' },
                        return: { label: 'مرتجع', color: 'text-blue-700', icon: '↩' },
                        reversal: { label: 'عكسي', color: 'text-amber-700', icon: '⟲' },
                      };
                      const movementStyle = movementTypeMap[details.movement_type];

                      let detailsContent = null;
                      if (isMovement) {
                        detailsContent = (
                          <div className="space-y-1.5 text-xs">
                            <div className="flex items-center gap-2 flex-wrap">
                              {movementStyle && (
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 font-bold ${movementStyle.color}`}
                                >
                                  <span>{movementStyle.icon}</span>
                                  <span>{movementStyle.label}</span>
                                </span>
                              )}
                              <span className="font-bold text-[#0F2C59]">
                                الكمية: <span className="text-[#171822]">{details.quantity}</span>
                              </span>
                            </div>
                            {details.reference_number && (
                              <div className="text-slate-600">
                                <span className="font-semibold">المرجع:</span>{' '}
                                <span className="font-mono text-[#0F2C59]">
                                  {details.reference_number}
                                </span>
                              </div>
                            )}
                            {details.receiver_name && (
                              <div className="text-slate-600">
                                <span className="font-semibold">المستلم:</span>{' '}
                                {details.receiver_name}
                              </div>
                            )}
                            {details.resulting_balance !== undefined && (
                              <div className="text-slate-600 pt-1 border-t border-slate-100">
                                <span className="font-semibold">الرصيد بعد الحركة:</span>{' '}
                                <span className="font-bold text-[#4E6E28]">
                                  {details.resulting_balance}
                                </span>
                              </div>
                            )}
                            {details.movement_date && (
                              <div className="text-slate-500 text-[11px]">
                                تاريخ الحركة: {details.movement_date}
                              </div>
                            )}
                          </div>
                        );
                      } else {
                        detailsContent = (
                          <div className="space-y-1 text-xs">
                            {details.item_code && (
                              <div className="text-slate-700">
                                <span className="font-semibold">الكود:</span>{' '}
                                <span className="font-mono font-bold text-[#0F2C59]">
                                  {details.item_code}
                                </span>
                              </div>
                            )}
                            {details.opening_balance !== undefined && (
                              <div className="text-slate-700">
                                <span className="font-semibold">الرصيد الافتتاحي:</span>{' '}
                                <span className="font-bold text-[#4E6E28]">
                                  {details.opening_balance}
                                </span>
                              </div>
                            )}
                            {details.min_quantity !== undefined && (
                              <div className="text-slate-700">
                                <span className="font-semibold">الحد الأدنى:</span>{' '}
                                {details.min_quantity}
                              </div>
                            )}
                            {details.unit && (
                              <div className="text-slate-600">
                                <span className="font-semibold">الوحدة:</span> {details.unit}
                              </div>
                            )}
                          </div>
                        );
                      }

                      return (
                        <tr key={entry.id}>
                          <td>
                            <div className="flex flex-col">
                              <span className="text-[11px] font-bold text-slate-500">
                                {entityLabel}
                              </span>
                              <span className="font-bold text-[#0F2C59] text-sm">
                                {entitySubLabel}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                #{entry.entity_id}
                              </span>
                            </div>
                          </td>
                          <td>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${actionStyle.bg} ${actionStyle.text} ${actionStyle.border}`}
                            >
                              <span>{actionStyle.icon}</span>
                              <span>{actionStyle.label}</span>
                            </span>
                          </td>
                          <td className="min-w-[220px]">{detailsContent}</td>
                          <td>
                            {entry.reason && entry.reason.trim() && entry.reason !== '—' ? (
                              <span className="text-xs text-slate-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-md">
                                {entry.reason}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 italic">لا يوجد</span>
                            )}
                          </td>
                          <td>
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                              <span className="w-6 h-6 rounded-full bg-[#0F2C59] text-white flex items-center justify-center text-[10px]">
                                {(entry.changed_by || 'ن').charAt(0)}
                              </span>
                              <span className="truncate max-w-[120px]">
                                {entry.changed_by || 'النظام'}
                              </span>
                            </span>
                          </td>
                          <td>
                            <div className="text-xs">
                              <div className="font-bold text-[#0F2C59]">
                                {entry.changed_at ? entry.changed_at.split(' ')[0] : '—'}
                              </div>
                              <div className="text-slate-500 font-mono text-[11px]">
                                {entry.changed_at ? entry.changed_at.split(' ')[1] : ''}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* =========================================================
          Modal إلغاء الحركة
          ========================================================= */}
      <ConfirmModal
        isOpen={showCancelModal}
        title="إلغاء حركة مخزنية"
        message={
          cancelTarget
            ? `سيتم إنشاء حركة عكسية لإلغاء هذه الحركة (الصنف: ${cancelTarget.item_name || '—'}، الكمية: ${cancelTarget.quantity}). يرجى إدخال سبب الإلغاء.`
            : ''
        }
        onConfirm={confirmCancelMovement}
        onCancel={() => {
          setShowCancelModal(false);
          setCancelTarget(null);
          setCancelReason('');
        }}
        isDanger={true}
        extraContent={
          <div className="mt-4 text-right">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              سبب الإلغاء (إجباري) *
            </label>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              placeholder="اكتب سبب الإلغاء بالتفصيل..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:border-[#B83227] focus:ring-2 focus:ring-[#B83227]/15"
              autoFocus
            />
          </div>
        }
      />

      {/* =========================================================
          Modal حذف الصنف
          ========================================================= */}
      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="حذف صنف مخزني"
        message={
          deleteTarget
            ? `هل أنت متأكد من حذف الصنف "${deleteTarget.name}" (كود: ${deleteTarget.item_code})؟ سيتم إخفاؤه من القائمة لكن ستبقى حركاته محفوظة في السجل.`
            : ''
        }
        onConfirm={confirmDeleteItem}
        onCancel={() => {
          setShowDeleteConfirm(false);
          setDeleteTarget(null);
        }}
        isDanger={true}
      />
    </div>
  );
}