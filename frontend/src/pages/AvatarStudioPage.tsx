import { useState } from 'react';
import { Save, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import { COMPANION_OPTIONS } from '../constants/catalog';
import { AvatarPreview } from '../components/AvatarPreview';
import { CompanionSvg } from '../components/CompanionWidget';
import type { AuthPayload, AvatarConfig, StudentProfile } from '../types';

export function AvatarStudioPage() {
  const { profile, applyAuthPayload } = useAuth();
  const { triggerReaction } = useCompanion();
  const sp = profile as StudentProfile | null;

  const [avatar, setAvatar] = useState<AvatarConfig>(
    sp?.avatar_config || {
      skinTone: '#E8B896',
      hairStyle: 'spiky',
      hairColor: '#1E293B',
      outfit: 'hoodie',
      outfitColor: '#2997FF',
      accessory: 'glasses',
      palette: 'navy-gold',
    }
  );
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
      setMsg('تم حفظ شكل الأفاتار وشخصيتك المرافقة بنجاح!');
      triggerReaction('celebration', `الله على اللوك الجديد! أنا ${companionName} ومستعد نكمل المغامرة!`, true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app-container" style={{ maxWidth: 980, paddingBottom: '5rem' }}>
      <section className="card card-gold" style={{ marginBottom: '1.15rem' }}>
        <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={24} color="#F5B82E" />
          استوديو تصميم الأفاتار والشخصية المرافقة
        </h1>
        <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
          صمّم شخصيتك الكرتونية بكل حرية وخصوصية دون الحاجة لرفع صور شخصية.
        </p>
      </section>

      {msg && <div className="badge badge-green" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>{msg}</div>}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Avatar Builder */}
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <AvatarPreview config={avatar} size={156} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="label">الشعر / الحجاب</label>
              <div className="grid-4">
                {[
                  { id: 'spiky', label: 'عصري' },
                  { id: 'curly', label: 'كيرلي' },
                  { id: 'long', label: 'طويل' },
                  { id: 'hijab', label: 'حجاب' },
                ].map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    className={`btn btn-sm ${avatar.hairStyle === h.id ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setAvatar({ ...avatar, hairStyle: h.id })}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">لون البشرة</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {['#F7D7C4', '#E8B896', '#C68B59', '#8D5524', '#5C3824'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatar({ ...avatar, skinTone: c })}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      background: c,
                      border: avatar.skinTone === c ? '3px solid #F5B82E' : '2px solid #fff',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="label">الزي</label>
              <div className="grid-4">
                {[
                  { id: 'hoodie', label: 'هودي' },
                  { id: 'jersey', label: 'تيشيرت رياضي' },
                  { id: 'labcoat', label: 'بالطو عالم' },
                  { id: 'cape', label: 'وشاح بطل' },
                ].map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`btn btn-sm ${avatar.outfit === o.id ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setAvatar({ ...avatar, outfit: o.id })}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">لون الزي</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {['#2997FF', '#22C55E', '#EF4444', '#8B5CF6', '#EC4899', '#F59E0B'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatar({ ...avatar, outfitColor: c })}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: c,
                      border: avatar.outfitColor === c ? '3px solid #F5B82E' : '2px solid #fff',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="label">الإكسسوارات</label>
              <div className="grid-4">
                {[
                  { id: 'none', label: 'بدون' },
                  { id: 'glasses', label: 'نظارة' },
                  { id: 'headphones', label: 'سماعة' },
                  { id: 'star_crown', label: 'تاج النجم' },
                  { id: 'visor', label: 'نظارة فضاء' },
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

        {/* Companion Selector */}
        <section className="card">
          <h3 style={{ marginTop: 0 }}>الشخصية المرافقة (AI Companion)</h3>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <CompanionSvg type={companionType} state="celebration" size={110} />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label className="label">اسم رفيقك</label>
            <input className="input" value={companionName} onChange={(e) => setCompanionName(e.target.value)} />
          </div>

          <div className="grid-3" style={{ gap: 8, marginBottom: 16 }}>
            {COMPANION_OPTIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`btn btn-sm ${companionType === c.id ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => {
                  setCompanionType(c.id);
                  setCompanionName(c.defaultName);
                }}
              >
                {c.name_ar}
              </button>
            ))}
          </div>

          <button type="button" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={saving} onClick={handleSave}>
            <Save size={18} /> {saving ? 'جاري الحفظ...' : 'حفظ الأفاتار والشخصية المرافقة'}
          </button>
        </section>
      </div>
    </main>
  );
}
