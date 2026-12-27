import { useState } from 'react';
import { Save, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import { AVATAR_PRESETS, COMPANION_OPTIONS } from '../constants/catalog';
import { AvatarPreview } from '../components/AvatarPreview';
import { CompanionSvg } from '../components/CompanionWidget';
import type { AuthPayload, AvatarConfig, StudentProfile } from '../types';

const FRAME_PALETTES = [
  { id: 'navy-gold', label: 'ذهبي ملكي', color: '#F5B82E' },
  { id: 'electric-blue', label: 'أزرق مضيء', color: '#2997FF' },
  { id: 'emerald-sun', label: 'زمردي', color: '#10B981' },
  { id: 'violet-space', label: 'بنفسجي فضائي', color: '#8B5CF6' },
  { id: 'crimson-spark', label: 'برتقالي حماسي', color: '#F97316' },
];

export function AvatarStudioPage() {
  const { profile, applyAuthPayload } = useAuth();
  const { triggerReaction } = useCompanion();
  const sp = profile as StudentProfile | null;

  const [avatar, setAvatar] = useState<AvatarConfig>({
    style: sp?.avatar_config?.style || 'boy_anime',
    palette: sp?.avatar_config?.palette || 'navy-gold',
    accessory: sp?.avatar_config?.accessory || 'star_crown',
    outfitColor: sp?.avatar_config?.outfitColor || '#F5B82E',
  });
  const [companionType, setCompanionType] = useState(sp?.companion_type || 'robot');
  const [companionName, setCompanionName] = useState(sp?.companion_name || 'زيكو');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  async function handleSave() {
    setSaving(true);
    setMsg('');
    try {
      const data = await apiRequest<AuthPayload>('/api/profiles/student', {
        method: 'PUT',
        body: {
          avatar_config: avatar,
          companion_type: companionType,
          companion_name: companionName.trim() || 'زيكو',
        },
      });
      applyAuthPayload(data);
      setMsg('تم حفظ شخصيتك الأنمي والرفيق المتحرك بنجاح!');
      triggerReaction('celebration', `يا سلام على الشخصية الجديدة! أنا ${companionName} ومستعد نكمل المغامرة سوا!`, true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app-container" style={{ maxWidth: 1040 }}>
      <section className="card card-gold" style={{ marginBottom: '1.15rem' }}>
        <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={24} color="#F5B82E" />
          استوديو شخصيات الأنمي والرفيق المتحرك
        </h1>
        <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
          اختار أفاتارك الأنمي أو الكرتوني المفضل وخصّص إطارك وشارتك وشخصيتك المرافقة الطائرة بخصوصية وأمان تام.
        </p>
      </section>

      {msg && <div className="badge badge-green" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>{msg}</div>}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* High-Art Anime Avatar Gallery & Frame Customizer */}
        <section className="card">
          <h3 style={{ marginTop: 0 }}>1. أفاتارك الشخصي (شخصيات أنمي وتشيبي أصلية)</h3>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <AvatarPreview config={avatar} size={156} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="label">اختر الشخصية</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 8 }}>
                {AVATAR_PRESETS.map((preset) => {
                  const active = avatar.style === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAvatar({ ...avatar, style: preset.id })}
                      style={{
                        background: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                        border: `2px solid ${active ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                        borderRadius: 14,
                        padding: 6,
                        cursor: 'pointer',
                        color: 'var(--text-primary)',
                        textAlign: 'center',
                      }}
                    >
                      <img
                        src={preset.image}
                        alt={preset.label_ar}
                        style={{ width: '100%', aspectRatio: '1', borderRadius: 10, objectFit: 'cover', display: 'block' }}
                      />
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, marginTop: 4 }}>{preset.label_ar}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="label">لون الإطار والهالة</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {FRAME_PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    className={`btn btn-sm ${avatar.palette === pal.id ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setAvatar({ ...avatar, palette: pal.id, outfitColor: pal.color })}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: pal.color,
                        display: 'inline-block',
                      }}
                    />
                    {pal.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">شارة الزاوية المميزة</label>
              <div className="grid-4">
                {[
                  { id: 'star_crown', label: 'تاج البطل' },
                  { id: 'glasses', label: 'مصباح الذكاء' },
                  { id: 'headphones', label: 'سماعة التركيز' },
                  { id: 'visor', label: 'بريق الأنمي' },
                  { id: 'none', label: 'بدون شارة' },
                ].map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    className={`btn btn-sm ${avatar.accessory === acc.id ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setAvatar({ ...avatar, accessory: acc.id })}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Floating Animated Companion Customizer */}
        <section className="card">
          <h3 style={{ marginTop: 0 }}>2. الشخصية المرافقة المتحركة (AI Companion)</h3>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14, padding: '0.75rem 0' }}>
            <CompanionSvg type={companionType} state="celebration" size={126} floating />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label className="label">اسم رفيقك</label>
            <input className="input" value={companionName} onChange={(e) => setCompanionName(e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginBottom: 16 }}>
            {COMPANION_OPTIONS.map((c) => {
              const active = companionType === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCompanionType(c.id);
                    setCompanionName(c.defaultName);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: 8,
                    borderRadius: 14,
                    cursor: 'pointer',
                    background: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                    border: `2px solid ${active ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                    color: 'var(--text-primary)',
                    textAlign: 'start',
                  }}
                >
                  <img
                    src={c.cardImage}
                    alt={c.name_ar}
                    style={{ width: 44, height: 44, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                  />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.82rem' }}>{c.name_ar}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{c.defaultName}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <button type="button" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={saving} onClick={handleSave}>
            <Save size={18} /> {saving ? 'جاري الحفظ...' : 'حفظ الأفاتار والشخصية المرافقة'}
          </button>
        </section>
      </div>
    </main>
  );
}
