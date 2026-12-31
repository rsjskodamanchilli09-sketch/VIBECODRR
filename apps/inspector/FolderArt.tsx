// A decorative vector illustration. All of the geometry lives here so the app works offline.
export function FolderArt() {
  return (
    <svg
      className="vc-art"
      viewBox="0 0 490 296"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id="vc-back" x1="0" y1="0" x2=".85" y2=".9">
          <stop stopColor="#85ffaf" />
          <stop offset=".23" stopColor="#10d977" />
          <stop offset=".88" stopColor="#083e26" />
        </linearGradient>
        <linearGradient id="vc-paper" x2=".12" y2="1">
          <stop stopColor="#26443a" />
          <stop offset="1" stopColor="#0f291d" />
        </linearGradient>
        <linearGradient id="vc-front" x1=".1" y1="0" x2=".9" y2=".87">
          <stop stopColor="#78ffad" />
          <stop offset=".45" stopColor="#29e481" />
          <stop offset="1" stopColor="#00874c" />
        </linearGradient>
        <linearGradient id="vc-shine" x1="0" y1="1" x2="1" y2=".1">
          <stop stopColor="#017b41" />
          <stop offset=".66" stopColor="#adffce" />
          <stop offset="1" stopColor="#21e48a" />
        </linearGradient>
        <radialGradient id="vc-halo">
          <stop stopColor="#0edd5c" stopOpacity=".25" />
          <stop offset="1" stopColor="#0ce279" stopOpacity="0" />
        </radialGradient>
        <filter id="vc-blur" x="-50%" y="-120%" width="200%" height="340%">
          <feGaussianBlur stdDeviation="11" />
        </filter>
        <pattern id="vc-grid" width="44" height="24" patternUnits="userSpaceOnUse">
          <path d="M22 0 44 12 22 24 0 12Z" stroke="#76cc99" strokeOpacity=".15" strokeWidth=".65" />
        </pattern>
        <radialGradient id="vc-fade">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="vc-floor">
          <ellipse cx="245" cy="209" rx="240" ry="94" fill="url(#vc-fade)" />
        </mask>
      </defs>
      <ellipse cx="245" cy="144" rx="205" ry="144" fill="url(#vc-halo)" />
      <path d="M0 90H490V296H0Z" fill="url(#vc-grid)" mask="url(#vc-floor)" />
      <g stroke="#58e59f" opacity=".47" strokeWidth="1">
        <path d="M121 207 63 175 114 148M348 158 421 198 375 223M139 234l73 40 54-28" />
        <path strokeDasharray="3 6" d="m52 130 152-84 219 120M324 252l72-39M60 193l67 36" />
        <path d="M80 79v12m-6-6h12m318-20v12m-6-6h12M366 238v10m-5-5h10m-277-6v9m-5-4.5h10" />
      </g>
      <g fill="#64f49c">
        <circle cx="63" cy="175" r="3" />
        <circle cx="421" cy="198" r="3" />
        <circle cx="212" cy="274" r="2" />
        <circle cx="137" cy="43" r="2" />
        <circle cx="380" cy="140" r="2" />
        <circle cx="312" cy="29" r="2" />
      </g>
      <ellipse cx="249" cy="219" rx="112" ry="24" fill="#0aff80" opacity=".24" filter="url(#vc-blur)" />
      <g transform="translate(128 91) skewY(-10)">
        <path
          d="M5 10Q5 0 15 0H66Q72 0 78 7L93 22H184Q196 22 196 34V146L11 149Z"
          fill="#00763b"
          stroke="#0c8948"
          strokeWidth="4"
        />
        <path
          d="M0 12Q0 0 12 0H62Q70 0 76 7L91 22H182Q194 22 194 34V145L14 150Q0 150 0 138Z"
          fill="url(#vc-back)"
          stroke="#86ffdc"
          strokeWidth="1.35"
        />
        <path d="M14 17H55" stroke="#c9ffef" strokeWidth="3" />
        <g transform="translate(22 25) rotate(-6)">
          <rect width="158" height="113" rx="10" fill="#31617a" stroke="#6ea6bb" />
          <path d="M12 17H100" stroke="#81b6ce" strokeWidth="4" />
        </g>
        <g transform="translate(30 -4) rotate(4)">
          <rect
            width="160"
            height="134"
            rx="10"
            fill="url(#vc-paper)"
            stroke="#90bbd1"
            strokeWidth="1.3"
          />
          <path d="M1 23H159" stroke="#50708a" strokeWidth="1" />
          <circle cx="13" cy="12" r="3" fill="#5cf9bc" />
          <circle cx="24" cy="12" r="3" fill="#ffc98a" />
          <circle cx="35" cy="12" r="3" fill="#ff8784" />
          <g strokeWidth="4.4">
            <path d="M17 37H40M50 37H80M29 61H49" stroke="#57dab4" />
            <path d="M90 37H114M62 61H119M43 73H84" stroke="#b4a6ff" />
            <path d="M29 49H54M64 49H133" stroke="#89c7ee" />
          </g>
        </g>
        <path
          d="M7 152Q13 150 15 141L39 61Q42 50 53 50H226Q237 50 234 62L212 141Q209 153 198 153Z"
          fill="#057342"
          stroke="#02844c"
          strokeWidth="4"
        />
        <path
          d="M4 149Q12 149 15 139L37 58Q40 47 51 47H224Q235 47 232 59L210 138Q207 150 196 150H12Z"
          fill="url(#vc-front)"
          stroke="url(#vc-shine)"
          strokeWidth="2.4"
        />
        <path d="M128 49H51Q41 49 39 59L22 119Z" fill="#c9ffed" opacity=".11" />
        <g transform="translate(127 99) skewX(-15)" strokeWidth="6.3" stroke="#083b29">
          <path d="M-17-14-33 0-17 14M19-14 35 0 19 14M7-21-5 21" />
        </g>
        <path d="M167 136H194" stroke="#94ffda" strokeOpacity=".62" strokeWidth="3" />
      </g>
      <g stroke="#81f9d4" strokeWidth="1.8">
        <path d="M104 119v18m-9-9h18M365 75V59m-8 8h16M296 244v12m-6-6h12" />
      </g>
      <g stroke="#57dd9c" strokeWidth="1.1">
        <path
          d="M168 47h-24q-12 0-12 12v8m207-34h-14m24 0h7q10 0 10 10v3M127 243v7q0 9 9 9h20"
          opacity=".5"
        />
      </g>
    </svg>
  );
}
