import type { AvatarConfig } from '../types';

export function AvatarPreview({ config = {}, size = 120 }: { config?: AvatarConfig; size?: number }) {
  const skin = config.skinTone || '#E8B896';
  const hair = config.hairColor || '#1E293B';
  const hairStyle = config.hairStyle || 'spiky';
  const outfitColor = config.outfitColor || '#2997FF';
  const accessory = config.accessory || 'glasses';
  const bgMap: Record<string, string> = {
    'navy-gold': '#132248',
    'emerald-sun': '#064E3B',
    'crimson-spark': '#450A0A',
    'violet-space': '#2E1065',
  };
  const bg = bgMap[config.palette || 'navy-gold'] || '#132248';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="معاينة الأفاتار الشخصي"
    >
      <circle cx="60" cy="60" r="56" fill={bg} stroke="#F5B82E" strokeWidth="3.5" />
      {/* Shoulders / Outfit */}
      <path d="M24 106C28 84 42 78 60 78C78 78 92 84 96 106" fill={outfitColor} />
      {config.outfit === 'jersey' && (
        <>
          <line x1="60" y1="78" x2="60" y2="106" stroke="#F5B82E" strokeWidth="4" />
          <circle cx="48" cy="92" r="3" fill="#FFFFFF" />
        </>
      )}
      {config.outfit === 'labcoat' && (
        <path d="M46 78L60 100L74 78" stroke="#FFFFFF" strokeWidth="4" fill="#F8FAFC" />
      )}
      {config.outfit === 'cape' && (
        <path d="M32 84L60 92L88 84" stroke="#F5B82E" strokeWidth="4" strokeLinecap="round" />
      )}

      {/* Neck & Face */}
      <rect x="52" y="67" width="16" height="14" rx="6" fill={skin} />
      <circle cx="60" cy="52" r="23" fill={skin} />

      {/* Hair Styles (Inclusive options for boys & girls) */}
      {hairStyle === 'spiky' && (
        <path
          d="M36 48C35 30 48 22 60 24C72 22 85 30 84 48L79 38L70 33L60 36L50 32L41 38L36 48Z"
          fill={hair}
        />
      )}
      {hairStyle === 'curly' && (
        <>
          <circle cx="43" cy="34" r="10" fill={hair} />
          <circle cx="60" cy="29" r="12" fill={hair} />
          <circle cx="77" cy="34" r="10" fill={hair} />
          <circle cx="37" cy="45" r="7" fill={hair} />
          <circle cx="83" cy="45" r="7" fill={hair} />
        </>
      )}
      {hairStyle === 'long' && (
        <path
          d="M35 46C34 25 48 22 60 22C72 22 86 25 85 46V74C85 78 78 78 78 72V44C74 36 46 36 42 44V72C42 78 35 78 35 74V46Z"
          fill={hair}
        />
      )}
      {hairStyle === 'hijab' && (
        <path
          d="M33 52C33 27 46 21 60 21C74 21 87 27 87 52C87 69 82 81 74 86H46C38 81 33 69 33 52Z"
          fill={outfitColor}
          fillOpacity="0.92"
          stroke="#F5B82E"
          strokeWidth="2"
        />
      )}
      {hairStyle === 'hijab' && <circle cx="60" cy="52" r="19" fill={skin} />}

      {/* Anime Expressive Eyes & Smile */}
      <circle cx="51" cy="52" r="3.4" fill="#0B1530" />
      <circle cx="69" cy="52" r="3.4" fill="#0B1530" />
      <circle cx="52" cy="51" r="1.2" fill="#FFFFFF" />
      <circle cx="70" cy="51" r="1.2" fill="#FFFFFF" />
      <path d="M53 62C56 66 64 66 67 62" stroke="#0B1530" strokeWidth="2.4" strokeLinecap="round" />

      {/* Accessories */}
      {accessory === 'glasses' && (
        <>
          <rect x="42" y="46" width="16" height="11" rx="4" stroke="#F5B82E" strokeWidth="2.2" />
          <rect x="62" y="46" width="16" height="11" rx="4" stroke="#F5B82E" strokeWidth="2.2" />
          <line x1="58" y1="51" x2="62" y2="51" stroke="#F5B82E" strokeWidth="2.2" />
        </>
      )}
      {accessory === 'star_crown' && (
        <path d="M46 25L52 16L60 22L68 16L74 25H46Z" fill="#F5B82E" stroke="#0B1530" strokeWidth="1.5" />
      )}
      {accessory === 'headphones' && (
        <>
          <path d="M35 50C35 28 85 28 85 50" stroke="#2997FF" strokeWidth="4" />
          <rect x="31" y="46" width="7" height="14" rx="3" fill="#F5B82E" />
          <rect x="82" y="46" width="7" height="14" rx="3" fill="#F5B82E" />
        </>
      )}
      {accessory === 'visor' && (
        <rect x="41" y="46" width="38" height="11" rx="5" fill="#2997FF" fillOpacity="0.45" stroke="#5CB4FF" strokeWidth="2" />
      )}
    </svg>
  );
}
