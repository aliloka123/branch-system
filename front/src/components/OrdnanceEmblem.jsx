import { useState } from 'react';

export default function OrdnanceEmblem({ className = 'w-24 h-24' }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full bg-[#1C1D28] p-1 ring-2 ring-[#E8E4C9] shadow-lg shrink-0 overflow-hidden select-none ${className}`}
      aria-label="شعار الورش الرئيسية للمعدات الصاروخية"
      title="الورش الرئيسية للمعدات الصاروخية"
    >
      {!imgFailed ? (
        <img
          src="/ordnance-emblem.jpg"
          alt="شعار الورش الرئيسية للمعدات الصاروخية"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover rounded-full"
        />
      ) : (
        <svg
          viewBox="0 0 240 240"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full rounded-full"
        >
          <circle cx="120" cy="120" r="115" fill="#1E1F2B" stroke="#F4F1D6" strokeWidth="4" />

          {/* الدوائر الثلاث العلوية */}
          <circle cx="120" cy="46" r="24" fill="#F6F3D8" />
          <text x="120" y="51" textAnchor="middle" fill="#B83227" fontSize="13" fontWeight="bold">
            الإنتاج
          </text>

          <circle cx="174" cy="70" r="23" fill="#F6F3D8" />
          <text x="174" y="75" textAnchor="middle" fill="#B83227" fontSize="13" fontWeight="bold">
            الإيمان
          </text>

          <circle cx="66" cy="70" r="23" fill="#F6F3D8" />
          <text x="66" y="75" textAnchor="middle" fill="#B83227" fontSize="13" fontWeight="bold">
            العمل
          </text>

          {/* الدائرتان التقنيتان */}
          <circle cx="74" cy="124" r="26" fill="#F6F3D8" />
          <g stroke="#4E6E28" strokeWidth="2.4" fill="none" transform="translate(74,124)">
            <ellipse rx="18" ry="7" />
            <ellipse rx="18" ry="7" transform="rotate(60)" />
            <ellipse rx="18" ry="7" transform="rotate(120)" />
            <circle r="3.5" fill="#4E6E28" />
          </g>

          <circle cx="166" cy="124" r="26" fill="#F6F3D8" />
          <g stroke="#4E6E28" strokeWidth="2.4" fill="none" transform="translate(166,124)">
            <ellipse rx="18" ry="7" />
            <ellipse rx="18" ry="7" transform="rotate(60)" />
            <ellipse rx="18" ry="7" transform="rotate(120)" />
            <circle r="3.5" fill="#4E6E28" />
          </g>

          {/* العمود الصاروخي المركزي */}
          <path
            d="M120 72 L134 98 L124 98 L124 110 L144 122 L124 126 L124 138 L148 152 L132 160 L132 176 L123 176 L123 163 L117 163 L117 176 L108 176 L108 160 L92 152 L116 138 L116 126 L96 122 L116 110 L116 98 L106 98 Z"
            fill="#F6F3D8"
          />

          {/* الشريط السفلي المقوس */}
          <path
            d="M54 148 Q120 198 186 148 L198 166 Q120 220 42 166 Z"
            fill="#F6F3D8"
          />
          <text
            x="120"
            y="188"
            textAnchor="middle"
            fill="#8C1D18"
            fontSize="12.5"
            fontWeight="bold"
          >
            الورش الرئيسية للمعدات الصاروخية
          </text>
        </svg>
      )}
    </div>
  );
}