import { Volume2, VolumeX, Minimize2, Maximize2, EyeOff } from 'lucide-react';
import { useCompanion } from '../context/CompanionContext';
import { useTheme } from '../context/ThemeContext';
import type { CompanionState } from '../types';

export function CompanionSvg({
  type = 'robot',
  state = 'idle',
  size = 64,
}: {
  type?: string;
  state?: CompanionState;
  size?: number;
}) {
  const isHappy = state === 'celebration' || state === 'correct' || state === 'welcome';
  const isThinking = state === 'thinking' || state === 'hint' || state === 'incorrect';

  const paletteMap: Record<string, { body: string; accent: string; badge: string }> = {
    robot: { body: '#2997FF', accent: '#F5B82E', badge: '🤖' },
    anime_student: { body: '#F5B82E', accent: '#2997FF', badge: '⚡' },
    racecar: { body: '#F97316', accent: '#FACC15', badge: '🏎️' },
    moto_bot: { body: '#EF4444', accent: '#FBBF24', badge: '🏍️' },
    falcon: { body: '#D97706', accent: '#FEF08A', badge: '🦅' },
    lion: { body: '#EAB308', accent: '#92400E', badge: '🦁' },
    panda: { body: '#E2E8F0', accent: '#1E293B', badge: '🐼' },
    astronaut: { body: '#8B5CF6', accent: '#38BDF8', badge: '🚀' },
    book_bot: { body: '#06B6D4', accent: '#F5B82E', badge: '📘' },
  };
  const pal = paletteMap[type] || paletteMap.robot;

  const animClass =
    state === 'celebration' || state === 'correct'
      ? 'anim-celebrate'
      : state === 'incorrect'
        ? 'anim-shake'
        : 'anim-float';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={animClass}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Glow Halo */}
      <circle cx="40" cy="40" r="37" fill={pal.body} fillOpacity="0.18" stroke={pal.accent} strokeWidth="2.5" />
      {/* Antenna / Crown */}
      {type === 'robot' || type === 'moto_bot' || type === 'book_bot' ? (
        <>
          <line x1="40" y1="8" x2="40" y2="18" stroke={pal.accent} strokeWidth="3" strokeLinecap="round" />
          <circle cx="40" cy="8" r="4" fill={pal.accent} />
        </>
      ) : (
        <>
          <circle cx="23" cy="20" r="7" fill={pal.accent} />
          <circle cx="57" cy="20" r="7" fill={pal.accent} />
        </>
      )}

      {/* Character Head / Chassis */}
      {type === 'racecar' ? (
        <rect x="14" y="26" width="52" height="30" rx="12" fill={pal.body} stroke="#0B1530" strokeWidth="2" />
      ) : type === 'book_bot' ? (
        <rect x="18" y="18" width="44" height="44" rx="8" fill={pal.body} stroke={pal.accent} strokeWidth="2.5" />
      ) : (
        <rect x="18" y="18" width="44" height="42" rx="16" fill={pal.body} stroke="#0B1530" strokeWidth="2" />
      )}

      {/* Face Visor */}
      <rect x="24" y="27" width="32" height="22" rx="9" fill="#0B1530" />

      {/* Eyes */}
      {isHappy ? (
        <>
          <path d="M29 37C31 33 35 33 37 37" stroke="#FFD15C" strokeWidth="3" strokeLinecap="round" />
          <path d="M43 37C45 33 49 33 51 37" stroke="#FFD15C" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : isThinking ? (
        <>
          <circle cx="33" cy="36" r="3.2" fill="#5CB4FF" />
          <rect x="44" y="34" width="7" height="3.5" rx="1.5" fill="#FFD15C" />
        </>
      ) : (
        <>
          <circle cx="33" cy="36" r="3.4" fill="#5CB4FF" />
          <circle cx="47" cy="36" r="3.4" fill="#5CB4FF" />
          <circle cx="34" cy="35" r="1.2" fill="#FFFFFF" />
          <circle cx="48" cy="35" r="1.2" fill="#FFFFFF" />
        </>
      )}

      {/* Smile / Mouth */}
      {isHappy ? (
        <path d="M33 43C36 47 44 47 47 43" stroke="#22C55E" strokeWidth="2.6" strokeLinecap="round" />
      ) : state === 'incorrect' ? (
        <path d="M35 45C38 43 42 43 45 45" stroke="#F5B82E" strokeWidth="2.4" strokeLinecap="round" />
      ) : (
        <path d="M35 44H45" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
      )}

      {/* Celebration Sparkles */}
      {state === 'celebration' && (
        <>
          <circle cx="14" cy="16" r="3" fill="#F5B82E" />
          <circle cx="66" cy="18" r="3.5" fill="#22C55E" />
          <circle cx="64" cy="60" r="2.8" fill="#2997FF" />
        </>
      )}
    </svg>
  );
}

export function CompanionWidget() {
  const {
    state,
    message,
    muted,
    minimized,
    hidden,
    companionType,
    companionName,
    speakText,
    stopSpeech,
    setMuted,
    setMinimized,
    setHidden,
  } = useCompanion();
  const { focusMode } = useTheme();

  if (hidden) {
    return (
      <div className="companion-dock no-print">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setHidden(false)}
          title="إظهار الشخصية المرافقة"
        >
          إظهار {companionName}
        </button>
      </div>
    );
  }

  return (
    <aside className="companion-dock no-print" aria-label="الشخصية المرافقة التعليمية">
      {!minimized && !focusMode && (
        <div className="companion-bubble">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <strong style={{ color: 'var(--accent-primary)', fontSize: '0.86rem' }}>{companionName}</strong>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 6px' }}
                onClick={() => speakText(message)}
                title="اقرأ الرسالة بصوت واضح"
                aria-label="قراءة صوتية"
              >
                <Volume2 size={14} />
              </button>
              <button
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 6px' }}
                onClick={() => {
                  if (!muted) stopSpeech();
                  setMuted(!muted);
                }}
                title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                aria-label="تبديل الكتم"
              >
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} style={{ opacity: 0.6 }} />}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 6px' }}
                onClick={() => setMinimized(true)}
                title="تصغير"
                aria-label="تصغير"
              >
                <Minimize2 size={14} />
              </button>
              <button
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 6px' }}
                onClick={() => setHidden(true)}
                title="إخفاء للتركيز"
                aria-label="إخفاء"
              >
                <EyeOff size={14} />
              </button>
            </div>
          </div>
          <div>{message}</div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setMinimized(!minimized)}
        style={{
          background: 'var(--bg-surface)',
          border: '2px solid var(--accent-primary)',
          borderRadius: '999px',
          padding: 3,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
        }}
        title={minimized ? `فتح رسالة ${companionName}` : `تصغير ${companionName}`}
        aria-label={minimized ? `فتح ${companionName}` : `تصغير ${companionName}`}
      >
        <CompanionSvg type={companionType} state={focusMode ? 'idle' : state} size={46} />
        {minimized && <Maximize2 size={14} style={{ marginInlineEnd: 8, color: 'var(--accent-primary)' }} />}
      </button>
    </aside>
  );
}
