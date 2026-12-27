import React, { useEffect, useState, useCallback } from 'react';
import { Users, Link2, ShieldCheck, Award } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { LEARNING_WORLDS } from '../constants/catalog';
import { AppIcon } from '../components/IconBadge';
import type { WorldId } from '../types';

export function ParentDashboardPage() {
  const { user } = useAuth();
  const [children, setChildren] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [linkCode, setLinkCode] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadChildren = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ children: any[] }>('/api/profiles/parent/children');
      setChildren(data.children || []);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChildren();
  }, [loadChildren]);

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await apiRequest<{ message: string }>('/api/profiles/parent/link-child', {
        method: 'POST',
        body: { parent_link_code: linkCode.trim() },
      });
      setMsg(res.message);
      setLinkCode('');
      await loadChildren();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function updateControls(studentId: string, controls: any) {
    setErr('');
    setMsg('');
    try {
      const res = await apiRequest<{ message: string }>(`/api/profiles/parent/children/${studentId}/controls`, {
        method: 'PUT',
        body: controls,
      });
      setMsg(res.message);
      await loadChildren();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <main className="app-container" style={{ paddingBottom: '4.5rem' }}>
      <section className="card card-gold" style={{ marginBottom: '1.15rem' }}>
        <span className="badge badge-green">لوحة تحكم ولي الأمر — المتابعة الإيجابية والحماية</span>
        <h1 style={{ margin: '0.35rem 0 0.2rem' }}>أهلًا بك يا {user?.full_name}</h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          تقارير هذه اللوحة تقيس تطور ابنك أو بنتك مقارنة بمستواه الشخصي لدعم الثقة وحب التعلّم دون مقارنات جارحة.
        </p>
      </section>

      {msg && <div className="badge badge-green" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>{msg}</div>}
      {err && <div className="badge badge-danger" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>{err}</div>}

      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <form onSubmit={handleLink} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 240px' }}>
            <label className="label">ربط حساب طفل جديد عبر كود الربط</label>
            <input
              className="input"
              dir="ltr"
              placeholder="مثال: LINK-ADAM-01"
              value={linkCode}
              onChange={(e) => setLinkCode(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" type="submit">
            <Link2 size={16} /> ربط الحساب
          </button>
        </form>
      </section>

      {loading ? (
        <div className="card">جاري تحميل تقارير الأبناء...</div>
      ) : children.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
          <Users size={36} color="#22C55E" />
          <h3>لا يوجد أبناء مرتبطون بحسابك بعد</h3>
          <p style={{ color: 'var(--text-secondary)' }}>
            انسخ كود الربط الظاهر في الصفحة الرئيسية لحساب الطالب وأدخله بالأعلى.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          {children.map((child) => {
            const world = LEARNING_WORLDS[(child.learning_world as WorldId) || 'heroes'];
            return (
              <section key={child.student_id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                  <div>
                    <h2 style={{ margin: 0 }}>{child.full_name}</h2>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                      <span className="badge badge-gold">
                        <AppIcon name={world.icon} size={14} />
                        {world.name_ar}
                      </span>
                      <span className="badge">{child.grade}</span>
                      <span className="badge badge-green">المستوى {child.level} · {child.xp} XP</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div className="card" style={{ padding: '0.6rem 0.9rem', background: 'var(--bg-elevated)' }}>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>دروس تم فتحها</div>
                      <strong style={{ fontSize: '1.2rem' }}>{child.lessons_opened}</strong>
                    </div>
                    <div className="card" style={{ padding: '0.6rem 0.9rem', background: 'var(--bg-elevated)' }}>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>اختبارات مكتملة</div>
                      <strong style={{ fontSize: '1.2rem', color: '#4ade80' }}>{child.lessons_completed}</strong>
                    </div>
                  </div>
                </div>

                <div className="grid-2">
                  {/* Academic Progress & Focus Areas */}
                  <div style={{ background: 'var(--bg-elevated)', borderRadius: 12, padding: '1rem' }}>
                    <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 6, fontSize: '1rem' }}>
                      <Award size={17} color="#F5B82E" /> أحدث نتائج الاختبارات والتطور
                    </h3>
                    {child.recent_submissions.length === 0 ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>لم يكمل الطالب اختبارًا بعد.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {child.recent_submissions.map((s: any) => (
                          <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.88rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
                            <div>
                              <strong>{s.lesson_title}</strong>
                              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{s.subject}</div>
                            </div>
                            <span className={`badge ${s.percentage >= 80 ? 'badge-green' : 'badge-gold'}`}>
                              {s.score}/{s.max_score} ({s.percentage}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ marginTop: 12 }}>
                      <strong style={{ fontSize: '0.86rem' }}>مهارات يُقترح تدريب إضافي عليها:</strong>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                        {child.focus_areas.length === 0 ? (
                          <span className="badge badge-green">أداء متوازن جدًا حتى الآن!</span>
                        ) : (
                          child.focus_areas.map((a: string) => (
                            <span key={a} className="badge badge-warn">{a}</span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Parental Privacy & Safety Controls */}
                  <div style={{ background: 'var(--bg-elevated)', borderRadius: 12, padding: '1rem' }}>
                    <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 6, fontSize: '1rem' }}>
                      <ShieldCheck size={17} color="#22C55E" /> إعدادات الصوت والخصوصية ومدة الاستخدام
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.9rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={child.controls.audio_allowed}
                          onChange={(e) =>
                            updateControls(child.student_id, { ...child.controls, audio_allowed: e.target.checked })
                          }
                        />
                        السماح بالقراءة الصوتية للشخصية المرافقة
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={child.controls.animations_allowed}
                          onChange={(e) =>
                            updateControls(child.student_id, { ...child.controls, animations_allowed: e.target.checked })
                          }
                        />
                        السماح بحركة الشخصيات التفاعلية
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={child.controls.photo_avatar_consent}
                          onChange={(e) =>
                            updateControls(child.student_id, { ...child.controls, photo_avatar_consent: e.target.checked })
                          }
                        />
                        موافقة ولي الأمر على ميزة تحويل الصورة لأفاتار (مستقبليًا — غير مفروض)
                      </label>
                      <div>
                        <label className="label">الحد اليومي المقترح للمذاكرة ({child.controls.daily_limit_minutes} دقيقة)</label>
                        <input
                          type="range"
                          min={20}
                          max={180}
                          step={10}
                          value={child.controls.daily_limit_minutes}
                          onChange={(e) =>
                            updateControls(child.student_id, {
                              ...child.controls,
                              daily_limit_minutes: Number(e.target.value),
                            })
                          }
                          style={{ width: '100%' }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
