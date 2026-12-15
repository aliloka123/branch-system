import { useEffect, useMemo, useState } from 'react';

const SHEETS_PER_REAM = 500;

export default function PaperIssueTab({
  items = [],
  locations = [],
  personnel = [],
  actorName = 'مسؤول الفرع',
  saving = false,
  onCreateMovement,
  onNotifyError,
  onNotifySuccess,
}) {
  const [vouchers, setVouchers] = useState([]);
  const [loadingVouchers, setLoadingVouchers] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // تصفية أصناف الورق تلقائياً من المخزن
  const paperItems = useMemo(() => {
    const matched = items.filter(
      (it) =>
        !it.is_deleted &&
        /ورق|رزم|a4|a3|طباع|تصوير/i.test(
          `${it.name || ''} ${it.category || ''} ${it.unit || ''}`
        )
    );
    return matched.length > 0 ? matched : items.filter((it) => !it.is_deleted);
  }, [items]);

  const [selectedItemId, setSelectedItemId] = useState('');
  const [voucherNumber, setVoucherNumber] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [targetEntity, setTargetEntity] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [approverName, setApproverName] = useState('العقيد البير سامي');
  const [unitType, setUnitType] = useState('رزمة');
  const [quantity, setQuantity] = useState('');
  const [deductFromStock, setDeductFromStock] = useState(true);
  const [notes, setNotes] = useState('');
  const [filterEntity, setFilterEntity] = useState('ALL');
  const [filterApprover, setFilterApprover] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // جلب أذون الصرف من قاعدة البيانات
  async function fetchVouchers() {
    setLoadingVouchers(true);
    try {
      const res = await fetch('/api/paper-issues');
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'تعذر تحميل سجل أذون صرف الورق');
      }
      setVouchers(json.data || []);
    } catch (err) {
      onNotifyError && onNotifyError(err.message || 'حدث خطأ أثناء تحميل أذون الصرف');
    } finally {
      setLoadingVouchers(false);
    }
  }

  useEffect(() => {
    fetchVouchers();
  }, []);

  useEffect(() => {
    if (!selectedItemId && paperItems.length > 0) {
      setSelectedItemId(String(paperItems[0].id));
    }
  }, [paperItems, selectedItemId]);

  const selectedItem = useMemo(
    () => paperItems.find((it) => String(it.id) === String(selectedItemId)) || null,
    [paperItems, selectedItemId]
  );

  const entityOptions = useMemo(() => {
    const set = new Set();
    locations.forEach((l) => l?.name && set.add(l.name));
    vouchers.forEach((v) => v?.target_entity && set.add(v.target_entity));
    return Array.from(set);
  }, [locations, vouchers]);

  const recipientOptions = useMemo(() => {
    const set = new Set();
    personnel.forEach((p) => p?.full_name && set.add(p.full_name));
    vouchers.forEach((v) => v?.recipient_name && set.add(v.recipient_name));
    return Array.from(set);
  }, [personnel, vouchers]);

  // ✅ حساب الرصيد المتاح فعلياً (بالوحدة المحددة)
  const availableStock = useMemo(() => {
    if (!selectedItem) return null;
    const balance = Number(selectedItem.current_balance || 0);
    if (unitType === 'رزمة' && selectedItem.unit === 'ورقة') {
      return balance / SHEETS_PER_REAM;
    }
    if (unitType === 'ورقة' && selectedItem.unit === 'رزمة') {
      return balance * SHEETS_PER_REAM;
    }
    return balance;
  }, [selectedItem, unitType]);

  // ✅ تسجيل إذن الصرف مع التحقق من الرصيد قبل الخصم
  async function handleSubmit(e) {
    e.preventDefault();
    const qtyNum = Number(quantity);

    if (!targetEntity.trim()) {
      onNotifyError && onNotifyError('يرجى تحديد الورشة أو المكتب المستلم.');
      return;
    }
    if (!recipientName.trim()) {
      onNotifyError && onNotifyError('يرجى إدخال اسم الشخص الذي جاء بإذن الصرف.');
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      onNotifyError && onNotifyError('يرجى إدخال كمية صحيحة أكبر من صفر.');
      return;
    }

    // ✅ التحقق من الرصيد قبل الخصم
    if (deductFromStock && selectedItem && availableStock !== null) {
      if (qtyNum > availableStock) {
        onNotifyError &&
          onNotifyError(
            `الرصيد غير كافٍ. المتاح: ${availableStock} ${unitType}، المطلوب: ${qtyNum} ${unitType}.`
          );
        return;
      }
    }

    setSubmitting(true);
    try {
      let stockDeducted = false;

      if (deductFromStock && selectedItem && typeof onCreateMovement === 'function') {
        const ok = await onCreateMovement({
          item_id: selectedItem.id,
          movement_type: 'out',
          quantity: qtyNum,
          movement_date: issueDate,
          recipient_name: `${recipientName.trim()} (${targetEntity.trim()})`,
          reference_number: voucherNumber.trim() || `إذن ورق - ${issueDate}`,
          notes: `موقّع الإذن: ${approverName} | الجهة: ${targetEntity.trim()}${
            notes.trim() ? ` | ${notes.trim()}` : ''
          }`,
        });
        if (!ok) {
          setSubmitting(false);
          return;
        }
        stockDeducted = true;
      }

      const equivalentSheets = unitType === 'رزمة' ? qtyNum * SHEETS_PER_REAM : qtyNum;
      const equivalentReams = unitType === 'ورقة' ? qtyNum / SHEETS_PER_REAM : qtyNum;

      const res = await fetch('/api/paper-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voucher_number: voucherNumber.trim() || 'بدون رقم',
          issue_date: issueDate,
          custody_item_id: selectedItem ? selectedItem.id : null,
          item_name: selectedItem ? selectedItem.name : 'ورق تصوير / طباعة',
          target_entity: targetEntity.trim(),
          recipient_name: recipientName.trim(),
          approver_name: approverName.trim() || 'العقيد البير سامي',
          unit_type: unitType,
          quantity: qtyNum,
          sheets_count: equivalentSheets,
          reams_count: equivalentReams,
          stock_deducted: stockDeducted,
          notes: notes.trim(),
          actor: actorName,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'تعذر حفظ إذن الصرف في قاعدة البيانات');
      }

      setVouchers((prev) => [data.data, ...prev]);
      setVoucherNumber('');
      setRecipientName('');
      setQuantity('');
      setNotes('');

      onNotifySuccess &&
        onNotifySuccess(
          stockDeducted
            ? 'تم حفظ إذن الصرف وخصم الكمية من المخزن بنجاح.'
            : 'تم حفظ إذن الصرف في قاعدة البيانات بنجاح.'
        );
    } catch (err) {
      onNotifyError && onNotifyError(err.message || 'حدث خطأ أثناء تسجيل إذن الصرف');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteVoucher(id) {
    if (!window.confirm('هل أنت متأكد من حذف إذن الصرف؟')) return;
    try {
      const res = await fetch(`/api/paper-issues/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'تعذر حذف إذن الصرف');
      }
      setVouchers((prev) => prev.filter((v) => v.id !== id));
      onNotifySuccess && onNotifySuccess('تم حذف إذن الصرف من قاعدة البيانات.');
    } catch (err) {
      onNotifyError && onNotifyError(err.message || 'حدث خطأ أثناء حذف الإذن');
    }
  }

  const filteredVouchers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (filterEntity !== 'ALL' && v.target_entity !== filterEntity) return false;
      if (filterApprover !== 'ALL' && v.approver_name !== filterApprover) return false;
      if (!q) return true;
      return (
        (v.voucher_number || '').toLowerCase().includes(q) ||
        (v.target_entity || '').toLowerCase().includes(q) ||
        (v.recipient_name || '').toLowerCase().includes(q) ||
        (v.approver_name || '').toLowerCase().includes(q) ||
        (v.item_name || '').toLowerCase().includes(q) ||
        (v.issue_date || '').toLowerCase().includes(q)
      );
    });
  }, [vouchers, filterEntity, filterApprover, searchQuery]);

  const totalIssuedReams = useMemo(
    () => filteredVouchers.reduce((sum, v) => sum + Number(v.reams_count || 0), 0),
    [filteredVouchers]
  );
  const totalIssuedSheets = useMemo(
    () => filteredVouchers.reduce((sum, v) => sum + Number(v.sheets_count || 0), 0),
    [filteredVouchers]
  );
  const currentStockBalance = selectedItem ? Number(selectedItem.current_balance || 0) : null;
  const isBusy = saving || submitting;

  // ✅ تحديد لون تنبيه الرصيد
  const stockAlertTone = useMemo(() => {
    if (availableStock === null) return 'neutral';
    if (availableStock <= 0) return 'critical';
    if (availableStock < 5) return 'warning';
    return 'ok';
  }, [availableStock]);

  return (
    <div className="space-y-6">
      {/* بطاقات الإحصائيات */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-semibold text-slate-500">عدد أذون الصرف المسجلة</div>
          <div className="text-2xl font-extrabold text-[#171822] mt-1">
            {filteredVouchers.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-semibold text-slate-500">إجمالي المنصرف (بالرزم)</div>
          <div className="text-2xl font-extrabold text-[#0F2C59] mt-1">
            {Number.isInteger(totalIssuedReams) ? totalIssuedReams : totalIssuedReams.toFixed(2)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border p-4">
          <div className="text-xs font-semibold text-slate-500">إجمالي المنصرف (تقدير الأوراق)</div>
          <div className="text-2xl font-extrabold text-[#4E6E28] mt-1">
            {Math.round(totalIssuedSheets).toLocaleString('ar-EG')}
          </div>
        </div>
        <div
          className={`rounded-2xl border p-4 ${
            stockAlertTone === 'critical'
              ? 'bg-red-50 border-red-200'
              : stockAlertTone === 'warning'
              ? 'bg-amber-50 border-amber-200'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">
            رصيد الصنف الحالي {selectedItem ? `(${selectedItem.unit})` : ''}
          </div>
          <div
            className={`text-2xl font-extrabold mt-1 ${
              stockAlertTone === 'critical'
                ? 'text-[#B83227]'
                : stockAlertTone === 'warning'
                ? 'text-amber-700'
                : 'text-[#171822]'
            }`}
          >
            {currentStockBalance !== null ? currentStockBalance : 'غير مرتبط بصنف'}
          </div>
          {availableStock !== null && (
            <div className="text-[11px] text-slate-500 mt-0.5">
              المتاح بوحدة {unitType}: {availableStock.toFixed(2)}
            </div>
          )}
        </div>
      </section>

      {/* نموذج تسجيل إذن صرف جديد */}
      <section className="bg-white rounded-2xl border p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3>تسجيل إذن صرف ورق جديد</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              يُحفظ مباشرة في قاعدة بيانات SQLite على السيرفر مع توثيق الموقّع والمستلم والجهة
            </p>
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#F6F3D8] text-[#171822] border border-[#4E6E28]/35">
            الرزمة القياسية = {SHEETS_PER_REAM} ورقة
          </span>
        </div>

        {/* ✅ تنبيه الرصيد المنخفض */}
        {stockAlertTone === 'critical' && (
          <div className="rounded-xl bg-red-50 border-r-4 border-r-[#B83227] border border-red-200 text-[#991B1B] px-4 py-3 text-xs font-bold">
            ⚠️ الرصيد الحالي للصنف المختار = 0. لا يمكن الخصم من المخزن حتى يتم التوريد.
          </div>
        )}
        {stockAlertTone === 'warning' && (
          <div className="rounded-xl bg-amber-50 border-r-4 border-r-amber-600 border border-amber-200 text-amber-900 px-4 py-3 text-xs font-bold">
            ⚠️ تنبيه: الرصيد المتاح منخفض ({availableStock?.toFixed(2)} {unitType}). يُنصح بالتوريد قريباً.
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">صنف الورق في المخزن</label>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="w-full px-3 py-2 text-sm"
            >
              <option value="">— تسجيل بدون ربط بصنف مخزني —</option>
              {paperItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name} (الرصيد: {it.current_balance} {it.unit})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">رقم الإذن الورقي</label>
            <input
              type="text"
              value={voucherNumber}
              onChange={(e) => setVoucherNumber(e.target.value)}
              placeholder="مثال: 105 أو WR-2026-12"
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">تاريخ الإذن *</label>
            <input
              type="date"
              required
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">الموقِّع على الإذن *</label>
            <select
              value={approverName}
              onChange={(e) => setApproverName(e.target.value)}
              className="w-full px-3 py-2 text-sm"
            >
              <option value="العقيد البير سامي">العقيد البير سامي</option>
              <option value="العميد">العميد</option>
              <option value="العميد / العقيد البير سامي">العميد / العقيد البير سامي</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">الورشة أو المكتب المستلم *</label>
            <input
              type="text"
              required
              list="paper-entities-list"
              value={targetEntity}
              onChange={(e) => setTargetEntity(e.target.value)}
              placeholder="اختر أو اكتب اسم الورشة / المكتب"
              className="w-full px-3 py-2 text-sm"
            />
            <datalist id="paper-entities-list">
              {entityOptions.map((en) => (
                <option key={en} value={en} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">القائم بالاستلام *</label>
            <input
              type="text"
              required
              list="paper-recipients-list"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="اسم الفرد أو المندوب المستلم"
              className="w-full px-3 py-2 text-sm"
            />
            <datalist id="paper-recipients-list">
              {recipientOptions.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">الوحدة</label>
            <select
              value={unitType}
              onChange={(e) => setUnitType(e.target.value)}
              className="w-full px-3 py-2 text-sm"
            >
              <option value="رزمة">رزمة (500 ورقة)</option>
              <option value="ورقة">ورقة</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              الكمية المنصرفة ({unitType}) *
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={unitType === 'رزمة' ? 'مثال: 5' : 'مثال: 250'}
              className="w-full px-3 py-2 text-sm"
            />
            {availableStock !== null && Number(quantity) > 0 && Number(quantity) > availableStock && (
              <div className="text-[11px] font-bold text-[#B83227] mt-1">
                ⚠️ الكمية أكبر من الرصيد المتاح ({availableStock.toFixed(2)} {unitType})
              </div>
            )}
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1">ملاحظات</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="أي ملاحظات إضافية على الإذن أو الاستلام"
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 pt-5">
            <input
              id="deduct-stock-checkbox"
              type="checkbox"
              checked={deductFromStock}
              disabled={!selectedItem}
              onChange={(e) => setDeductFromStock(e.target.checked)}
              className="w-4 h-4 rounded cursor-pointer"
            />
            <label
              htmlFor="deduct-stock-checkbox"
              className="text-xs font-bold text-slate-700 cursor-pointer select-none"
            >
              خصم تلقائي من رصيد المخزن
            </label>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-2.5 px-4 text-sm cursor-pointer disabled:opacity-50"
            >
              {isBusy ? 'جاري الحفظ...' : 'تسجيل إذن الصرف'}
            </button>
          </div>
        </form>
      </section>

      {/* الفلاتر وسجل الأذون */}
      <section className="bg-white rounded-2xl border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4>سجل أذون صرف الورق</h4>
          <span className="text-xs font-bold text-slate-500">
            النتائج المعروضة: {filteredVouchers.length}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print:hidden">
          <select
            value={filterEntity}
            onChange={(e) => setFilterEntity(e.target.value)}
            className="w-full px-3 py-2 text-sm"
          >
            <option value="ALL">كل الورش والمكاتب</option>
            {entityOptions.map((en) => (
              <option key={en} value={en}>
                {en}
              </option>
            ))}
          </select>

          <select
            value={filterApprover}
            onChange={(e) => setFilterApprover(e.target.value)}
            className="w-full px-3 py-2 text-sm"
          >
            <option value="ALL">كل الموقّعين</option>
            <option value="العقيد البير سامي">العقيد البير سامي</option>
            <option value="العميد">العميد</option>
            <option value="العميد / العقيد البير سامي">العميد / العقيد البير سامي</option>
          </select>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الإذن، المستلم، الجهة، أو التاريخ..."
            className="w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>رقم الإذن</th>
                <th>التاريخ</th>
                <th>الورشة / المكتب</th>
                <th>المستلم</th>
                <th>موقّع الإذن</th>
                <th>الكمية</th>
                <th>ما يعادله بالأوراق</th>
                <th>الخصم من المخزن</th>
                <th>ملاحظات</th>
                <th className="print:hidden">إجراء</th>
              </tr>
            </thead>
            <tbody>
              {loadingVouchers ? (
                <tr>
                  <td colSpan={10} className="text-center py-8 text-slate-500">
                    جاري تحميل أذون الصرف من قاعدة البيانات...
                  </td>
                </tr>
              ) : filteredVouchers.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-8 text-slate-500">
                    لا توجد أذون صرف ورق مسجلة حتى الآن.
                  </td>
                </tr>
              ) : (
                filteredVouchers.map((v) => (
                  <tr key={v.id}>
                    <td className="font-bold text-[#0F2C59]">{v.voucher_number}</td>
                    <td>{v.issue_date}</td>
                    <td className="font-semibold">{v.target_entity}</td>
                    <td>{v.recipient_name}</td>
                    <td>{v.approver_name}</td>
                    <td className="font-extrabold">
                      {v.quantity} {v.unit_type}
                    </td>
                    <td>{Math.round(Number(v.sheets_count || 0)).toLocaleString('ar-EG')} ورقة</td>
                    <td>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                          v.stock_deducted
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {v.stock_deducted ? 'مخصوم' : 'مسجل فقط'}
                      </span>
                    </td>
                    <td>{v.notes || '—'}</td>
                    <td className="print:hidden">
                      <button
                        type="button"
                        onClick={() => handleDeleteVoucher(v.id)}
                        className="text-xs font-bold text-[#B83227] px-2.5 py-1 cursor-pointer"
                      >
                        حذف
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}