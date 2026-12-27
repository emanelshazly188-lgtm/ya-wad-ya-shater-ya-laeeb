import {
  Volume2,
  VolumeX,
  Minimize2,
  EyeOff,
  Sparkles,
  Lightbulb,
  HelpCircle,
  Heart,
  Star,
  MessageCircle,
} from 'lucide-react';
import { useCompanion } from '../context/CompanionContext';
import { useTheme } from '../context/ThemeContext';
import { COMPANION_OPTIONS } from '../constants/catalog';
import type { CompanionState } from '../types';

export function CompanionSvg({
  type = 'robot',
  state = 'idle',
  size = 76,
  floating = false,
}: {
  type?: string;
  state?: CompanionState;
  size?: number;
  floating?: boolean;
}) {
  const item = COMPANION_OPTIONS.find((c) => c.id === type) || COMPANION_OPTIONS[0];
  const animClass =
    state === 'celebration' || state === 'correct'
      ? 'anim-celebrate'
      : state === 'incorrect'
        ? 'anim-shake'
        : 'anim-float';

  const moodBadge =
    state === 'celebration' || state === 'correct' ? (
      <span className="mood-pill mood-gold" title="احتفال">
        <Star size={13} fill="#0B1530" color="#0B1530" />
      </span>
    ) : state === 'hint' || state === 'explaining' ? (
      <span className="mood-pill mood-blue" title="تلميح وشرح">
        <Lightbulb size={13} color="#FFFFFF" />
      </span>
    ) : state === 'thinking' ? (
      <span className="mood-pill mood-navy" title="تفكير">
        <HelpCircle size={13} color="#FFD15C" />
      </span>
    ) : state === 'encouragement' || state === 'incorrect' ? (
      <span className="mood-pill mood-pink" title="تشجيع">
        <Heart size={13} fill="#FFFFFF" color="#FFFFFF" />
      </span>
    ) : null;

  // Transparent floating pixel-chibi CloudBot (exact hovering sprite + floating shadow aesthetic!)
  if (item.isTransparentFloat && floating) {
    return (
      <div className="floating-sprite-wrap" style={{ width: size, height: size + 8 }}>
        {moodBadge}
        <img
          src={item.image}
          alt={item.name_ar}
          className={`floating-sprite-img ${animClass}`}
          style={{ width: size, height: size, objectFit: 'contain' }}
        />
      </div>
    );
  }

  return (
    <div
      className={`companion-art-wrap ${animClass}`}
      style={{ width: size, height: size }}
    >
      {moodBadge}
      <img
        src={item.cardImage}
        alt={item.name_ar}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          borderRadius: '22px',
          border: '2.5px solid var(--accent-primary)',
          boxShadow: '0 10px 24px rgba(4, 10, 26, 0.45)',
          display: 'block',
        }}
      />
      {floating && <div className="floating-ground-shadow" />}
    </div>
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
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ background: 'var(--bg-surface)' }}
          onClick={() => setHidden(false)}
          title="إظهار الشخصية المرافقة"
        >
          <Sparkles size={14} color="#F5B82E" />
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
            <strong style={{ color: 'var(--accent-primary)', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={13} />
              {companionName}
            </strong>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 6px' }}
                onClick={() => speakText(message)}
                title="اقرأ الرسالة بصوت واضح"
                aria-label="قراءة صوتية"
              >
                <Volume2 size={14} />
              </button>
              <button
                type="button"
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
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 6px' }}
                onClick={() => setMinimized(true)}
                title="تصغير"
                aria-label="تصغير"
              >
                <Minimize2 size={14} />
              </button>
              <button
                type="button"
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
        className="floating-companion-trigger"
        title={minimized ? `فتح رسالة ${companionName}` : `تصغير ${companionName}`}
        aria-label={minimized ? `فتح ${companionName}` : `تصغير ${companionName}`}
      >
        <CompanionSvg type={companionType} state={focusMode ? 'idle' : state} size={74} floating />
        {minimized && (
          <span className="companion-mini-pill">
            <MessageCircle size={12} />
            {companionName}
          </span>
        )}
      </button>
    </aside>
  );
}
