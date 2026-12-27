import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Video,
  FileText,
  FileCheck,
  ClipboardList,
  Link2,
  ArrowRight,
  ExternalLink,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  Upload,
  BookmarkPlus,
  Trash2,
  NotebookPen,
  Mic,
  Image as ImageIcon,
  FileSpreadsheet,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
import { apiRequest, getStoredToken } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import { SUBJECT_WORLDS } from '../constants/catalog';
import { AppIcon } from '../components/IconBadge';
import { BidiMathText } from '../components/BidiMathText';

function formatTime(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function StudentSubjectHubPage() {
  const { classroomId } = useParams();
  const { refreshMe } = useAuth();
  const { triggerReaction } = useCompanion();

  const [tab, setTab] = useState<'videos' | 'files' | 'exams' | 'assignments' | 'links'>('videos');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Video note & ref state
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const [videoNoteDrafts, setVideoNoteDrafts] = useState<Record<string, string>>({});

  // Standalone electronic exam state
  const [examAnswers, setExamAnswers] = useState<Record<string, Record<string, string>>>({});
  const [examResults, setExamResults] = useState<Record<string, any>>({});
  const [examHints, setExamHints] = useState<Record<string, boolean>>({});
  const [submittingExamId, setSubmittingExamId] = useState('');

  // Assignment submission state
  const [assignTexts, setAssignTexts] = useState<Record<string, string>>({});
  const [assignFiles, setAssignFiles] = useState<Record<string, File | null>>({});
  const [submittingAssignId, setSubmittingAssignId] = useState('');

  const loadHub = useCallback(async () => {
    if (!classroomId) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<any>(`/api/cms/student/classroom/${classroomId}`);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'تعذر تحميل محتوى المادة.');
    } finally {
      setLoading(false);
    }
  }, [classroomId]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  async function saveVideoProgress(videoId: string, pos: number, dur: number) {
    try {
      await apiRequest(`/api/cms/videos/${videoId}/progress`, {
        method: 'PUT',
        body: { position_seconds: pos, duration_seconds: dur },
      });
    } catch {
      // ignore transient
    }
  }

  async function addVideoNote(videoId: string) {
    const text = (videoNoteDrafts[videoId] || '').trim();
    if (!text) return;
    const vidEl = videoRefs.current[videoId];
    const ts = vidEl ? vidEl.currentTime : 0;
    try {
      await apiRequest(`/api/cms/videos/${videoId}/notes`, {
        method: 'POST',
        body: { timestamp_seconds: ts, note_text: text },
      });
      setVideoNoteDrafts({ ...videoNoteDrafts, [videoId]: '' });
      setToast(`تم حفظ ملاحظتك عند الدقيقة ${formatTime(ts)}`);
      setTimeout(() => setToast(''), 2500);
      await loadHub();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function deleteVideoNote(noteId: string) {
    await apiRequest(`/api/cms/videos/notes/${noteId}`, { method: 'DELETE' });
    await loadHub();
  }

  async function submitExam(examId: string) {
    setSubmittingExamId(examId);
    try {
      const res = await apiRequest<any>(`/api/cms/exams/${examId}/submit`, {
        method: 'POST',
        body: { answers: examAnswers[examId] || {} },
      });
      setExamResults({ ...examResults, [examId]: res });
      if (res.companion_reaction) {
        triggerReaction(res.companion_reaction.state, res.companion_reaction.message_ar, true);
      }
      await refreshMe();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingExamId('');
    }
  }

  async function submitAssignment(itemId: string) {
    setSubmittingAssignId(itemId);
    setError('');
    try {
      const form = new FormData();
      if (assignTexts[itemId]) form.append('submission_text', assignTexts[itemId]);
      if (assignFiles[itemId]) form.append('file', assignFiles[itemId]!);

      const res = await apiRequest<any>(`/api/cms/assignments/${itemId}/submit`, {
        method: 'POST',
        formData: form,
      });
      setToast(res.message);
      triggerReaction('celebration', 'أحسنت! تم تسليم واجبك بنجاح وكسبت نقاط خبرة جديدة!', true);
      setAssignTexts({ ...assignTexts, [itemId]: '' });
      setAssignFiles({ ...assignFiles, [itemId]: null });
      await Promise.all([loadHub(), refreshMe()]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingAssignId('');
    }
  }

  if (loading) {
    return (
      <main className="app-container">
        <div className="card">جاري تحميل محتوى المادة الدراسية...</div>
      </main>
    );
  }

  if (error && !data) {
    return (
      <main className="app-container">
        <div className="card">
          <div className="badge badge-danger">{error}</div>
          <div style={{ marginTop: 12 }}>
            <Link to="/student" className="btn btn-primary btn-sm">العودة إلى الرئيسية</Link>
          </div>
        </div>
      </main>
    );
  }

  const cls = data.classroom;
  const sw = SUBJECT_WORLDS[cls.subject_world] || SUBJECT_WORLDS.math;
  const token = getStoredToken() || '';
  const filterByUnit = (list: any[]) =>
    unitFilter === 'all' ? list : list.filter((item) => item.unit_id === unitFilter);

  const videos = filterByUnit(data.sections.videos || []);
  const files = filterByUnit(data.sections.files || []);
  const exams = filterByUnit(data.sections.exams || []);
  const assignments = filterByUnit(data.sections.assignments || []);
  const links = filterByUnit(data.sections.links || []);

  return (
    <main className="app-container">
      {/* Subject Header */}
      <section className="card card-gold" style={{ marginBottom: '1.1rem', borderRight: `6px solid ${sw.color}` }}>
        <Link to="/student" style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
          <ArrowRight size={14} /> العودة إلى فصولي
        </Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="badge" style={{ marginBottom: 6 }}>
              <AppIcon name={sw.icon} size={14} /> {sw.world_ar} — {cls.subject}
            </span>
            <h1 style={{ margin: '0.15rem 0', fontSize: '1.55rem' }}>{cls.name}</h1>
            <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              المدرس: {cls.teacher_name.replace(/\s*\((حساب تجريبي|ولي أمر تجريبي|تجريبي)\)\s*/g, '')} · {cls.grade}
            </div>
          </div>

          {/* Dynamic Units Filter */}
          {(data.units || []).length > 0 && (
            <div>
              <label className="label" style={{ fontSize: '0.78rem' }}>تصفية حسب الوحدة</label>
              <select className="select" value={unitFilter} onChange={(e) => setUnitFilter(e.target.value)}>
                <option value="all">جميع الوحدات</option>
                {data.units.map((u: any) => (
                  <option key={u.id} value={u.id}>{u.title}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Exact 5 Organized Student Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
          <button type="button" className={`btn btn-sm ${tab === 'videos' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('videos')}>
            <Video size={15} /> شرح الدرس ({videos.length})
          </button>
          <button type="button" className={`btn btn-sm ${tab === 'files' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('files')}>
            <FileText size={15} /> ملفات الدرس ({files.length + (data.lessons?.length || 0)})
          </button>
          <button type="button" className={`btn btn-sm ${tab === 'exams' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('exams')}>
            <FileCheck size={15} /> اختبر نفسك ({exams.length + (data.lessons?.length || 0)})
          </button>
          <button type="button" className={`btn btn-sm ${tab === 'assignments' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('assignments')}>
            <ClipboardList size={15} /> الواجبات ({assignments.length})
          </button>
          <button type="button" className={`btn btn-sm ${tab === 'links' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('links')}>
            <Link2 size={15} /> مصادر إضافية ({links.length})
          </button>
        </div>
      </section>

      {error && <div className="badge badge-danger" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>{error}</div>}
      {toast && <div className="badge badge-green" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>{toast}</div>}

      {/* ================================================================== */}
      {/* SECTION 1: شرح الدرس (فيديوهات الشرح + استئناف المشاهدة + ملاحظات) */}
      {/* ================================================================== */}
      {tab === 'videos' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {videos.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <Video size={34} color="#2997FF" />
              <h3>لا توجد فيديوهات شرح منشورة لهذه الوحدة بعد</h3>
            </div>
          ) : (
            videos.map((v: any) => {
              const streamUrl = `/api/cms/files/${v.id}?token=${encodeURIComponent(token)}`;
              return (
                <article key={v.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                    <div>
                      {v.unit_title && <span className="badge badge-gold" style={{ marginBottom: 4 }}>{v.unit_title}</span>}
                      <h2 style={{ margin: '4px 0 0', fontSize: '1.2rem' }}>{v.title}</h2>
                    </div>
                    {v.video_progress?.position_seconds > 0 && (
                      <span className="badge badge-green">
                        <Clock size={13} /> آخر موضع مشاهدة: {formatTime(v.video_progress.position_seconds)}
                      </span>
                    )}
                  </div>
                  {v.description && <p style={{ color: 'var(--text-secondary)', marginTop: 0 }}>{v.description}</p>}

                  {/* Video Player: Uploaded file stream OR official YouTube nocookie embed */}
                  {v.storage_mode === 'file_storage' && v.file_stored_name ? (
                    <video
                      ref={(el) => { videoRefs.current[v.id] = el; }}
                      controls
                      preload="metadata"
                      src={streamUrl}
                      style={{ width: '100%', maxHeight: 460, borderRadius: 14, background: '#000' }}
                      onLoadedMetadata={(e) => {
                        const resumeAt = v.video_progress?.position_seconds || 0;
                        if (resumeAt > 2 && resumeAt < e.currentTarget.duration - 2) {
                          e.currentTarget.currentTime = resumeAt;
                        }
                      }}
                      onPause={(e) => saveVideoProgress(v.id, e.currentTarget.currentTime, e.currentTarget.duration)}
                      onEnded={(e) => saveVideoProgress(v.id, e.currentTarget.duration, e.currentTarget.duration)}
                    />
                  ) : v.embed_url ? (
                    <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden', borderRadius: 14, background: '#000' }}>
                      <iframe
                        src={v.embed_url}
                        title={v.title}
                        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <a href={v.external_url} target="_blank" rel="noreferrer" className="btn btn-secondary">
                      <ExternalLink size={15} /> مشاهدة الفيديو عبر الرابط الخارجي
                    </a>
                  )}

                  {/* Timestamped Video Notes */}
                  <div style={{ marginTop: 14, background: 'var(--bg-elevated)', padding: 12, borderRadius: 12 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <BookmarkPlus size={15} color="#F5B82E" />
                      ملاحظاتي الزمنية على الفيديو
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                      <input
                        className="input"
                        placeholder="اكتب ملاحظة عند هذه اللحظة من الشرح..."
                        value={videoNoteDrafts[v.id] || ''}
                        onChange={(e) => setVideoNoteDrafts({ ...videoNoteDrafts, [v.id]: e.target.value })}
                      />
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => addVideoNote(v.id)}>
                        حفظ الملاحظة
                      </button>
                    </div>
                    {(v.video_notes || []).length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {v.video_notes.map((n: any) => (
                          <div key={n.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: 'var(--bg-surface)', padding: '6px 10px', borderRadius: 8, fontSize: '0.86rem' }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: '2px 8px', color: 'var(--accent-primary)' }}
                              onClick={() => {
                                const el = videoRefs.current[v.id];
                                if (el) {
                                  el.currentTime = n.timestamp_seconds;
                                  el.play().catch(() => {});
                                }
                              }}
                            >
                              <Clock size={12} /> {formatTime(n.timestamp_seconds)}
                            </button>
                            <span style={{ flex: 1 }}>{n.note_text}</span>
                            <button type="button" className="btn btn-ghost btn-sm" style={{ padding: '2px 6px' }} onClick={() => deleteVideoNote(n.id)}>
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* ================================================================== */}
      {/* SECTION 2: ملفات الدرس (PDF + امتحانات PDF + صور + صوت + كشكول)   */}
      {/* ================================================================== */}
      {tab === 'files' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {(data.lessons || []).length > 0 && (
            <section className="card">
              <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.15rem' }}>
                <NotebookPen size={19} color="#F5B82E" />
                الكشاكيل الذكية بخط اليد
              </h2>
              <div className="grid-2">
                {data.lessons.map((l: any) => (
                  <div key={l.id} style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <strong>{l.title}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{l.unit_name}</div>
                    </div>
                    <Link to={`/student/lesson/${l.id}`} className="btn btn-primary btn-sm">
                      فتح الكشكول
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}

          {files.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <FileText size={34} color="#F5B82E" />
              <h3>لا توجد ملفات أو مذكرات إضافية مرفوعة لهذه الوحدة بعد</h3>
            </div>
          ) : (
            <div className="grid-2">
              {files.map((f: any) => {
                const fileUrl = `/api/cms/files/${f.id}?token=${encodeURIComponent(token)}`;
                return (
                  <article key={f.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="badge badge-gold">
                        {f.content_type === 'audio' ? <Mic size={13} /> : f.content_type === 'image' ? <ImageIcon size={13} /> : f.content_type === 'pdf_exam' ? <FileSpreadsheet size={13} /> : <FileText size={13} />}
                        {f.content_type === 'audio' ? 'تسجيل صوتي' : f.content_type === 'image' ? 'صورة توضيحية' : f.content_type === 'pdf_exam' ? 'امتحان PDF' : 'ملف PDF / مذكرة'}
                      </span>
                      {f.unit_title && <span className="badge">{f.unit_title}</span>}
                    </div>
                    <h3 style={{ margin: 0 }}>{f.title}</h3>
                    {f.description && <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{f.description}</p>}

                    {f.content_type === 'image' && (
                      <img src={fileUrl} alt={f.title} style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 10, background: 'var(--bg-elevated)' }} />
                    )}
                    {f.content_type === 'audio' && (
                      <audio controls src={fileUrl} style={{ width: '100%' }} />
                    )}

                    <a href={fileUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
                      <ExternalLink size={14} /> فتح / تحميل الملف ({f.file_original_name || 'ملف'})
                    </a>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* SECTION 3: اختبر نفسك (امتحانات إلكترونية تفاعلية)                */}
      {/* ================================================================== */}
      {tab === 'exams' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {exams.length === 0 && (data.lessons || []).length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <FileCheck size={34} color="#F5B82E" />
              <h3>لا توجد امتحانات منشورة حاليًا</h3>
            </div>
          ) : (
            <>
              {exams.map((ex: any) => {
                const res = examResults[ex.id];
                const myAns = examAnswers[ex.id] || {};
                return (
                  <article key={ex.id} className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <div>
                        <span className="badge badge-gold">امتحان إلكتروني تفاعلي</span>
                        <h2 style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>{ex.title}</h2>
                      </div>
                      {ex.last_submission && !res && (
                        <span className="badge badge-green">آخر نتيجة لك: {ex.last_submission.percentage}%</span>
                      )}
                      {res && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            const nextRes = { ...examResults };
                            delete nextRes[ex.id];
                            setExamResults(nextRes);
                            setExamAnswers({ ...examAnswers, [ex.id]: {} });
                          }}
                        >
                          <RotateCcw size={14} /> إعادة المحاولة
                        </button>
                      )}
                    </div>
                    {ex.description && <p style={{ color: 'var(--text-secondary)', marginTop: 0 }}>{ex.description}</p>}

                    {res && (
                      <div className="card card-gold" style={{ marginBottom: 14, background: 'rgba(34,197,94,0.14)' }}>
                        <strong>نتيجتك: {res.score} / {res.max_score} ({res.percentage}%) · +{res.xp_awarded} XP</strong>
                        <div style={{ color: 'var(--gold-400)', marginTop: 4 }}>{res.companion_reaction?.message_ar}</div>
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {(ex.questions || []).map((q: any, qIdx: number) => {
                        const graded = res?.breakdown?.find((b: any) => b.question_id === q.id);
                        return (
                          <div key={q.id} style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12, border: `1.5px solid ${graded ? (graded.is_correct ? '#22c55e' : '#f59e0b') : 'var(--border-subtle)'}` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                              <strong>{qIdx + 1}. <BidiMathText text={q.prompt} /></strong>
                              {q.hint && (
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setExamHints({ ...examHints, [q.id]: !examHints[q.id] })}>
                                  <Lightbulb size={13} /> تلميح
                                </button>
                              )}
                            </div>
                            {examHints[q.id] && q.hint && (
                              <div className="badge badge-gold" style={{ display: 'block', padding: 8, borderRadius: 8, marginBottom: 8 }}>{q.hint}</div>
                            )}

                            {q.question_type === 'mcq' || q.question_type === 'true_false' ? (
                              <div className="grid-2">
                                {q.options.map((opt: string) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    disabled={Boolean(res)}
                                    className={`btn btn-sm ${myAns[q.id] === opt ? 'btn-primary' : 'btn-ghost'}`}
                                    style={{ justifyContent: 'flex-start' }}
                                    onClick={() => setExamAnswers({ ...examAnswers, [ex.id]: { ...myAns, [q.id]: opt } })}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <input
                                className="input"
                                disabled={Boolean(res)}
                                placeholder="اكتب إجابتك هنا..."
                                value={myAns[q.id] || ''}
                                onChange={(e) => setExamAnswers({ ...examAnswers, [ex.id]: { ...myAns, [q.id]: e.target.value } })}
                              />
                            )}

                            {graded && (
                              <div style={{ marginTop: 8, fontSize: '0.86rem', color: graded.is_correct ? '#4ade80' : '#fbbf24' }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
                                  {graded.is_correct ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                                  {graded.is_correct ? 'إجابة صحيحة!' : `الإجابة الصحيحة: ${graded.correct_answer}`}
                                </span>
                                {graded.explanation && <div style={{ color: 'var(--text-secondary)', marginTop: 3 }}>{graded.explanation}</div>}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {!res && (
                      <div style={{ marginTop: 14 }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={submittingExamId === ex.id}
                          onClick={() => submitExam(ex.id)}
                        >
                          <Send size={15} /> {submittingExamId === ex.id ? 'جاري التصحيح...' : 'تسليم الامتحان وعرض النتيجة'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}

              {(data.lessons || []).length > 0 && (
                <section className="card">
                  <h3 style={{ marginTop: 0 }}>اختبارات الدروس التفاعلية</h3>
                  <div className="grid-2">
                    {data.lessons.map((l: any) => (
                      <div key={l.id} style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{l.title}</strong>
                        <Link to={`/student/lesson/${l.id}`} className="btn btn-secondary btn-sm">افتح الاختبار</Link>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* SECTION 4: الواجبات (المطلوبة ومواعيدها + تسليم نص أو ملف)        */}
      {/* ================================================================== */}
      {tab === 'assignments' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {assignments.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <ClipboardList size={34} color="#10B981" />
              <h3>لا توجد واجبات مطلوبة حاليًا</h3>
            </div>
          ) : (
            assignments.map((a: any) => {
              const sub = a.my_submission;
              return (
                <article key={a.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{a.title}</h2>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                        <span className="badge badge-gold">الدرجة العظمى: {a.max_grade}</span>
                        {a.due_at && (
                          <span className="badge">
                            <Clock size={13} /> آخر موعد: {new Date(a.due_at).toLocaleDateString('ar-EG')}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className={`badge ${sub?.status === 'graded' ? 'badge-green' : sub ? 'badge-gold' : 'badge-warn'}`}>
                      {sub?.status === 'graded'
                        ? `تم التصحيح: ${sub.grade} / ${a.max_grade}`
                        : sub
                          ? 'تم التسليم — بانتظار التصحيح'
                          : 'مطلوب تسليمه'}
                    </span>
                  </div>

                  {a.description && (
                    <p style={{ whiteSpace: 'pre-line', background: 'var(--bg-elevated)', padding: 12, borderRadius: 10, lineHeight: 1.7 }}>
                      {a.description}
                    </p>
                  )}

                  {a.file_stored_name && (
                    <a
                      href={`/api/cms/files/${a.id}?token=${encodeURIComponent(token)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-sm"
                      style={{ marginBottom: 10 }}
                    >
                      <ExternalLink size={14} /> تحميل ورقة الواجب ({a.file_original_name})
                    </a>
                  )}

                  {sub && (
                    <div style={{ background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.35)', padding: 12, borderRadius: 10, marginBottom: 12 }}>
                      <strong>تسليمك السابق:</strong>
                      <div style={{ whiteSpace: 'pre-line', marginTop: 4 }}>{sub.submission_text || 'تم إرفاق ملف'}</div>
                      {sub.teacher_feedback && (
                        <div style={{ marginTop: 8, color: 'var(--gold-400)', fontWeight: 700 }}>
                          ملاحظة المدرس: {sub.teacher_feedback}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <textarea
                      className="textarea"
                      rows={3}
                      placeholder="اكتب حل الواجب هنا..."
                      value={assignTexts[a.id] ?? ''}
                      onChange={(e) => setAssignTexts({ ...assignTexts, [a.id]: e.target.value })}
                    />
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                        <Upload size={14} /> {assignFiles[a.id]?.name || 'إرفاق صورة أو ملف PDF (اختياري)'}
                        <input
                          type="file"
                          style={{ display: 'none' }}
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt"
                          onChange={(e) => setAssignFiles({ ...assignFiles, [a.id]: e.target.files?.[0] || null })}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={submittingAssignId === a.id}
                        onClick={() => submitAssignment(a.id)}
                      >
                        <Send size={14} /> {submittingAssignId === a.id ? 'جاري الإرسال...' : sub ? 'تحديث التسليم' : 'تسليم الواجب'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* SECTION 5: مصادر إضافية (روابط ومواقع تعليمية مفيدة)               */}
      {/* ================================================================== */}
      {tab === 'links' && (
        <div className="grid-2">
          {links.length === 0 ? (
            <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <Link2 size={34} color="#8B5CF6" />
              <h3>لا توجد روابط إضافية مضافة لهذه الوحدة بعد</h3>
            </div>
          ) : (
            links.map((lk: any) => (
              <article key={lk.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <span className="badge" style={{ marginBottom: 6 }}>
                    <Link2 size={13} /> مصدر تعليمي خارجي
                  </span>
                  <h3 style={{ margin: '4px 0' }}>{lk.title}</h3>
                  {lk.description && <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{lk.description}</p>}
                </div>
                <a href={lk.external_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
                  <ExternalLink size={14} /> فتح المصدر التعليمي
                </a>
              </article>
            ))
          )}
        </div>
      )}
    </main>
  );
}
