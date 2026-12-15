import { useEffect, useState } from 'react';
import LoginView from './components/LoginView';
import OrdnanceEmblem from './components/OrdnanceEmblem';
import SummaryStrip from './components/SummaryStrip';
import LocationsTab from './components/LocationsTab';
import EquipmentTab from './components/EquipmentTab';
import CustodyTab from './components/CustodyTab';
import NotificationsTab from './components/NotificationsTab';
import ImportWizardTab from './components/ImportWizardTab';
import AuditLogTab from './components/AuditLogTab';
import UsersTab from './components/UsersTab';
import NetworkTopologyTab from './components/NetworkTopologyTab';
import PaperIssueTab from './components/PaperIssueTab';
import { downloadCsv } from './utils/exportCsv';
import { downloadWordDoc } from './utils/exportWord';

const TOKEN_STORAGE_KEY = 'branch_system_token';

const NAV_GROUPS = [
  {
    title: 'العمليات والتشغيل',
    items: [
      { key: 'equipment', label: 'العهدة والمعدات', countKey: 'equipment' },
      { key: 'locations', label: 'المواقع والورش', countKey: 'locations' },
      { key: 'topology', label: 'كروكي الشبكة', countKey: null },
    ],
  },
  {
    title: 'المخزن والصيانة',
    items: [
      { key: 'custody', label: 'عهدة المخزن', countKey: 'custodyItems' },
      { key: 'paper_issues', label: 'أذون صرف الورق', countKey: null },
      { key: 'notifications', label: 'التنبيهات الذكية', countKey: 'unreadNotificationsCount', alertBadge: true },
    ],
  },
  {
    title: 'البيانات والإدارة',
    items: [
      { key: 'import_export', label: 'استيراد / تصدير Excel', countKey: 'importLogs' },
      { key: 'audit', label: 'سجل العمليات', countKey: 'auditLogs' },
      { key: 'users', label: 'الحساب والمستخدمون', countKey: null },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState('equipment');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [serverOk, setServerOk] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  const [locations, setLocations] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [custodyItems, setCustodyItems] = useState([]);
  const [custodyMovements, setCustodyMovements] = useState([]);
  const [custodyHistory, setCustodyHistory] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [importLogs, setImportLogs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [backups, setBackups] = useState([]);
  const [loadingBackups, setLoadingBackups] = useState(false);

  const actorName = currentUser?.display_name || currentUser?.username || 'مسؤول الفرع';
  const unreadNotificationsCount = notifications.filter((n) => !n.read_at).length;
  const activeNavObj = ALL_NAV_ITEMS.find((i) => i.key === activeTab) || ALL_NAV_ITEMS[0];

  const countsMap = {
    equipment: equipment.length,
    locations: locations.length,
    custodyItems: custodyItems.length,
    unreadNotificationsCount,
    importLogs: importLogs.length,
    auditLogs: auditLogs.length,
  };

  async function refreshAuditLogs() {
    try {
      const res = await fetch('/api/audit-logs');
      const json = await res.json();
      if (res.ok && json.ok) setAuditLogs(json.data || []);
    } catch (err) {
      console.error('Failed to refresh audit logs:', err);
    }
  }

  async function refreshImportLogs() {
    try {
      const res = await fetch('/api/import/logs');
      const json = await res.json();
      if (res.ok && json.ok) setImportLogs(json.data || []);
    } catch (err) {
      console.error('Failed to refresh import logs:', err);
    }
  }

  async function refreshCustodyData() {
    try {
      const [itemsRes, movsRes, histRes] = await Promise.all([
        fetch('/api/custody/items'),
        fetch('/api/custody/movements'),
        fetch('/api/custody/history'),
      ]);
      const [itemsJson, movsJson, histJson] = await Promise.all([
        itemsRes.json(),
        movsRes.json(),
        histRes.json(),
      ]);
      if (itemsRes.ok && itemsJson.ok) setCustodyItems(itemsJson.data || []);
      if (movsRes.ok && movsJson.ok) setCustodyMovements(movsJson.data || []);
      if (histRes.ok && histJson.ok) setCustodyHistory(histJson.data || []);
    } catch (err) {
      console.error('Failed to refresh custody data:', err);
    }
  }

  async function refreshNotifications() {
    try {
      const res = await fetch('/api/notifications');
      const json = await res.json();
      if (res.ok && json.ok) setNotifications(json.data || []);
    } catch (err) {
      console.error('Failed to refresh notifications:', err);
    }
  }

  async function loadUsersList(activeToken) {
    if (!activeToken) return;
    setLoadingUsers(true);
    try {
      const res = await fetch('/api/auth/users', { headers: { Authorization: `Bearer ${activeToken}` } });
      const json = await res.json();
      if (res.ok && json.ok) setUsers(json.data || []);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoadingUsers(false);
    }
  }

  async function loadBackupsList() {
    setLoadingBackups(true);
    try {
      const res = await fetch('/api/backups');
      const json = await res.json();
      if (res.ok && json.ok) setBackups(json.data || []);
    } catch (err) {
      console.error('Failed to load backups:', err);
    } finally {
      setLoadingBackups(false);
    }
  }

  async function loadAllData() {
    setLoading(true);
    setErrorMsg('');
    try {
      const [
        healthRes, locRes, eqRes, cItemsRes, cMovsRes, cHistRes,
        notifRes, impLogsRes, logsRes,
      ] = await Promise.all([
        fetch('/api/health'), fetch('/api/locations'), fetch('/api/equipment'),
        fetch('/api/custody/items'), fetch('/api/custody/movements'), fetch('/api/custody/history'),
        fetch('/api/notifications'), fetch('/api/import/logs'), fetch('/api/audit-logs'),
      ]);
      setServerOk(healthRes.ok);
      const locJson = await locRes.json();
      if (!locRes.ok || !locJson.ok) throw new Error(locJson.message || 'تعذر تحميل بيانات المواقع');
      const eqJson = await eqRes.json();
      if (!eqRes.ok || !eqJson.ok) throw new Error(eqJson.message || 'تعذر تحميل بيانات العهدة والمعدات');
      const cItemsJson = await cItemsRes.json();
      if (!cItemsRes.ok || !cItemsJson.ok) throw new Error(cItemsJson.message || 'تعذر تحميل أصناف المخزن');
      const cMovsJson = await cMovsRes.json();
      const cHistJson = await cHistRes.json();
      const notifJson = await notifRes.json();
      const impLogsJson = await impLogsRes.json();
      const logsJson = await logsRes.json();

      setLocations(locJson.data || []);
      setEquipment(eqJson.data || []);
      setCustodyItems(cItemsJson.data || []);
      if (cMovsRes.ok && cMovsJson.ok) setCustodyMovements(cMovsJson.data || []);
      if (cHistRes.ok && cHistJson.ok) setCustodyHistory(cHistJson.data || []);
      if (notifRes.ok && notifJson.ok) setNotifications(notifJson.data || []);
      if (impLogsRes.ok && impLogsJson.ok) setImportLogs(impLogsJson.data || []);
      if (logsRes.ok && logsJson.ok) setAuditLogs(logsJson.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء الاتصال بالسيرفر');
      setServerOk(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token) {
        if (active) { setCurrentUser(null); setAuthChecking(false); }
        return;
      }
      try {
        const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.ok && data.user) {
          setCurrentUser(data.user);
        } else {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
          setCurrentUser(null);
        }
      } catch {
        if (active) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
          setCurrentUser(null);
        }
      } finally {
        if (active) setAuthChecking(false);
      }
    }
    verifySession();
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (currentUser) {
      loadAllData();
      if (currentUser.role === 'مدير') {
        loadUsersList(token);
        loadBackupsList();
      }
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;
    refreshNotifications();
    const pollTimer = setInterval(() => { refreshNotifications(); }, 30000);
    let eventSource;
    try {
      eventSource = new EventSource('/api/notifications/stream');
      eventSource.onmessage = () => { refreshNotifications(); };
    } catch { /* يعتمد على التحديث الدوري التلقائي */ }
    return () => {
      clearInterval(pollTimer);
      if (eventSource) eventSource.close();
    };
  }, [currentUser]);

  function handleLoggedIn(newToken, user) {
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setCurrentUser(user);
    setActiveTab('equipment');
    setErrorMsg('');
    setNoticeMsg('');
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setCurrentUser(null);
    setUsers([]);
    setBackups([]);
    setErrorMsg('');
    setNoticeMsg('');
  }

  function switchTab(tab) {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    setErrorMsg('');
    setNoticeMsg('');
    if (tab === 'audit') refreshAuditLogs();
    if (tab === 'import_export') refreshImportLogs();
    if (tab === 'custody') refreshCustodyData();
    if (tab === 'notifications') refreshNotifications();
    if (tab === 'users' && currentUser?.role === 'مدير') {
      loadUsersList(token);
      loadBackupsList();
    }
  }

  function handlePrint() {
    window.print();
  }

  function buildActiveReportData() {
    if (activeTab === 'locations') {
      return { slug: 'locations', title: 'تقرير المواقع والورش', headers: ['الاسم', 'النوع', 'الوصف'], rows: locations.map((l) => [l.name, l.type, l.description || '—']), csvRows: locations.map((l) => [l.name, l.type, l.description || '']) };
    }
    if (activeTab === 'equipment') {
      return { slug: 'equipment', title: 'تقرير العهدة والمعدات', headers: ['الجهاز', 'المكان', 'IP', 'الدومين', 'الفئة', 'العدد', 'الحالة', 'الرقم التسلسلي', 'المسؤول', 'ملاحظات'], rows: equipment.map((item) => [item.name, item.location_name || 'غير محدد', item.ip_address || '—', item.domain_name || '—', item.category, item.quantity, item.status, item.serial_number || '—', item.custodian_name || '—', item.notes || '—']), csvRows: equipment.map((item) => [item.name, item.location_name || 'غير محدد', item.ip_address || '', item.domain_name || '', item.category, item.quantity, item.status, item.serial_number || '', item.custodian_name || '', item.notes || '']) };
    }
    if (activeTab === 'custody') {
      return { slug: 'custody-items', title: 'تقرير عهدة المخزن', headers: ['الكود', 'الصنف', 'الفئة', 'الوحدة', 'الرصيد الحالي', 'الحد الأدنى'], rows: custodyItems.map((it) => [it.item_code, it.name, it.category || '—', it.unit, it.current_balance, it.min_quantity]), csvRows: custodyItems.map((it) => [it.item_code, it.name, it.category || '', it.unit, it.current_balance, it.min_quantity]) };
    }
    if (activeTab === 'notifications') {
      return { slug: 'notifications', title: 'تقرير التنبيهات الذكية', headers: ['الشدة', 'العنوان', 'التفاصيل', 'القسم', 'التوقيت'], rows: notifications.map((n) => [n.severity, n.title, n.body, n.module, n.created_at || '—']), csvRows: notifications.map((n) => [n.severity, n.title, n.body, n.module, n.created_at || '']) };
    }
    if (activeTab === 'import_export') {
      return { slug: 'import-logs', title: 'تقرير سجل الاستيراد', headers: ['القسم', 'الملف', 'الإجمالي', 'مضاف', 'محدث', 'متخطى', 'فاشل', 'المنفّذ', 'التاريخ'], rows: importLogs.map((l) => [l.module, l.file_name, l.total_rows, l.inserted, l.updated, l.skipped, l.failed, l.actor || '—', l.created_at || '—']), csvRows: importLogs.map((l) => [l.module, l.file_name, l.total_rows, l.inserted, l.updated, l.skipped, l.failed, l.actor || '', l.created_at || '']) };
    }
    if (activeTab === 'audit') {
      return { slug: 'audit-logs', title: 'تقرير سجل العمليات', headers: ['القسم', 'نوع العملية', 'البيان', 'المنفّذ', 'التوقيت'], rows: auditLogs.map((entry) => [entry.module, entry.action, entry.summary, entry.actor || 'النظام', entry.created_at || '—']), csvRows: auditLogs.map((entry) => [entry.module, entry.action, entry.summary, entry.actor || 'النظام', entry.created_at || '']) };
    }
    if (activeTab === 'users') {
      return { slug: 'users', title: 'تقرير حسابات المستخدمين', headers: ['اسم المستخدم', 'الاسم الظاهر', 'الصلاحية', 'تاريخ الإنشاء'], rows: users.map((u) => [u.username, u.display_name, u.role, u.created_at || '—']), csvRows: users.map((u) => [u.username, u.display_name, u.role, u.created_at || '']) };
    }
    return { slug: 'equipment', title: 'تقرير العهدة والمعدات', headers: ['الجهاز', 'المكان', 'IP'], rows: equipment.map((item) => [item.name, item.location_name || '—', item.ip_address || '—']), csvRows: equipment.map((item) => [item.name, item.location_name || '', item.ip_address || '']) };
  }

  function handleExportCsv() {
    const today = new Date().toISOString().slice(0, 10);
    const report = buildActiveReportData();
    downloadCsv(`${report.slug}-${today}.csv`, report.headers, report.csvRows);
    setNoticeMsg(`تم تصدير التقرير (${report.title}) بصيغة CSV.`);
  }

  function handleExportWord() {
    const today = new Date().toISOString().slice(0, 10);
    const report = buildActiveReportData();
    const subtitle = `تاريخ التصدير: ${today} | إجمالي السجلات: ${report.rows.length}`;
    downloadWordDoc(`${report.slug}-${today}.doc`, report.title, subtitle, report.headers, report.rows);
    setNoticeMsg(`تم تصدير التقرير (${report.title}) بصيغة Word.`);
  }

  async function handleBackup() {
    setErrorMsg(''); setNoticeMsg(''); setBackingUp(true);
    try {
      const res = await fetch('/api/backup');
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر إنشاء النسخة الاحتياطية');
      setNoticeMsg(`تم حفظ النسخة الاحتياطية بنجاح: ${data.fileName}`);
      if (currentUser?.role === 'مدير') await loadBackupsList();
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء النسخ الاحتياطي');
    } finally {
      setBackingUp(false);
    }
  }

  async function handleSaveLocation(payload, editingId) {
    setErrorMsg(''); setNoticeMsg(''); setSaving(true);
    try {
      const url = editingId ? `/api/locations/${editingId}` : '/api/locations';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, actor: actorName }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر حفظ بيانات الموقع');
      if (editingId) {
        setLocations((prev) => prev.map((item) => (item.id === editingId ? data.data : item)));
        setNoticeMsg('تم تحديث بيانات الموقع بنجاح.');
      } else {
        setLocations((prev) => [data.data, ...prev]);
        setNoticeMsg('تم إضافة الموقع بنجاح.');
      }
      await refreshAuditLogs();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء الحفظ');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLocation(loc) {
    setErrorMsg(''); setNoticeMsg('');
    try {
      const res = await fetch(`/api/locations/${loc.id}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ actor: actorName }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر حذف الموقع');
      setLocations((prev) => prev.filter((item) => item.id !== loc.id));
      setNoticeMsg('تم حذف الموقع بنجاح.');
      await refreshAuditLogs();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء الحذف');
      return false;
    }
  }

  async function handleSaveEquipment(payload, editingId) {
    setErrorMsg(''); setNoticeMsg(''); setSaving(true);
    try {
      const url = editingId ? `/api/equipment/${editingId}` : '/api/equipment';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, actor: actorName }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر حفظ بيانات الصنف');
      if (editingId) {
        setEquipment((prev) => prev.map((item) => (item.id === editingId ? data.data : item)));
        setNoticeMsg('تم تحديث بيانات الصنف بنجاح.');
      } else {
        setEquipment((prev) => [data.data, ...prev]);
        setNoticeMsg('تم إضافة الصنف بنجاح.');
      }
      await refreshAuditLogs();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء الحفظ');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEquipment(item) {
    setErrorMsg(''); setNoticeMsg('');
    try {
      const res = await fetch(`/api/equipment/${item.id}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ actor: actorName }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر حذف الصنف');
      setEquipment((prev) => prev.filter((eq) => eq.id !== item.id));
      setNoticeMsg('تم حذف الصنف بنجاح.');
      await refreshAuditLogs();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء الحذف');
      return false;
    }
  }

  async function handleCreateCustodyItem(payload) {
    setErrorMsg(''); setNoticeMsg(''); setSaving(true);
    try {
      const res = await fetch('/api/custody/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, actor: actorName }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر إضافة الصنف');
      setNoticeMsg('تم إضافة الصنف المخزني بنجاح.');
      await refreshCustodyData(); await refreshAuditLogs(); await refreshNotifications();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء إضافة الصنف');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateCustodyItem(itemId, payload) {
    setErrorMsg(''); setNoticeMsg(''); setSaving(true);
    try {
      const res = await fetch(`/api/custody/items/${itemId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, actor: actorName }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر تحديث الصنف');
      setNoticeMsg('تم تحديث بيانات الصنف بنجاح.');
      await refreshCustodyData(); await refreshAuditLogs(); await refreshNotifications();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء تحديث الصنف');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCustodyMovement(payload) {
    setErrorMsg(''); setNoticeMsg(''); setSaving(true);
    try {
      const res = await fetch('/api/custody/movements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, actor: actorName }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر تسجيل الحركة المخزنية');
      setNoticeMsg('تم تسجيل الحركة وتحديث الرصيد بنجاح.');
      await refreshCustodyData(); await refreshAuditLogs(); await refreshNotifications();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء تسجيل الحركة');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelCustodyMovement(movementId, reason) {
    setErrorMsg(''); setNoticeMsg(''); setSaving(true);
    try {
      const res = await fetch(`/api/custody/movements/${movementId}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason, actor: actorName }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر إلغاء الحركة');
      setNoticeMsg(data.message || 'تم إلغاء الحركة بنجاح.');
      await refreshCustodyData(); await refreshAuditLogs(); await refreshNotifications();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء إلغاء الحركة');
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleEvaluateNotifications() {
    setErrorMsg(''); setNoticeMsg('');
    try {
      const res = await fetch('/api/notifications/evaluate', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر فحص التنبيهات');
      await refreshNotifications();
      setNoticeMsg(data.message || 'تم تحديث التنبيهات.');
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء فحص التنبيهات');
    }
  }

  async function handleMarkNotificationRead(id) {
    await fetch(`/api/notifications/${id}/read`, { method: 'POST' });
    await refreshNotifications();
  }

  async function handleMarkAllNotificationsRead() {
    await fetch('/api/notifications/read-all', { method: 'POST' });
    await refreshNotifications();
  }

  async function handleAckNotification(id) {
    await fetch(`/api/notifications/${id}/ack`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ actor: actorName }) });
    await refreshNotifications();
  }

  async function handleSnoozeNotification(id, days) {
    await fetch(`/api/notifications/${id}/snooze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ days }) });
    await refreshNotifications();
  }

  async function handleChangePassword(currentPassword, newPassword) {
    setErrorMsg(''); setNoticeMsg('');
    try {
      const res = await fetch('/api/auth/password', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ currentPassword, newPassword }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر تغيير كلمة المرور');
      setNoticeMsg('تم تغيير كلمة المرور بنجاح.');
      await refreshAuditLogs();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء تحديث كلمة المرور');
      return false;
    }
  }

  async function handleCreateUser(payload) {
    setErrorMsg(''); setNoticeMsg('');
    try {
      const res = await fetch('/api/auth/users', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر إنشاء المستخدم');
      setUsers((prev) => [...prev, data.data]);
      setNoticeMsg('تم إنشاء حساب المستخدم بنجاح.');
      await refreshAuditLogs();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء إنشاء الحساب');
      return false;
    }
  }

  async function handleDeleteUser(targetUser) {
    setErrorMsg(''); setNoticeMsg('');
    try {
      const res = await fetch(`/api/auth/users/${targetUser.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || 'تعذر حذف المستخدم');
      setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      setNoticeMsg('تم حذف حساب المستخدم بنجاح.');
      await refreshAuditLogs();
      return true;
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء حذف المستخدم');
      return false;
    }
  }

  if (authChecking) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F3F6FB] text-[#0F2C59] flex items-center justify-center text-sm font-semibold gap-2.5">
        <span className="w-4 h-4 rounded-full border-2 border-[#1864B8]/25 border-t-[#0F2C59] animate-spin" />
        <span>جاري التحقق من الجلسة...</span>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView onLoggedIn={handleLoggedIn} />;
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#081A36] via-[#0F2C59] to-[#133A73] text-white select-none">
      <div className="px-5 py-6 border-b border-white/10 flex flex-col items-center text-center">
        <OrdnanceEmblem className="w-24 h-24 mb-3.5" />
        <span className="text-[11px] font-bold tracking-wide px-3 py-0.5 rounded-full bg-[#B83227] text-[#F9E596] border border-[#D4AF37]/60 shadow-2xs">
          إدارة الأسلحة والذخيرة
        </span>
        <h1 className="text-base font-extrabold text-white mt-2.5 leading-snug">منظومة إدارة الفرع</h1>
        <p className="text-[11px] text-blue-200/80 mt-0.5">فرع نظم المعلومات — الشبكة الداخلية</p>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 text-[11px] font-bold text-[#E5C45B]/90 tracking-wide mb-1.5">{group.title}</div>
            {group.items.map((item) => {
              const isActive = activeTab === item.key;
              const countVal = item.countKey ? countsMap[item.countKey] : null;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => switchTab(item.key)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 cursor-pointer ${
                    isActive ? 'bg-[#D4AF37] text-[#081A36] shadow-sm' : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  {countVal !== null && (
                    <span className={`text-xs px-2 py-0.5 rounded-lg font-bold min-w-[26px] text-center ${
                      isActive ? 'bg-[#081A36]/15 text-[#081A36]' : item.alertBadge && countVal > 0 ? 'bg-[#B83227] text-white' : 'bg-white/10 text-blue-100'
                    }`}>
                      {countVal}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="p-3.5 border-t border-white/10 bg-[#06152B]/80">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{actorName}</div>
            <div className="text-[11px] text-[#E5C45B] truncate">{currentUser.role}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#B83227]/90 hover:bg-[#B83227] text-white border border-red-300/30 transition cursor-pointer shrink-0"
          >
            خروج
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="min-h-screen text-slate-800 flex print:block print:bg-white">
      <aside className="hidden lg:block w-72 shrink-0 border-l border-slate-200/80 shadow-sm print:hidden">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-2xs transition-opacity" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b-2 border-[#D4AF37]/80 shadow-2xs print:static print:border-slate-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button type="button" onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 rounded-xl border border-slate-200 bg-[#F3F6FB] text-[#0F2C59] hover:bg-blue-50 cursor-pointer" aria-label="فتح القائمة">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <div className="lg:hidden"><OrdnanceEmblem className="w-12 h-12" /></div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0F2C59] truncate">{activeNavObj.label}</h2>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    serverOk === true ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : serverOk === false ? 'bg-red-50 text-[#B83227] border-red-200' : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${serverOk === true ? 'bg-emerald-600' : serverOk === false ? 'bg-[#B83227]' : 'bg-slate-400'}`} />
                    {serverOk === true ? 'متصل' : serverOk === false ? 'غير متصل' : 'جاري التحقق'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-600 mt-1 flex items-center gap-1.5">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#D4AF37]" />
                  <span>إدارة الأسلحة والذخيرة — فرع نظم المعلومات</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold print:hidden">
              <button type="button" onClick={handleExportWord} className="px-3.5 py-2 rounded-xl border border-[#1864B8]/30 bg-white text-[#0F2C59] hover:bg-[#1864B8] hover:text-white transition cursor-pointer">تصدير Word</button>
              <button type="button" onClick={handleExportCsv} className="px-3.5 py-2 rounded-xl border border-[#1864B8]/30 bg-white text-[#0F2C59] hover:bg-[#1864B8] hover:text-white transition cursor-pointer">تصدير CSV</button>
              <button type="button" onClick={handleBackup} disabled={backingUp} className="px-3.5 py-2 rounded-xl bg-[#0F2C59] text-[#F9E596] border border-[#D4AF37]/60 hover:bg-[#1864B8] disabled:opacity-50 shadow-2xs transition cursor-pointer">{backingUp ? 'جاري النسخ...' : 'نسخ احتياطي'}</button>
              <button type="button" onClick={handlePrint} className="px-3.5 py-2 rounded-xl border border-[#B83227]/35 bg-red-50/70 text-[#B83227] hover:bg-[#B83227] hover:text-white transition cursor-pointer">طباعة</button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
          {errorMsg && (
            <div className="branch-enter rounded-2xl bg-red-50 border-r-4 border-r-[#B83227] border border-red-200 text-[#991B1B] px-4 py-3.5 text-sm font-bold shadow-2xs flex items-center justify-between gap-3 print:hidden">
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg('')} className="text-xs px-2.5 py-1 rounded-lg bg-red-100/80 hover:bg-red-200/80 cursor-pointer shrink-0">إغلاق</button>
            </div>
          )}
          {noticeMsg && (
            <div className="branch-enter rounded-2xl bg-emerald-50 border-r-4 border-r-emerald-700 border border-emerald-200 text-emerald-900 px-4 py-3.5 text-sm font-bold shadow-2xs flex items-center justify-between gap-3 print:hidden">
              <span>{noticeMsg}</span>
              <button type="button" onClick={() => setNoticeMsg('')} className="text-xs px-2.5 py-1 rounded-lg bg-emerald-100/80 hover:bg-emerald-200/80 cursor-pointer shrink-0">إغلاق</button>
            </div>
          )}

          <SummaryStrip
  equipment={equipment}
  custodyItems={custodyItems}
  locations={locations}
  onSelectTab={switchTab}
/>

          <div key={activeTab} className="branch-enter space-y-6">
            {activeTab === 'equipment' && <EquipmentTab equipment={equipment} loading={loading} saving={saving} onSave={handleSaveEquipment} onDelete={handleDeleteEquipment} onNotifyError={setErrorMsg} />}
            {activeTab === 'locations' && <LocationsTab locations={locations} equipment={equipment} loading={loading} saving={saving} onSave={handleSaveLocation} onDelete={handleDeleteLocation} onNotifyError={setErrorMsg} />}
            {activeTab === 'topology' && (
              <NetworkTopologyTab
                locations={locations}
                equipment={equipment}
                actorName={actorName}
                onNotifyError={setErrorMsg}
                onNotifySuccess={setNoticeMsg}
              />
            )}
            {activeTab === 'custody' && <CustodyTab items={custodyItems} movements={custodyMovements} history={custodyHistory} loading={loading} saving={saving} onCreateItem={handleCreateCustodyItem} onUpdateItem={handleUpdateCustodyItem} onCreateMovement={handleCreateCustodyMovement} onCancelMovement={handleCancelCustodyMovement} onNotifyError={setErrorMsg} />}
            {activeTab === 'paper_issues' && (
              <PaperIssueTab
                items={custodyItems}
                locations={locations}
                actorName={actorName}
                saving={saving}
                onCreateMovement={handleCreateCustodyMovement}
                onNotifyError={setErrorMsg}
                onNotifySuccess={setNoticeMsg}
              />
            )}
            {activeTab === 'notifications' && <NotificationsTab notifications={notifications} loading={loading} onEvaluateNow={handleEvaluateNotifications} onMarkRead={handleMarkNotificationRead} onMarkAllRead={handleMarkAllNotificationsRead} onAcknowledge={handleAckNotification} onSnooze={handleSnoozeNotification} />}
            {activeTab === 'import_export' && <ImportWizardTab actorName={actorName} importLogs={importLogs} onAfterImport={loadAllData} onNotifyError={setErrorMsg} onNotifySuccess={setNoticeMsg} />}
            {activeTab === 'audit' && <AuditLogTab logs={auditLogs} loading={loading} onRefresh={refreshAuditLogs} />}
            {activeTab === 'users' && <UsersTab currentUser={currentUser} users={users} loadingUsers={loadingUsers} backups={backups} loadingBackups={loadingBackups} onRefreshBackups={loadBackupsList} onCreateUser={handleCreateUser} onDeleteUser={handleDeleteUser} onChangePassword={handleChangePassword} onNotifyError={setErrorMsg} />}
          </div>
        </main>
      </div>
    </div>
  );
}