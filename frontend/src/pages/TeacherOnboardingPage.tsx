import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenCheck } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { STAGE_OPTIONS, SUBJECT_LIST } from '../constants/catalog';
import type { AuthPayload, TeacherProfile } from '../types';

export function TeacherOnboardingPage() {
  const { profile, applyAuthPayload } = useAuth();
  const navigate = useNavigate();
  const existing = profile as TeacherProfile | null;

  const [primarySubject, setPrimarySubject] = useState(existing?.primary_subject || 'الرياضيات');
  const [stages, setStages] = useState<string[]>(existing?.stages || ['preparatory']);
  const [grade, setGrade] = useState(existing?.grades?.[0] || 'الصف الأول الإعدادي');
  const [schoolName, setSchoolName] = useState(existing?.school_name || '');
  const [bio, setBio] = useState(existing?.bio || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function toggleStage(id: string) {
    if (stages.includes(id)) {
      if (stages.length > 1) setStages(stages.filter((s) => s !== id));
    } else {
      setStages([...stages, id]);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = await apiRequest<AuthPayload>('/api/profiles/teacher', {
        method: 'PUT',
        body: {
          primary_subject: primarySubject,
          stages,
          grades: [grade],
          school_name: schoolName,
          bio,
        },
      });
      applyAuthPayload(data);
      navigate('/teacher');
    } catch (err: any) {
      setError(err.message || 'تعذر حفظ ملف المدرس.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="app-container" style={{ maxWidth: 740, paddingBottom: '4rem' }}>
      <form onSubmit={handleSubmit} className="card card-gold" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BookOpenCheck size={28} color="#2997FF" />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.5rem' }}>إعداد حساب المدرس</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              حدد مادتك والمراحل الدراسية لتدخل مباشرة على لوحة إنشاء الفصول والكشكول الذكي.
            </p>
          </div>
        </div>

        {error && <div className="badge badge-danger" style={{ padding: 10, borderRadius: 10 }}>{error}</div>}

        <div className="grid-2">
          <div>
            <label className="label">المادة التي تدرسها</label>
            <select className="select" value={primarySubject} onChange={(e) => setPrimarySubject(e.target.value)}>
              {SUBJECT_LIST.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">الصف الدراسي الرئيسي</label>
            <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
              {STAGE_OPTIONS.flatMap((st) => st.grades).map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label">المراحل التي تدرّسها</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {STAGE_OPTIONS.map((st) => (
              <button
                key={st.id}
                type="button"
                className={`btn btn-sm ${stages.includes(st.id) ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => toggleStage(st.id)}
              >
                {st.label_ar}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label">اسم المدرسة أو المركز (اختياري)</label>
          <input
            className="input"
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            placeholder="مثال: مدرسة النيل الحديثة"
          />
        </div>

        <div>
          <label className="label">نبذة قصيرة للطلاب (اختياري)</label>
          <textarea
            className="textarea"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="اكتب أسلوبك في الشرح أو رسالة ترحيب لطلابك..."
          />
        </div>

        <button className="btn btn-primary btn-lg" disabled={saving} type="submit">
          {saving ? 'جاري الحفظ...' : 'الانتقال إلى لوحة تحكم المدرس ←'}
        </button>
      </form>
    </main>
  );
}
