import { useMemo } from 'react';

const SEVERITY_BADGE_MAP = {
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  critical: 'bg-rose-50 text-rose-700 border-rose-200',
};

const SEVERITY_LABEL_MAP = {
  info: 'معلومة',
  warning: 'تنبيه',
  critical: 'حرج',
};

export default function NotificationsTab({
  notifications,
  loading,
  onEvaluateNow,
  onMarkRead,
  onMarkAllRead,
  onAcknowledge,
  onSnooze,
}) {
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read_at).length,
    [notifications]
  );

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              التنبيهات الذكية وتوقعات المخزون ({notifications.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              غير المقروءة: <span className="font-semibold text-rose-700">{unreadCount}</span> — يتم التحديث فورياً عبر الشبكة الداخلية (SSE)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={onEvaluateNow}
              className="rounded-lg bg-slate-800 text-white px-3.5 py-1.5 text-xs font-medium hover:bg-slate-900 cursor-pointer"
            >
              فحص المخزون والمهام الآن
            </button>
            <button
              type="button"
              onClick={onMarkAllRead}
              className="rounded-lg border border-slate-300 bg-white text-slate-700 px-3.5 py-1.5 text-xs font-medium hover:bg-slate-50 cursor-pointer"
            >
              تحديد الكل كمقروء
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">جاري تحميل الإشعارات...</div>
        ) : notifications.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            لا توجد تنبيهات نشطة حالياً.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`py-3.5 px-3 rounded-lg flex flex-wrap items-start justify-between gap-3 ${
                  !n.read_at ? 'bg-amber-50/30' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        SEVERITY_BADGE_MAP[n.severity] || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {SEVERITY_LABEL_MAP[n.severity] || n.severity}
                    </span>
                    <span className="font-bold text-sm text-slate-900">{n.title}</span>
                    {!n.read_at && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-medium">
                        جديد
                      </span>
                    )}
                    {n.acknowledged_at && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">
                        مؤكد ({n.acknowledged_by || 'تم'})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">{n.body}</p>
                  <div className="text-[11px] text-slate-400">
                    القسم: {n.module} | التوقيت: {n.created_at}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                  {!n.read_at && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(n.id)}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      مقروء
                    </button>
                  )}
                  {!n.acknowledged_at && (
                    <button
                      type="button"
                      onClick={() => onAcknowledge(n.id)}
                      className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      إقرار استلام
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSnooze(n.id, 1)}
                    className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    تأجيل 1 يوم
                  </button>
                  <button
                    type="button"
                    onClick={() => onSnooze(n.id, 3)}
                    className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    3 أيام
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}