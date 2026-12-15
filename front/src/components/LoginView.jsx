import { useState } from 'react';
import OrdnanceEmblem from './OrdnanceEmblem';

export default function LoginView({ onLoggedIn }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'تعذر تسجيل الدخول، يرجى التحقق من البيانات');
      }
      onLoggedIn(data.token, data.user);
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء الاتصال بالسيرفر');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      dir="rtl"
      className="relative min-h-screen overflow-hidden bg-[#11131C] flex items-center justify-center p-4 sm:p-6"
    >
      <style>{`
        @keyframes emblemFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
        @keyframes cardEntrance {
          0% { opacity: 0; transform: translateY(16px) scale(0.985); }
          100% { opacity: 1; transform: translateY(0px) scale(1); }
        }
        @keyframes pulseRing {
          0%, 100% { opacity: 0.3; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.06); }
        }
        @keyframes bgSlowDrift {
          0%, 100% { transform: scale(1.22) rotate(0deg); }
          50% { transform: scale(1.28) rotate(2deg); }
        }
        .emblem-float {
          animation: emblemFloat 4.5s ease-in-out infinite;
        }
        .card-entrance {
          animation: cardEntrance 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .pulse-ring {
          animation: pulseRing 3.2s ease-in-out infinite;
        }
        .bg-emblem-blur {
          animation: bgSlowDrift 18s ease-in-out infinite;
        }
      `}</style>

      {/* طبقة الشعار الضبابية (Blur) في الخلفية */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <img
          src="/ordnance-emblem.jpg"
          alt=""
          className="bg-emblem-blur w-full h-full object-cover opacity-35 blur-2xl saturate-125"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(23, 24, 34, 0.58) 0%, rgba(15, 17, 26, 0.88) 72%, rgba(10, 12, 19, 0.96) 100%)',
          }}
        />
      </div>

      {/* لمسات إضاءة ناعمة متناسقة مع الشعار */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#4E6E28]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 w-[28rem] h-[28rem] rounded-full bg-[#F6F3D8]/10 blur-3xl"
      />

      {/* البطاقة الرئيسية */}
      <div className="card-entrance relative z-10 w-full max-w-md rounded-3xl bg-white/95 backdrop-blur-xl shadow-2xl border border-[#F6F3D8]/60 overflow-hidden">
        {/* شريط علوي متناسق مع ألوان الشعار */}
        <div className="h-1.5 w-full flex">
          <span className="flex-1 bg-[#1E1F2B]" />
          <span className="flex-1 bg-[#4E6E28]" />
          <span className="flex-1 bg-[#B83227]" />
        </div>

        {/* رأس الهوية والشعار */}
        <div className="relative bg-gradient-to-b from-[#171822] via-[#1E2130] to-[#262A3D] px-6 pt-7 pb-6 text-center text-[#F6F3D8] border-b border-[#F6F3D8]/25">
          <div className="relative inline-flex items-center justify-center mb-4">
            <span
              aria-hidden="true"
              className="pulse-ring absolute inset-0 rounded-full bg-[#F6F3D8]/25 blur-md"
            />
            <div className="emblem-float relative">
              <OrdnanceEmblem className="w-28 h-28" />
            </div>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide px-3.5 py-1 rounded-full bg-[#F6F3D8] text-[#171822] border border-[#4E6E28]/50 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B83227]" />
              الورش الرئيسية للمعدات الصاروخية
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-3 tracking-tight">
            منظومة إدارة الفرع
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            فرع نظم المعلومات — بوابة الدخول الآمن للشبكة الداخلية
          </p>
        </div>

        {/* نموذج الدخول */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 border border-red-200 text-[#B83227] px-4 py-3 text-xs font-bold flex items-start gap-2.5 shadow-2xs"
            >
              <span className="mt-0.5 inline-block w-2 h-2 rounded-full bg-[#B83227] shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="login-username"
              className="block text-xs font-bold text-[#171822]"
            >
              اسم المستخدم
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoFocus
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="أدخل اسم المستخدم"
              className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:bg-white focus:outline-none focus:border-[#1E1F2B] focus:ring-4 focus:ring-[#1E1F2B]/12"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-bold text-[#171822]"
            >
              كلمة المرور
            </label>
            <div className="relative flex items-center">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="أدخل كلمة المرور"
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] pl-16 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:bg-white focus:outline-none focus:border-[#1E1F2B] focus:ring-4 focus:ring-[#1E1F2B]/12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute left-2.5 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#171822] hover:bg-slate-200/70 transition cursor-pointer"
              >
                {showPassword ? 'إخفاء' : 'إظهار'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 rounded-xl bg-gradient-to-l from-[#171822] to-[#2B2F42] hover:from-[#222536] hover:to-[#373C54] active:scale-[0.99] text-[#F6F3D8] font-extrabold py-3 text-sm shadow-md hover:shadow-lg border border-[#F6F3D8]/40 transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-[#F6F3D8]/30 border-t-[#F6F3D8] animate-spin" />
                <span>جاري التحقق والدخول...</span>
              </>
            ) : (
              <span>تسجيل الدخول إلى المنظومة</span>
            )}
          </button>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>حماية ضد المحاولات المتكررة مفعّلة</span>
            <span className="font-bold text-[#4E6E28]">تشغيل محلي مؤمّن</span>
          </div>
        </form>
      </div>
    </div>
  );
}