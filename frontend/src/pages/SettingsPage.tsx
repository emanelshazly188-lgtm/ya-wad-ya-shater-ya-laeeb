import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, Trash2, Accessibility } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useCompanion } from '../context/CompanionContext';
import type { AuthPayload } from '../types';

export function SettingsPage() {
  const { user, applyAuthPayload, logout } = useAuth();
  const { lang, setLang, colorMode, setColorMode, reducedMotion, setReducedMotion, highContrast, setHighContrast, fontScale, setFontScale } =
    useTheme();
  const { muted, setMuted, hidden, setHidden, speechRate, setSpeechRate } = useCompanion();
  const navigate = useNavigate();

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function savePreferences() {
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const data = await apiRequest<AuthPayload>('/api/profiles/accessibility', {
        method: 'PUT',
        body: {
          preferred_language: lang,
          accessibility: {
            colorMode,
            reducedMotion,
            highContrast,
            fontScale,
            audioEnabled: !muted,
            companionVisible: !hidden,
            speechRate,
          },
        },
      });
      applyAuthPayload(data);
      setMsg('تم حفظ تفضيلاتك وإعدادات إمكانية الوصول في حسابك بنجاح!');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (!window.confirm('هل أنت متأكد من حذف حسابك وكل بياناتك بشكل نهائي؟')) return;
    try {
      await apiRequest('/api/auth/account', { method: 'DELETE' });
      logout();
      navigate('/');
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <main className="app-container" style={{ maxWidth: 760, paddingBottom: '5rem' }}>
      <section className="card card-gold" style={{ marginBottom: '1.15rem' }}>
        <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Accessibility size={24} color="#F5B82E" />
          إعدادات الحساب وإمكانية الوصول
        </h1>
        <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
          تحكم كامل في اللغة (RTL/LTR)، المظهر، حجم الخط، سرعة القراءة الصوتية، وتقليل الحركة.
        </p>
      </section>

      {msg && <div className="badge badge-green" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>{msg}</div>}
      {err && <div className="badge badge-danger" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>{err}</div>}

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="grid-2">
          <div>
            <label className="label">لغة الواجهة</label>
            <select className="select" value={lang} onChange={(e) => setLang(e.target.value as 'ar' | 'en')}>
              <option value="ar">العربية (RTL افتراضي)</option>
              <option value="en">English (LTR)</option>
            </select>
          </div>
          <div>
            <label className="label">المظهر</label>
            <select className="select" value={colorMode} onChange={(e) => setColorMode(e.target.value as 'dark' | 'light')}>
              <option value="dark">كحلي ليلي (Dark Navy)</option>
              <option value="light">نهاري مريح (Light Mode)</option>
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div>
            <label className="label">حجم الخط ({Math.round(fontScale * 100)}%)</label>
            <input
              type="range"
              min={0.9}
              max={1.25}
              step={0.05}
              value={fontScale}
              onChange={(e) => setFontScale(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="label">سرعة الصوت التعليمي ({speechRate.toFixed(1)}x)</label>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.1}
              value={speechRate}
              onChange={(e) => setSpeechRate(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={reducedMotion} onChange={(e) => setReducedMotion(e.target.checked)} />
          تقليل الحركات والانيميشن (Reduced Motion)
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={highContrast} onChange={(e) => setHighContrast(e.target.checked)} />
          تباين عالٍ لوضوح القراءة (High Contrast)
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={!muted} onChange={(e) => setMuted(!e.target.checked)} />
          تفعيل القراءة الصوتية للرفيق التعليمي
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={!hidden} onChange={(e) => setHidden(!e.target.checked)} />
          إظهار الشخصية المرافقة على الشاشة
        </label>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
          <button type="button" className="btn btn-primary" disabled={saving} onClick={savePreferences}>
            <Save size={16} /> {saving ? 'جاري الحفظ...' : 'حفظ التفضيلات'}
          </button>

          {!user?.is_demo && (
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteAccount}>
              <Trash2 size={15} /> حذف حسابي وبياناتي (الخصوصية)
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
