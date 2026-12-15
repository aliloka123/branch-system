export default function SummaryStrip({
  equipment = [],
  custodyItems = [],
  locations = [],
  onSelectTab,
}) {
  // حساب الإحصائيات الفعلية
  const totalEquipment = equipment.length;
  const devicesWithIp = equipment.filter(
    (e) => e.ip_address && e.ip_address.trim() !== ''
  ).length;
  const lowStockItems = custodyItems.filter(
    (it) => !it.is_deleted && Number(it.current_balance) <= Number(it.min_quantity)
  ).length;
  const outOfStockItems = custodyItems.filter(
    (it) => !it.is_deleted && Number(it.current_balance) <= 0
  ).length;
  const totalLocations = locations.length;

  // تعريف البطاقات الاحترافية
  const cards = [
    {
      key: 'equipment',
      label: 'العهدة والمعدات',
      value: totalEquipment,
      subtitle: `${devicesWithIp} جهاز له IP`,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" />
        </svg>
      ),
      bar: 'from-[#0F2C59] to-[#1864B8]',
      iconBg: 'bg-[#0F2C59]/10 text-[#0F2C59]',
      valueColor: 'text-[#0F2C59]',
      badge: { text: 'عرض', bg: 'bg-blue-50 text-[#1864B8]' },
    },
    {
      key: 'custody',
      label: 'مخزن منخفض الرصيد',
      value: lowStockItems,
      subtitle: `${outOfStockItems} صنف منتهٍ`,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
        </svg>
      ),
      bar: lowStockItems > 0 ? 'from-[#991B1B] to-[#B83227]' : 'from-[#1B5E20] to-[#2E7D32]',
      iconBg: lowStockItems > 0 ? 'bg-red-50 text-[#B83227]' : 'bg-emerald-50 text-[#2E7D32]',
      valueColor: lowStockItems > 0 ? 'text-[#B83227]' : 'text-[#2E7D32]',
      badge: lowStockItems > 0
        ? { text: 'تنبيه', bg: 'bg-red-50 text-[#B83227]' }
        : { text: 'آمن', bg: 'bg-emerald-50 text-[#2E7D32]' },
    },
    {
      key: 'paper_issues',
      label: 'أذون صرف الورق',
      value: '—',
      subtitle: 'سجل الأذون الموقّعة',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      ),
      bar: 'from-[#C8A23A] to-[#E5C45B]',
      iconBg: 'bg-amber-50 text-[#C8A23A]',
      valueColor: 'text-slate-900',
      badge: { text: 'فتح', bg: 'bg-amber-50 text-amber-800' },
    },
    {
      key: 'topology',
      label: 'كروكي الشبكة',
      value: totalLocations,
      subtitle: `${devicesWithIp} جهاز موزع`,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
        </svg>
      ),
      bar: 'from-[#1B5E20] to-[#2E7D32]',
      iconBg: 'bg-emerald-50 text-[#2E7D32]',
      valueColor: 'text-[#2E7D32]',
      badge: { text: 'عرض', bg: 'bg-emerald-50 text-[#2E7D32]' },
    },
  ];

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 print:hidden">
      {cards.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onSelectTab && onSelectTab(c.key)}
          className="group relative bg-white rounded-2xl border border-slate-200/85 overflow-hidden text-right shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-[#1864B8]/40 active:translate-y-0 transition-all duration-300 cursor-pointer"
        >
          {/* الشريط العلوي الملون */}
          <div className={`h-1.5 w-full bg-gradient-to-l ${c.bar}`} />

          <div className="p-5">
            {/* الرأس: الأيقونة + الشارة */}
            <div className="flex items-start justify-between mb-3">
              <div className={`w-11 h-11 rounded-xl ${c.iconBg} flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                {c.icon}
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${c.badge.bg} opacity-80 group-hover:opacity-100 transition-opacity`}>
                {c.badge.text}
              </span>
            </div>

            {/* القيمة */}
            <div className={`text-3xl font-extrabold tracking-tight ${c.valueColor} mb-1`}>
              {c.value}
            </div>

            {/* العنوان */}
            <div className="text-sm font-bold text-slate-700 group-hover:text-[#0F2C59] transition-colors">
              {c.label}
            </div>

            {/* الوصف الفرعي */}
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              {c.subtitle}
            </div>
          </div>

          {/* تأثير التوهج عند التمرير */}
          <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-[#1864B8]/0 group-hover:to-[#1864B8]/5 transition-all duration-300 pointer-events-none" />
        </button>
      ))}
    </section>
  );
}