import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Link2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AuthPayload } from '../types';

export function ParentOnboardingPage() {
  const { applyAuthPayload, refreshMe } = useAuth();
  const navigate = useNavigate();
  const [linkCode, setLinkCode] = useState('');
  const [freq, setFreq] = useState('weekly');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = await apiRequest<AuthPayload>('/api/profiles/parent', {
        method: 'PUT',
        body: { notification_frequency: freq },
      });
      applyAuthPayload(data);

      if (linkCode.trim()) {
        await apiRequest('/api/profiles/parent/link-child', {
          method: 'POST',
          body: { parent_link_code: linkCode.trim() },
        });
        await refreshMe();
      }
      navigate('/parent');
    } catch (err: any) {
      setError(err.message || 'تعذر حفظ الإعدادات أو ربط الحساب.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app-container" style={{ maxWidth: 680, paddingBottom: '4rem' }}>
      <form onSubmit={handleSubmit} className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Users size={28} color="#22C55E" />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.5rem' }}>إعداد حساب ولي الأمر</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              اربط حسابك بحساب ابنك أو بنتك باستخدام كود الربط الظاهر في صفحة الطالب.
            </p>
          </div>
        </div>

        {error && <div className="badge badge-danger" style={{ padding: 10, borderRadius: 10 }}>{error}</div>}

        <div>
          <label className="label">كود ربط الطالب (اختياري الآن — يمكنك إضافته لاحقًا)</label>
          <input
            className="input"
            dir="ltr"
            placeholder="مثال: LINK-ADAM-01"
            value={linkCode}
            onChange={(e) => setLinkCode(e.target.value)}
          />
        </div>

        <div>
          <label className="label">تكرار ملخص التقدم التعليمي</label>
          <select className="select" value={freq} onChange={(e) => setFreq(e.target.value)}>
            <option value="weekly">تقرير أسبوعي مبسّط</option>
            <option value="biweekly">كل أسبوعين</option>
            <option value="monthly">تقرير شهري</option>
          </select>
        </div>

        <button className="btn btn-primary btn-lg" disabled={saving} type="submit">
          <Link2 size={18} />
          {saving ? 'جاري الحفظ...' : 'الدخول إلى لوحة ولي الأمر'}
        </button>
      </form>
    </main>
  );
}
