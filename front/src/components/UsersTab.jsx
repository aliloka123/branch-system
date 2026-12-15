import { useState } from 'react';

const EMPTY_USER_FORM = {
  username: '',
  display_name: '',
  role: 'مشرف',
  password: '',
};

export default function UsersTab({
  currentUser,
  users,
  loadingUsers,
  backups,
  loadingBackups,
  onRefreshBackups,
  onCreateUser,
  onDeleteUser,
  onChangePassword,
  onNotifyError,
}) {
  const [newUser, setNewUser] = useState(EMPTY_USER_FORM);
  const [creating, setCreating] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  const isManager = currentUser?.role === 'مدير';

  async function handleAddUserSubmit(e) {
    e.preventDefault();
    onNotifyError('');

    if (!newUser.username.trim() || !newUser.display_name.trim() || !newUser.password.trim()) {
      onNotifyError('يرجى إدخال اسم المستخدم والاسم الظاهر وكلمة المرور.');
      return;
    }

    setCreating(true);
    const ok = await onCreateUser({
      username: newUser.username.trim(),
      display_name: newUser.display_name.trim(),
      role: newUser.role,
      password: newUser.password,
    });
    setCreating(false);

    if (ok) {
      setNewUser(EMPTY_USER_FORM);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    onNotifyError('');

    if (!currentPassword || !newPassword) {
      onNotifyError('يرجى إدخال كلمة المرور الحالية والجديدة.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotifyError('تأكيد كلمة المرور الجديدة غير متطابق.');
      return;
    }

    setChangingPw(true);
    const ok = await onChangePassword(currentPassword, newPassword);
    setChangingPw(false);

    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-5 print:hidden">
        <h2 className="text-base font-bold text-slate-800 mb-4">تغيير كلمة المرور للحساب الحالي</h2>
        <form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">كلمة المرور الحالية</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">كلمة المرور الجديدة</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">تأكيد كلمة المرور الجديدة</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={changingPw}
              className="rounded-lg bg-slate-800 text-white px-5 py-2 text-sm font-medium hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
            >
              {changingPw ? 'جاري التحديث...' : 'حفظ كلمة المرور'}
            </button>
          </div>
        </form>
      </section>

      {isManager && (
        <>
          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 print:hidden">
            <h2 className="text-base font-bold text-slate-800">إضافة حساب مستخدم جديد</h2>
            <form onSubmit={handleAddUserSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">اسم المستخدم *</label>
                <input
                  type="text"
                  value={newUser.username}
                  onChange={(e) => setNewUser((p) => ({ ...p, username: e.target.value }))}
                  placeholder="مثال: user2"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">الاسم الظاهر *</label>
                <input
                  type="text"
                  value={newUser.display_name}
                  onChange={(e) => setNewUser((p) => ({ ...p, display_name: e.target.value }))}
                  placeholder="الاسم الكامل أو اللقب"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">الصلاحية</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-600"
                >
                  <option value="مشرف">مشرف</option>
                  <option value="مدير">مدير</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">كلمة المرور *</label>
                <input
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                  placeholder="6 أحرف على الأقل"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-slate-600"
                />
              </div>

              <div className="md:col-span-4 flex justify-end">
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-800 text-white px-5 py-2 text-sm font-medium hover:bg-slate-900 disabled:opacity-50 cursor-pointer"
                >
                  {creating ? 'جاري الإنشاء...' : 'إضافة المستخدم'}
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-800">قائمة المستخدمين ({users.length})</h2>
            {loadingUsers ? (
              <div className="py-6 text-center text-sm text-slate-500">جاري تحميل المستخدمين...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="py-2.5 px-3 font-semibold">اسم المستخدم</th>
                      <th className="py-2.5 px-3 font-semibold">الاسم الظاهر</th>
                      <th className="py-2.5 px-3 font-semibold">الصلاحية</th>
                      <th className="py-2.5 px-3 font-semibold">تاريخ الإنشاء</th>
                      <th className="py-2.5 px-3 font-semibold print:hidden">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-medium text-slate-900">{u.username}</td>
                        <td className="py-2.5 px-3 text-slate-700">{u.display_name}</td>
                        <td className="py-2.5 px-3 text-slate-700">{u.role}</td>
                        <td className="py-2.5 px-3 text-xs text-slate-500">{u.created_at || '—'}</td>
                        <td className="py-2.5 px-3 print:hidden">
                          {u.id !== currentUser.id ? (
                            <button
                              type="button"
                              onClick={() => onDeleteUser(u)}
                              className="text-xs text-rose-700 hover:underline cursor-pointer"
                            >
                              حذف
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">الحساب الحالي</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-800">
                النسخ الاحتياطية المحفوظة ({backups.length})
              </h2>
              <button
                type="button"
                onClick={onRefreshBackups}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer print:hidden"
              >
                تحديث القائمة
              </button>
            </div>

            {loadingBackups ? (
              <div className="py-6 text-center text-sm text-slate-500">جاري قراءة النسخ الاحتياطية...</div>
            ) : backups.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">لا توجد نسخ احتياطية محفوظة بعد.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="py-2.5 px-3 font-semibold">اسم الملف</th>
                      <th className="py-2.5 px-3 font-semibold">الحجم (بايت)</th>
                      <th className="py-2.5 px-3 font-semibold">تاريخ الإنشاء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {backups.map((b) => (
                      <tr key={b.fileName} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-800">{b.fileName}</td>
                        <td className="py-2.5 px-3 text-slate-600">{b.sizeBytes}</td>
                        <td className="py-2.5 px-3 text-xs text-slate-500">{b.createdAt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}