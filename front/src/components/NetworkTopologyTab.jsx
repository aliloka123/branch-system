import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'branch_network_topology_v1';

const DEFAULT_SWITCHES = [
  {
    id: 'sw-core-1',
    name: 'سويتش الفرع الرئيسي (Core Switch)',
    location_name: 'الفرع الرئيسي',
    ip_address: '192.168.1.1',
    ports: '24 Port',
    uplink: 'السيرفر الرئيسي / الراوتر الداخلي',
    notes: 'التوزيع الرئيسي لكافة الورش والمكاتب',
  },
];

export default function NetworkTopologyTab({
  locations = [],
  equipment = [],
  onNotifyError,
}) {
  const [switches, setSwitches] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
    return DEFAULT_SWITCHES;
  });

  const [selectedLocation, setSelectedLocation] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [name, setName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [ports, setPorts] = useState('24 Port');
  const [uplink, setUplink] = useState('سويتش الفرع الرئيسي');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(switches));
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, [switches]);

  const locationOptions = useMemo(() => {
    const names = new Set();
    locations.forEach((l) => l?.name && names.add(l.name));
    equipment.forEach((e) => e?.location_name && names.add(e.location_name));
    switches.forEach((s) => s?.location_name && names.add(s.location_name));
    return Array.from(names);
  }, [locations, equipment, switches]);

  useEffect(() => {
    if (!locationName && locationOptions.length > 0) {
      setLocationName(locationOptions[0]);
    }
  }, [locationOptions, locationName]);

  function handleAddSwitch(e) {
    e.preventDefault();
    if (!name.trim()) {
      onNotifyError && onNotifyError('يرجى إدخال اسم السويتش أو نقطة الربط.');
      return;
    }
    const newItem = {
      id: `sw-${Date.now()}`,
      name: name.trim(),
      location_name: locationName.trim() || 'غير محدد',
      ip_address: ipAddress.trim() || '—',
      ports: ports.trim() || '—',
      uplink: uplink.trim() || '—',
      notes: notes.trim(),
    };
    setSwitches((prev) => [newItem, ...prev]);
    setName('');
    setIpAddress('');
    setNotes('');
  }

  function handleDeleteSwitch(id) {
    setSwitches((prev) => prev.filter((item) => item.id !== id));
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSwitches = useMemo(() => {
    return switches.filter((sw) => {
      const matchLoc = selectedLocation === 'ALL' || sw.location_name === selectedLocation;
      if (!matchLoc) return false;
      if (!normalizedQuery) return true;
      return (
        (sw.name || '').toLowerCase().includes(normalizedQuery) ||
        (sw.ip_address || '').toLowerCase().includes(normalizedQuery) ||
        (sw.location_name || '').toLowerCase().includes(normalizedQuery) ||
        (sw.uplink || '').toLowerCase().includes(normalizedQuery)
      );
    });
  }, [switches, selectedLocation, normalizedQuery]);

  const filteredEquipment = useMemo(() => {
    return equipment.filter((eq) => {
      const loc = eq.location_name || 'غير محدد';
      const matchLoc = selectedLocation === 'ALL' || loc === selectedLocation;
      if (!matchLoc) return false;
      if (!normalizedQuery) return true;
      return (
        (eq.name || '').toLowerCase().includes(normalizedQuery) ||
        (eq.ip_address || '').toLowerCase().includes(normalizedQuery) ||
        (eq.domain_name || '').toLowerCase().includes(normalizedQuery) ||
        (eq.custodian_name || '').toLowerCase().includes(normalizedQuery) ||
        loc.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [equipment, selectedLocation, normalizedQuery]);

  const groupedByLocation = useMemo(() => {
    const map = new Map();

    filteredSwitches.forEach((sw) => {
      const loc = sw.location_name || 'غير محدد';
      if (!map.has(loc)) map.set(loc, { location: loc, switches: [], devices: [] });
      map.get(loc).switches.push(sw);
    });

    filteredEquipment.forEach((eq) => {
      const loc = eq.location_name || 'غير محدد';
      if (!map.has(loc)) map.set(loc, { location: loc, switches: [], devices: [] });
      map.get(loc).devices.push(eq);
    });

    return Array.from(map.values());
  }, [filteredSwitches, filteredEquipment]);

  const totalSwitches = switches.length;
  const totalDevices = equipment.length;
  const devicesWithIp = equipment.filter((e) => e.ip_address && e.ip_address.trim() !== '').length;

  return (
    <div className="space-y-6">
      {/* شريط إحصائيات وفلاتر الكروكي */}
      <section className="bg-white rounded-2xl border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3>كروكي الشبكة الداخلية والورش</h3>
            <p className="text-xs text-slate-500 mt-1">
              مخطط دائم يربط السويتشات والأجهزة في كل ورشة وموقع مع عرض عناوين IP وحالة الربط
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="px-3 py-1.5 rounded-xl bg-[#171822] text-[#F6F3D8]">
              السويتشات: {totalSwitches}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-[#4E6E28]/15 text-[#364D1B] border border-[#4E6E28]/30">
              الأجهزة المرتبطة: {totalDevices}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-blue-50 text-[#0F2C59] border border-blue-200">
              أجهزة لها IP: {devicesWithIp}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 print:hidden">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              تصفية حسب الورشة / الموقع
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full px-3.5 py-2 text-sm"
            >
              <option value="ALL">جميع الورش والمواقع</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1">
              بحث سريع (اسم جهاز، IP، سويتش، دومين، مسؤول)
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="مثال: 192.168.1 أو سويتش ورشة الصواريخ..."
              className="w-full px-3.5 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* نموذج إضافة سويتش / نقطة ربط */}
      <section className="bg-white rounded-2xl border p-5 print:hidden">
        <h4 className="mb-3">إضافة سويتش أو نقطة توزيع جديدة للكروكي</h4>
        <form onSubmit={handleAddSwitch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1">اسم السويتش *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: سويتش ورشة التجميع 1"
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">الورشة / الموقع</label>
            <input
              type="text"
              list="topology-locations-list"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="اختر أو اكتب الموقع"
              className="w-full px-3 py-2 text-sm"
            />
            <datalist id="topology-locations-list">
              {locationOptions.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">عنوان IP</label>
            <input
              type="text"
              value={ipAddress}
              onChange={(e) => setIpAddress(e.target.value)}
              placeholder="192.168.1.10"
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">عدد المنافذ</label>
            <input
              type="text"
              value={ports}
              onChange={(e) => setPorts(e.target.value)}
              placeholder="24 Port"
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">متصل بـ (Uplink)</label>
            <input
              type="text"
              value={uplink}
              onChange={(e) => setUplink(e.target.value)}
              placeholder="سويتش الفرع الرئيسي"
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-bold text-slate-600 mb-1">ملاحظات الوصلة / الكابل</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: كابل Fiber من غرفة السيرفر - منفذ رقم 4"
              className="w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-2 flex items-end">
            <button type="submit" className="w-full py-2.5 px-4 text-sm cursor-pointer">
              إضافة للكروكي
            </button>
          </div>
        </form>
      </section>

      {/* المخطط المرئي للكروكي حسب الورش والمواقع */}
      {groupedByLocation.length === 0 ? (
        <section className="bg-white rounded-2xl border p-8 text-center text-sm text-slate-500">
          لا توجد عناصر مطابقة للتصفية الحالية في كروكي الشبكة.
        </section>
      ) : (
        <div className="space-y-5">
          {groupedByLocation.map((group) => (
            <section
              key={group.location}
              className="bg-white rounded-2xl border overflow-hidden"
            >
              {/* رأس الورشة / الموقع */}
              <div className="bg-gradient-to-l from-[#171822] to-[#262A3D] text-[#F6F3D8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#4E6E28]">
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full bg-[#4E6E28] ring-2 ring-[#F6F3D8]" />
                  <h4 className="!text-white text-sm sm:text-base font-extrabold">
                    {group.location}
                  </h4>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="px-2.5 py-0.5 rounded-lg bg-white/10 text-[#F6F3D8]">
                    {group.switches.length} سويتش
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#4E6E28]/35 text-[#F6F3D8]">
                    {group.devices.length} جهاز
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* عقد السويتشات في هذه الورشة */}
                {group.switches.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {group.switches.map((sw) => (
                      <div
                        key={sw.id}
                        className="rounded-xl border-2 border-[#1E1F2B]/20 bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3 relative"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#171822] text-[#F6F3D8]">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              Switch / توزيع
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteSwitch(sw.id)}
                              className="text-xs font-bold text-[#B83227] hover:underline cursor-pointer print:hidden"
                            >
                              حذف
                            </button>
                          </div>

                          <div className="font-extrabold text-sm text-[#171822] mt-2">
                            {sw.name}
                          </div>

                          <div className="mt-2 space-y-1 text-xs text-slate-600">
                            <div>
                              <span className="font-bold text-slate-700">IP:</span>{' '}
                              <span className="font-mono font-bold text-[#0F2C59]">{sw.ip_address}</span>
                            </div>
                            <div>
                              <span className="font-bold text-slate-700">المنافذ:</span> {sw.ports}
                            </div>
                            <div>
                              <span className="font-bold text-slate-700">الربط الرئيسي:</span> {sw.uplink}
                            </div>
                            {sw.notes && (
                              <div className="text-slate-500 pt-1 border-t border-slate-200/70">
                                {sw.notes}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* خط اتصال مرئي نحو الأجهزة أسفل السويتش */}
                        <div className="flex items-center gap-2 text-[11px] font-bold text-[#4E6E28] pt-1">
                          <span className="h-0.5 flex-1 bg-[#4E6E28]/40" />
                          <span>تغذية أجهزة الورشة</span>
                          <span className="h-0.5 flex-1 bg-[#4E6E28]/40" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* الأجهزة الطرفية في هذه الورشة */}
                {group.devices.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {group.devices.map((eq) => (
                      <div
                        key={eq.id}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-[#4E6E28]/50 transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {eq.category || 'جهاز'}
                          </span>
                          <span className="text-[11px] font-bold text-[#4E6E28]">
                            {eq.status || 'نشط'}
                          </span>
                        </div>

                        <div className="font-bold text-sm text-[#171822] mt-2 truncate" title={eq.name}>
                          {eq.name}
                        </div>

                        <div className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                          <div>
                            <span className="font-semibold text-slate-500">IP:</span>{' '}
                            <span className="font-mono font-bold text-[#0F2C59]">
                              {eq.ip_address || 'غير معيّن'}
                            </span>
                          </div>
                          {eq.domain_name && (
                            <div className="truncate">
                              <span className="font-semibold text-slate-500">الدومين:</span>{' '}
                              {eq.domain_name}
                            </div>
                          )}
                          {eq.custodian_name && (
                            <div className="truncate">
                              <span className="font-semibold text-slate-500">المسؤول:</span>{' '}
                              {eq.custodian_name}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3.5 border border-dashed border-slate-200">
                    لا توجد أجهزة مسجلة على هذه الورشة في قسم «العهدة والمعدات» حالياً.
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}