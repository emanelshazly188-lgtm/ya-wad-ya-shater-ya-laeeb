export function BrandLogo({ size = 44 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="شعار يا واد يا شاطر يا لعيب"
    >
      <rect width="64" height="64" rx="16" fill="#132248" stroke="#F5B82E" strokeWidth="2.5" />
      {/* Open Book Motif */}
      <path
        d="M12 42C12 39 17 37 32 41C47 37 52 39 52 42V50C52 48 46 46 32 50C18 46 12 48 12 50V42Z"
        fill="#2997FF"
        fillOpacity="0.28"
        stroke="#2997FF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <line x1="32" y1="41" x2="32" y2="50" stroke="#F5B82E" strokeWidth="2" />
      {/* Anime Spark / Star Rising from Book */}
      <path
        d="M32 10L36.2 21.8L48 26L36.2 30.2L32 42L27.8 30.2L16 26L27.8 21.8L32 10Z"
        fill="#F5B82E"
      />
      <circle cx="48" cy="15" r="3" fill="#2997FF" />
      <circle cx="16" cy="17" r="2.2" fill="#FFD15C" />
    </svg>
  );
}
