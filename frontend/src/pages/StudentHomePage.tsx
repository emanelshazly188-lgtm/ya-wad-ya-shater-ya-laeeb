import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Award,
  PlusCircle,
  Sparkles,
  CheckCircle2,
  ArrowLeft,
  Copy,
  Check,
  Compass,
  Medal,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import { useTheme } from '../context/ThemeContext';
import { LEARNING_WORLDS, SUBJECT_WORLDS, THEME_OPTIONS } from '../constants/catalog';
import { AvatarPreview } from '../components/AvatarPreview';
import { AppIcon } from '../components/IconBadge';
import type { AuthPayload, StudentProfile } from '../types';

interface ClassroomLessonItem {
  id: string;
  title: string;
  unit_name: string;
  subject: string;
  ai_mode: string;
  summary_short: string;
  published_at: string;
  notebook_opened?: number;
  quiz_completed?: number;
  best_score_pct?: number;
  mastery_level?: string;
}

interface StudentClassroom {
  id: string;
  name: string;
  subject: string;
  subject_world: string;
  grade: string;
  description: string;
  teacher_name: string;
  join_code: string;
  lessons: ClassroomLessonItem[];
}

export function StudentHomePage() {
  const { user, profile, achievements, applyAuthPayload, refreshMe } = useAuth();
  const { triggerReaction } = useCompanion();
  const { focusMode } = useTheme();
  const sp = profile as StudentProfile | null;

  const [classrooms, setClassrooms] = useState<StudentClassroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [joinMsg, setJoinMsg] = useState('');
  const [joinErr, setJoinErr] = useState('');
  const [joining, setJoining] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ classrooms: StudentClassroom[] }>('/api/classrooms');
      setClassrooms(data.classrooms || []);
    } catch {
      // handled in UI
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClassrooms();
  }, [loadClassrooms]);

  async function handleJoinClassroom(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    setJoinErr('');
    setJoinMsg('');
    try {
      const res = await apiRequest<{ message: string; achievement_earned?: any }>('/api/classrooms/join', {
        method: 'POST',
        body: { join_code: joinCode.trim() },
      });
      setJoinMsg(res.message);
      setJoinCode('');
      triggerReaction(
        'celebration',
        res.achievement_earned
          ? `${res.message} وكمان فتحت شارة «${res.achievement_earned.title_ar}»!`
          : `${res.message} يلا نفتح أول درس سوا!`,
        true
      );
      await Promise.all([loadClassrooms(), refreshMe()]);
    } catch (err: any) {
      setJoinErr(err.message || 'تعذر الانضمام للفصل.');
      triggerReaction('encouragement', 'تأكد من كود الفصل من مدرسك وجرّب تاني!');
    } finally {
      setJoining(false);
    }
  }

  async function handleQuickThemeSwitch(themeId: string) {
    try {
      const data = await apiRequest<AuthPayload>('/api/profiles/student', {
        method: 'PUT',
        body: { theme_id: themeId },
      });
      applyAuthPayload(data);
      const t = THEME_OPTIONS.find((x) => x.id === themeId);
      if (t) {
        triggerReaction('welcome', `بدّلنا واجهة عالمك لثيم «${t.name_ar}» — المنهج بنفس الدقة والأسلوب على ذوقك!`);
      }
    } catch {
      // ignore
    }
  }

  const world = LEARNING_WORLDS[sp?.learning_world || 'heroes'];
  const currentTheme = THEME_OPTIONS.find((t) => t.id === sp?.theme_id) || THEME_OPTIONS[0];
  const xpIntoLevel = (sp?.xp || 0) % 100;

  return (
    <main className="app-container">
      {/* Personalized World Hero Banner */}
      <section
        className="card card-gold"
        style={{
          marginBottom: '1.25rem',
          background:
            'radial-gradient(circle at top left, rgba(41,151,255,0.2), transparent 55%), linear-gradient(140deg, var(--bg-card), var(--bg-elevated))',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <Link to="/student/avatar" title="تخصيص الأفاتار والرفيق">
              <AvatarPreview config={sp?.avatar_config} size={90} />
            </Link>
            <div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                <span className="badge badge-gold">
                  <AppIcon name={world.icon} size={14} />
                  {world.name_ar}
                </span>
                <span className="badge">
                  <AppIcon name={currentTheme.icon} size={14} />
                  {currentTheme.name_ar}
                </span>
                <span className="badge badge-green">{sp?.grade}</span>
              </div>
              <h1 style={{ margin: '0.2rem 0', fontSize: 'clamp(1.35rem, 2.5vw, 1.85rem)' }}>
                أهلًا يا {user?.full_name.replace(/\s*\((حساب تجريبي|ولي أمر تجريبي|تجريبي)\)\s*/g, '')}!
              </h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {currentTheme.motif_ar}
              </p>
            </div>
          </div>

          <div style={{ minWidth: 230 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 4 }}>
              <strong>المستوى {sp?.level || 1}</strong>
              <span style={{ color: 'var(--accent-primary)', fontWeight: 800 }}>{sp?.xp || 0} XP</span>
            </div>
            <div style={{ height: 10, borderRadius: 999, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${xpIntoLevel}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, var(--accent-secondary), var(--accent-primary))',
                  transition: 'width 0.4s ease',
                }}
              />
            </div>
            {sp?.parent_link_code && !focusMode && (
              <div
                style={{
                  marginTop: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                }}
              >
                <span>كود ربط ولي الأمر: <strong dir="ltr" style={{ color: 'var(--text-primary)' }}>{sp.parent_link_code}</strong></span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '2px 6px' }}
                  onClick={() => {
                    navigator.clipboard?.writeText(sp.parent_link_code);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                >
                  {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Instant Theme Switcher */}
        {!focusMode && (
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 700 }}>بدّل ثيم عالمك:</span>
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn btn-sm ${sp?.theme_id === t.id ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => handleQuickThemeSwitch(t.id)}
              >
                <AppIcon name={t.icon} size={14} />
                {t.name_ar}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Join Classroom Bar */}
      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <form onSubmit={handleJoinClassroom} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 240px' }}>
            <label className="label" htmlFor="join-code-input">انضم إلى فصل مدرسك بكود الانضمام</label>
            <input
              id="join-code-input"
              className="input"
              dir="ltr"
              placeholder="مثال: MATH7A"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" disabled={joining} type="submit">
            <PlusCircle size={17} />
            {joining ? 'جاري الانضمام...' : 'انضم للفصل'}
          </button>
        </form>
        {joinMsg && <div className="badge badge-green" style={{ marginTop: 10 }}>{joinMsg}</div>}
        {joinErr && <div className="badge badge-danger" style={{ marginTop: 10 }}>{joinErr}</div>}
      </section>

      {/* Subject Worlds & Published Lessons */}
      <section style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '0.9rem' }}>
          <BookOpen size={22} color="#F5B82E" />
          فصولي وعوالم المواد الدراسية
        </h2>

        {loading ? (
          <div className="card">جاري تحميل فصولك ودروسك...</div>
        ) : classrooms.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
            <Compass size={38} color="#F5B82E" style={{ marginBottom: 8 }} />
            <h3 style={{ marginTop: 0 }}>لم تنضم لأي فصل دراسي بعد</h3>
            <p style={{ color: 'var(--text-secondary)' }}>
              أدخل كود الفصل من مدرسك في الصندوق بالأعلى (أو جرّب كود الفصل التجريبي <code dir="ltr">MATH7A</code>).
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            {classrooms.map((cls) => {
              const sw = SUBJECT_WORLDS[cls.subject_world] || SUBJECT_WORLDS.math;
              return (
                <div key={cls.id} className="card" style={{ borderRight: `5px solid ${sw.color}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                    <div>
                      <span className="badge" style={{ marginBottom: 4 }}>
                        <AppIcon name={sw.icon} size={14} />
                        {sw.world_ar} — {cls.subject}
                      </span>
                      <h3 style={{ margin: '0.25rem 0 0.15rem' }}>{cls.name}</h3>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        المدرس: {cls.teacher_name.replace(/\s*\((حساب تجريبي|ولي أمر تجريبي|تجريبي)\)\s*/g, '')} · {cls.grade}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-gold">{cls.lessons.length} درس منشور</span>
                      <Link to={`/student/classroom/${cls.id}`} className="btn btn-primary btn-sm">
                        افتح مكتبة المادة (فيديوهات، ملفات، امتحانات، واجبات)
                        <ArrowLeft size={15} />
                      </Link>
                    </div>
                  </div>

                  {cls.lessons.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.9rem' }}>
                      لم ينشر المدرس دروسًا بعد في هذا الفصل — ستظهر هنا فور نشرها!
                    </p>
                  ) : (
                    <div className="grid-2">
                      {cls.lessons.map((lesson) => (
                        <div
                          key={lesson.id}
                          style={{
                            background: 'var(--bg-elevated)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 14,
                            padding: '1rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                              <span className="badge badge-gold">{world.missionLabel_ar}</span>
                              {lesson.quiz_completed ? (
                                <span className="badge badge-green">
                                  <CheckCircle2 size={13} />
                                  أفضل نتيجة: {Math.round(lesson.best_score_pct || 0)}%
                                </span>
                              ) : (
                                <span className="badge">جديد</span>
                              )}
                            </div>
                            <h4 style={{ margin: '0.25rem 0' }}>{lesson.title}</h4>
                            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                              {lesson.summary_short || lesson.unit_name}
                            </p>
                          </div>

                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <Link to={`/student/lesson/${lesson.id}`} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                              افتح الكشكول والاختبار
                              <ArrowLeft size={15} />
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Achievement Center */}
      {!focusMode && (
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Award size={22} color="#F5B82E" />
              مركز الإنجازات والشارات ({achievements.length})
            </h2>
            <Link to="/student/avatar" className="btn btn-ghost btn-sm">
              <Sparkles size={15} />
              استوديو الأفاتار والرفيق
            </Link>
          </div>
          {achievements.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              افتح أول كشكول ذكي أو حل أول اختبار لتبدأ جمع شارات الأبطال!
            </p>
          ) : (
            <div className="grid-4">
              {achievements.map((a) => (
                <div
                  key={a.code}
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-accent)',
                    borderRadius: 12,
                    padding: '0.85rem',
                  }}
                >
                  <div style={{ fontWeight: 800, color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Medal size={16} />
                    {a.title_ar}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>{a.description_ar}</div>
                  <div style={{ fontSize: '0.76rem', color: '#4ade80', marginTop: 6, fontWeight: 700 }}>+{a.xp_reward} XP</div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
