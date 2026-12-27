import { Crown, Headphones, Lightbulb, Sparkles, Star } from 'lucide-react';
import { AVATAR_PRESETS } from '../constants/catalog';
import type { AvatarConfig } from '../types';

function resolvePresetImage(config?: AvatarConfig): string {
  if (config?.style) {
    const found = AVATAR_PRESETS.find((p) => p.id === config.style);
    if (found) return found.image;
  }
  if (config?.hairStyle === 'hijab' || config?.hairStyle === 'long') {
    return '/assets/characters/student-girl.jpg';
  }
  return '/assets/characters/student-boy.jpg';
}

export function AvatarPreview({ config = {}, size = 120 }: { config?: AvatarConfig; size?: number }) {
  const imgSrc = resolvePresetImage(config);

  const frameColorMap: Record<string, string> = {
    'navy-gold': '#F5B82E',
    'electric-blue': '#2997FF',
    'emerald-sun': '#10B981',
    'violet-space': '#8B5CF6',
    'crimson-spark': '#F97316',
  };
  const borderColor = frameColorMap[config.palette || 'navy-gold'] || config.outfitColor || '#F5B82E';

  const badgeIcon =
    config.accessory === 'star_crown' ? (
      <Crown size={Math.max(14, Math.round(size * 0.16))} color="#0B1530" />
    ) : config.accessory === 'headphones' ? (
      <Headphones size={Math.max(14, Math.round(size * 0.16))} color="#0B1530" />
    ) : config.accessory === 'visor' ? (
      <Sparkles size={Math.max(14, Math.round(size * 0.16))} color="#0B1530" />
    ) : config.accessory === 'glasses' ? (
      <Lightbulb size={Math.max(14, Math.round(size * 0.16))} color="#0B1530" />
    ) : null;

  return (
    <div
      className="anime-avatar-frame"
      style={{
        width: size,
        height: size,
        borderColor,
        boxShadow: `0 10px 26px rgba(4, 10, 26, 0.42), 0 0 0 3px ${borderColor}33`,
      }}
      aria-label="معاينة الأفاتار الشخصي"
    >
      <img
        src={imgSrc}
        alt="الأفاتار الشخصي"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
        }}
      />
      {badgeIcon && (
        <span
          className="anime-avatar-badge"
          style={{
            background: borderColor,
            width: Math.max(24, Math.round(size * 0.28)),
            height: Math.max(24, Math.round(size * 0.28)),
          }}
        >
          {badgeIcon}
        </span>
      )}
      {!badgeIcon && config.accessory !== 'none' && (
        <span
          className="anime-avatar-badge"
          style={{
            background: '#F5B82E',
            width: Math.max(22, Math.round(size * 0.24)),
            height: Math.max(22, Math.round(size * 0.24)),
          }}
        >
          <Star size={Math.max(12, Math.round(size * 0.13))} color="#0B1530" fill="#0B1530" />
        </span>
      )}
    </div>
  );
}
