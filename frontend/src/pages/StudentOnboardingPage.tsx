import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import {
  AVATAR_PRESETS,
  COMPANION_OPTIONS,
  INTEREST_LIST,
  LEARNING_WORLDS,
  STAGE_OPTIONS,
  SUBJECT_LIST,
  THEME_OPTIONS,
} from '../constants/catalog';
import { AppIcon } from '../components/IconBadge';
import type { AuthPayload, StageId, StudentProfile } from '../types';

export function StudentOnboardingPage() {
  const { profile, applyAuthPayload } = useAuth();
  const { triggerReaction } = useCompanion();
  const navigate = useNavigate();

  const existing = profile as StudentProfile | null;
  const [stage, setStage] = useState<StageId>(existing?.stage || 'preparatory');
  const stageMeta = STAGE_OPTIONS.find((s) => s.id === stage) || STAGE_OPTIONS[2];

  const [grade, setGrade] = useState(existing?.grade || stageMeta.grades[0]);
  const [curriculum, setCurriculum] = useState(existing?.curriculum || 'المنهج المصري');
  const [subjects, setSubjects] = useState<string[]>(existing?.subjects || ['الرياضيات', 'العلوم', 'اللغة العربية']);
  const [interests, setInterests] = useState<string[]>(existing?.interests || ['كرة القدم', 'الأنمي']);
  const [themeId, setThemeId] = useState(existing?.theme_id || 'anime');
  const [avatarStyle, setAvatarStyle] = useState(existing?.avatar_config?.style || 'boy_anime');
  const [companionType, setCompanionType] = useState(existing?.companion_type || 'robot');
  const [companionName, setCompanionName] = useState(existing?.companion_name || 'زيكو');
  const [preferredLanguage, setPreferredLanguage] = useState<'ar' | 'en'>('ar');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function handleStageChange(nextStage: StageId) {
    setStage(nextStage);
    const meta = STAGE_OPTIONS.find((s) => s.id === nextStage);
    if (meta) setGrade(meta.grades[0]);
  }

  function toggleList(list: string[], setList: (v: string[]) => void, item: string) {
    if (list.includes(item)) {
      if (list.length > 1) setList(list.filter((x) => x !== item));
    } else {
      setList([...list, item]);
    }
  }

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const world = stageMeta.world;
      const data = await apiRequest<AuthPayload>('/api/profiles/student', {
        method: 'PUT',
        body: {
          stage,
          grade,
          curriculum,
          subjects,
          interests,
          learning_world: world,
          theme_id: themeId,
          companion_type: companionType,
          companion_name: companionName.trim() || 'زيكو',
          avatar_config: {
            ...(existing?.avatar_config || {}),
            style: avatarStyle,
            palette: 'navy-gold',
          },
          preferred_language: preferredLanguage,
          accessibility: { audioEnabled, reducedMotion },
        },
      });
      applyAuthPayload(data);
      triggerReaction(
        'celebration',
        `أهلًا بيك في ${LEARNING_WORLDS[world].name_ar}! أنا ${companionName || 'زيكو'} وهكون معاك خطوة بخطوة!`,
        true
      );
      navigate('/student');
    } catch (err: any) {
      setError(err.message || 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  }

  const activeWorld = LEARNING_WORLDS[stageMeta.world];

  return (
    <main className="app-container" style={{ maxWidth: 980 }}>
      <form onSubmit={handleFinish} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <section className="card card-gold">
          <span className="badge badge-gold">
            <Sparkles size={14} />
            تجهيز عالمك التعليمي الخاص
          </span>
          <h1 style={{ margin: '0.5rem 0 0.3rem' }}>صمّم رحلتك في «يا واد يا شاطر يا لعيب»</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            اختار مرحلتك الدراسية، أفاتارك الأنمي، ثيم العالم اللي بتحبه، والشخصية اللي هترافقك. تقدر تغيّر كل ده في أي وقت!
          </p>
        </section>

        {error && <div className="badge badge-danger" style={{ padding: '0.7rem', borderRadius: 10 }}>{error}</div>}

        {/* Step 1: Stage & World */}
        <section className="card">
          <h2 style={{ marginTop: 0 }}>1. مرحلتك الدراسية وعالمك التعليمي</h2>
          <div className="grid-4" style={{ marginBottom: 14 }}>
            {STAGE_OPTIONS.map((opt) => {
              const w = LEARNING_WORLDS[opt.world];
              const active = stage === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleStageChange(opt.id)}
                  className="card"
                  style={{
                    cursor: 'pointer',
                    textAlign: 'start',
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    background: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div style={{ color: 'var(--accent-primary)', marginBottom: 6 }}>
                    <AppIcon name={w.icon} size={26} />
                  </div>
                  <div style={{ fontWeight: 800 }}>{opt.label_ar}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--accent-primary)', fontWeight: 700 }}>{w.name_ar}</div>
                </button>
              );
            })}
          </div>

          <div className="grid-3">
            <div>
              <label className="label">الصف الدراسي</label>
              <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
                {stageMeta.grades.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">المنهج</label>
              <select className="select" value={curriculum} onChange={(e) => setCurriculum(e.target.value)}>
                <option value="المنهج المصري">المنهج المصري (عربي)</option>
                <option value="المنهج المصري - لغات">المنهج المصري (لغات)</option>
                <option value="منهج دولي">منهج دولي / IG / American</option>
              </select>
            </div>
            <div>
              <label className="label">اللغة المفضلة</label>
              <select
                className="select"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as 'ar' | 'en')}
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>
          </div>

          <div className="badge badge-gold" style={{ marginTop: 12 }}>
            <AppIcon name={activeWorld.icon} size={15} />
            عالمك المفعّل تلقائيًا: {activeWorld.name_ar} — {activeWorld.subtitle_ar}
          </div>
          {stage === 'kindergarten' && (
            <p style={{ color: '#4ade80', fontSize: '0.86rem', marginBottom: 0 }}>
              ملاحظة للأهل: لعالم البراعم (رياض الأطفال) يُنصح بربط حساب ولي الأمر لمتابعة الطفل وضبط الصوت والوقت.
            </p>
          )}
        </section>

        {/* Step 2: Avatar Portrait Selection */}
        <section className="card">
          <h2 style={{ marginTop: 0 }}>2. اختار شخصية الأفاتار الخاصة بك</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10 }}>
            {AVATAR_PRESETS.slice(0, 6).map((preset) => {
              const active = avatarStyle === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setAvatarStyle(preset.id)}
                  className="card"
                  style={{
                    cursor: 'pointer',
                    padding: '0.65rem',
                    textAlign: 'center',
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    background: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <img
                    src={preset.image}
                    alt={preset.label_ar}
                    style={{ width: 76, height: 76, borderRadius: 18, objectFit: 'cover', display: 'block', margin: '0 auto 6px' }}
                  />
                  <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{preset.label_ar}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 3: Subjects & Interests */}
        <section className="card">
          <h2 style={{ marginTop: 0 }}>3. موادك الدراسية واهتماماتك</h2>
          <label className="label">المواد التي تدرسها:</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {SUBJECT_LIST.map((sub) => (
              <button
                key={sub}
                type="button"
                className={`btn btn-sm ${subjects.includes(sub) ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => toggleList(subjects, setSubjects, sub)}
              >
                {sub}
              </button>
            ))}
          </div>

          <label className="label">الحاجات اللي بتحبها (بتغيّر الأمثلة والتحفيز فقط دون تقليل جودة المنهج):</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {INTEREST_LIST.map((item) => (
              <button
                key={item}
                type="button"
                className={`btn btn-sm ${interests.includes(item) ? 'btn-secondary' : 'btn-ghost'}`}
                onClick={() => toggleList(interests, setInterests, item)}
              >
                {item}
              </button>
            ))}
          </div>
        </section>

        {/* Step 4: Free-choice Learning Theme */}
        <section className="card">
          <h2 style={{ marginTop: 0 }}>4. اختار ثيم عالمك المفضل (اختيار حر تمامًا لكل الطلاب)</h2>
          <div className="grid-3">
            {THEME_OPTIONS.map((t) => {
              const active = themeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  className="card"
                  style={{
                    cursor: 'pointer',
                    textAlign: 'start',
                    padding: '0.9rem',
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    background: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
                    <AppIcon name={t.icon} size={20} color="var(--accent-primary)" />
                    <span>{t.name_ar}</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 6 }}>{t.motif_ar}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 5: Companion Character & Audio/Motion */}
        <section className="card">
          <h2 style={{ marginTop: 0 }}>5. اختار شخصيتك المرافقة وتفضيلات الصوت والحركة</h2>
          <div className="grid-3" style={{ marginBottom: 14 }}>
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
                  className="card"
                  style={{
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '0.75rem',
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    background: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <img
                    src={c.cardImage}
                    alt={c.name_ar}
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: 16,
                      objectFit: 'cover',
                      border: `2px solid ${active ? '#F5B82E' : 'var(--border-subtle)'}`,
                    }}
                  />
                  <div style={{ textAlign: 'start' }}>
                    <div style={{ fontWeight: 800 }}>{c.name_ar}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>الاسم الافتراضي: {c.defaultName}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid-3" style={{ alignItems: 'end' }}>
            <div>
              <label className="label">سمّي شخصيتك المرافقة</label>
              <input
                className="input"
                value={companionName}
                onChange={(e) => setCompanionName(e.target.value)}
                placeholder="مثال: زيكو أو تيربو"
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '0.6rem' }}>
              <input type="checkbox" checked={audioEnabled} onChange={(e) => setAudioEnabled(e.target.checked)} />
              تفعيل القراءة الصوتية للأسئلة والتشجيع
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '0.6rem' }}>
              <input type="checkbox" checked={reducedMotion} onChange={(e) => setReducedMotion(e.target.checked)} />
              تقليل الحركة للتركيز الهادئ
            </label>
          </div>
        </section>

        <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
          <button className="btn btn-primary btn-lg" disabled={saving} type="submit">
            <CheckCircle2 size={20} />
            {saving ? 'جاري حفظ عالمك...' : 'احفظ وادخل عالمي التعليمي الآن'}
          </button>
        </div>
      </form>
    </main>
  );
}
