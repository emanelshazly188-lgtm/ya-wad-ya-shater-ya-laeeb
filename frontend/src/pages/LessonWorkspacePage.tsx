import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  NotebookPen,
  HelpCircle,
  Layers,
  Printer,
  Save,
  Volume2,
  CheckCircle2,
  XCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  BookmarkPlus,
  ArrowRight,
  Plus,
  Trash2,
  BookOpen,
  Calculator,
  StickyNote,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import { BidiMathText } from '../components/BidiMathText';
import { AppIcon } from '../components/IconBadge';
import { NOTEBOOK_STICKERS } from '../constants/catalog';
import type { NotebookPage, QuizQuestion, StudentNotebookConfig } from '../types';

const FONT_OPTIONS = [
  { id: 'aref-ruqaa', label: 'خط الرقعة اليدوي (عربي)', cls: 'font-aref-ruqaa' },
  { id: 'amiri', label: 'خط النسخ الأميري (عربي)', cls: 'font-amiri' },
  { id: 'reem-kufi', label: 'خط كوفي عصري', cls: 'font-reem-kufi' },
  { id: 'cairo', label: 'خط القاهرة الواضح', cls: 'font-cairo' },
  { id: 'patrick', label: 'Patrick Hand (English)', cls: 'font-patrick' },
  { id: 'caveat', label: 'Caveat Cursive (English)', cls: 'font-caveat' },
];

const PEN_COLORS = [
  { color: '#1E3A8A', name: 'أزرق حبر' },
  { color: '#0F172A', name: 'أسود كلاسيك' },
  { color: '#065F46', name: 'أخضر علمي' },
  { color: '#7C2D12', name: 'بني دافئ' },
  { color: '#6B21A8', name: 'بنفسجي إبداعي' },
];

const HIGHLIGHT_COLORS = [
  { color: '#FEF08A', name: 'أصفر فوسفوري' },
  { color: '#BBF7D0', name: 'أخضر نعناعي' },
  { color: '#BAE6FD', name: 'سماوي مضيء' },
  { color: '#FBCFE8', name: 'وردي لطيف' },
];

const LEGACY_EMOJI_TO_ICON: Record<string, string> = {
  '⭐': 'star',
  '🏆': 'trophy',
  '💡': 'idea',
  '⚽': 'trophy',
  '🚀': 'rocket',
  '🎯': 'target',
  '🔥': 'flame',
  '📌': 'pin',
};

function resolveStickerKey(raw: string): string {
  return LEGACY_EMOJI_TO_ICON[raw] || raw;
}

export function LessonWorkspacePage() {
  const { lessonId } = useParams();
  const { refreshMe } = useAuth();
  const { triggerReaction, speakText } = useCompanion();

  const [tab, setTab] = useState<'notebook' | 'quiz' | 'flashcards'>('notebook');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lesson, setLesson] = useState<any>(null);
  const [classroom, setClassroom] = useState<any>(null);
  const [nb, setNb] = useState<StudentNotebookConfig | null>(null);
  const [savingNb, setSavingNb] = useState(false);
  const [saveToast, setSaveToast] = useState('');
  const [newNoteText, setNewNoteText] = useState('');
  const [templates, setTemplates] = useState<any[]>([]);
  const [templateName, setTemplateName] = useState('');

  // Quiz state
  const [quiz, setQuiz] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [shownHints, setShownHints] = useState<Record<string, boolean>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizResult, setQuizResult] = useState<any>(null);

  // Flashcards state
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [cardStatus, setCardStatus] = useState<Record<string, 'known' | 'review'>>({});

  const loadWorkspace = useCallback(async () => {
    if (!lessonId) return;
    setLoading(true);
    setError('');
    try {
      const [nbRes, tplRes] = await Promise.all([
        apiRequest<any>(`/api/notebooks/lesson/${lessonId}`),
        apiRequest<any>('/api/notebooks/templates').catch(() => ({ templates: [] })),
      ]);
      setLesson(nbRes.lesson);
      setClassroom(nbRes.classroom);
      setNb(nbRes.notebook);
      setTemplates(tplRes.templates || []);

      triggerReaction(
        'explaining',
        `أهلًا بيك في درس «${nbRes.lesson.title}»! تقدر تختار بين النسخة المطابقة لكلام المدرس أو النسخة التعليمية المبسّطة، وتخصّص كشكولك زي ما تحب.`
      );

      try {
        const qRes = await apiRequest<any>(`/api/quizzes/lesson/${lessonId}`);
        setQuiz(qRes.quiz);
      } catch {
        setQuiz(null);
      }
    } catch (err: any) {
      setError(err.message || 'تعذر تحميل الدرس.');
    } finally {
      setLoading(false);
    }
  }, [lessonId, triggerReaction]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function saveNotebook(override?: Partial<StudentNotebookConfig>) {
    if (!nb || !lessonId) return;
    const next = { ...nb, ...override };
    setNb(next);
    setSavingNb(true);
    setSaveToast('');
    try {
      const res = await apiRequest<any>(`/api/notebooks/lesson/${lessonId}`, {
        method: 'PUT',
        body: next,
      });
      setNb(res.notebook);
      setSaveToast('تم حفظ كشكولك في حسابك بنجاح!');
      if (res.achievement_earned) {
        triggerReaction('celebration', `يا فنان! فتحت شارة «${res.achievement_earned.title_ar}» (+${res.achievement_earned.xp_reward} XP)!`);
        refreshMe();
      }
      setTimeout(() => setSaveToast(''), 2500);
    } catch (err: any) {
      setSaveToast(err.message || 'فشل الحفظ.');
    } finally {
      setSavingNb(false);
    }
  }

  async function handleSaveTemplate() {
    if (!nb || !templateName.trim()) return;
    try {
      const created = await apiRequest<any>('/api/notebooks/templates', {
        method: 'POST',
        body: {
          name: templateName.trim(),
          config: {
            font_family: nb.font_family,
            pen_color: nb.pen_color,
            highlight_color: nb.highlight_color,
            paper_style: nb.paper_style,
            heading_style: nb.heading_style,
            font_size: nb.font_size,
          },
        },
      });
      setTemplates([created, ...templates]);
      setTemplateName('');
      setSaveToast(`تم حفظ القالب «${created.name}» لإعادة استخدامه في أي درس!`);
    } catch {
      // ignore
    }
  }

  function addPersonalNote() {
    if (!nb || !newNoteText.trim()) return;
    const updatedNotes = [
      ...(nb.personal_notes || []),
      { id: String(Date.now()), text: newNoteText.trim(), page: 1 },
    ];
    setNewNoteText('');
    saveNotebook({ personal_notes: updatedNotes });
  }

  function removePersonalNote(id: string) {
    if (!nb) return;
    saveNotebook({ personal_notes: (nb.personal_notes || []).filter((n) => n.id !== id) });
  }

  function toggleSticker(sticker: string) {
    if (!nb) return;
    const exists = nb.stickers.includes(sticker);
    const nextStickers = exists ? nb.stickers.filter((s) => s !== sticker) : [...nb.stickers, sticker];
    saveNotebook({ stickers: nextStickers });
  }

  async function handleSubmitQuiz() {
    if (!quiz) return;
    setSubmittingQuiz(true);
    try {
      const res = await apiRequest<any>(`/api/quizzes/${quiz.id}/submit`, {
        method: 'POST',
        body: { answers },
      });
      setQuizResult(res);
      if (res.companion_reaction) {
        triggerReaction(res.companion_reaction.state, res.companion_reaction.message_ar, true);
      }
      await refreshMe();
    } catch (err: any) {
      setError(err.message || 'تعذر إرسال إجابات الاختبار.');
    } finally {
      setSubmittingQuiz(false);
    }
  }

  if (loading) {
    return (
      <main className="app-container">
        <div className="card">جاري فتح الكشكول الذكي وتجهيز الدرس...</div>
      </main>
    );
  }

  if (error || !lesson) {
    return (
      <main className="app-container">
        <div className="card">
          <div className="badge badge-danger">{error || 'الدرس غير متاح'}</div>
          <div style={{ marginTop: 12 }}>
            <Link to="/student" className="btn btn-primary btn-sm">العودة إلى الرئيسية</Link>
          </div>
        </div>
      </main>
    );
  }

  const activePages: NotebookPage[] =
    nb?.notebook_mode === 'personalized' ? lesson.personalized_pages : lesson.faithful_pages;
  const activeFont = FONT_OPTIONS.find((f) => f.id === nb?.font_family) || FONT_OPTIONS[0];

  return (
    <main className="app-container" style={{ paddingBottom: '5rem' }}>
      {/* Top Lesson Header (Hidden on Print) */}
      <div className="card card-gold no-print" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <Link to="/student" style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
              <ArrowRight size={14} /> العودة إلى فصولي
            </Link>
            <h1 style={{ margin: '0.15rem 0', fontSize: '1.45rem' }}>{lesson.title}</h1>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
              <span className="badge">{classroom?.name || lesson.subject}</span>
              <span className="badge badge-gold">{lesson.unit_name}</span>
              <span className={`badge ${lesson.ai_mode === 'development_mock' ? 'badge-warn' : 'badge-green'}`}>
                {lesson.ai_mode === 'development_mock'
                  ? 'محتوى مُهيكل بوضع التطوير المحلي (مراجَع من المدرس)'
                  : `مُولّد عبر ${lesson.ai_mode} ومعتمد من المدرس`}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className={`btn btn-sm ${tab === 'notebook' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setTab('notebook')}
            >
              <NotebookPen size={16} /> الكشكول الذكي
            </button>
            <button
              className={`btn btn-sm ${tab === 'quiz' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => {
                setTab('quiz');
                triggerReaction('thinking', 'جاهز للتحدي؟ اقرأ كل سؤال بهدوء، وتقدر تضغط على زر التلميح لو احتجت مساعدة!');
              }}
            >
              <HelpCircle size={16} /> الاختبار التفاعلي ({quiz?.questions?.length || 0})
            </button>
            <button
              className={`btn btn-sm ${tab === 'flashcards' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setTab('flashcards')}
            >
              <Layers size={16} /> بطاقات المراجعة ({lesson.flashcards?.length || 0})
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: SMART HANDWRITTEN NOTEBOOK */}
      {tab === 'notebook' && nb && (
        <div>
          {/* Customization Toolbar (No-Print) */}
          <section className="card no-print" style={{ marginBottom: '1.15rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${nb.notebook_mode === 'faithful' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => saveNotebook({ notebook_mode: 'faithful' })}
                >
                  <BookOpen size={15} /> نسخة مطابقة (كلام المدرس فقط)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${nb.notebook_mode === 'personalized' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => saveNotebook({ notebook_mode: 'personalized' })}
                >
                  <Sparkles size={15} /> نسخة تعليمية (مع شرح مبسّط مميّز)
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    speakText(
                      `${lesson.title}. ${activePages.map((p) => `${p.heading}. ${p.blocks.map((b) => b.text).join('. ')}`).join('. ')}`
                    )
                  }
                >
                  <Volume2 size={15} /> استمع للكشكول
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                  <Printer size={15} /> تصدير / طباعة PDF
                </button>
                <button type="button" className="btn btn-primary btn-sm" disabled={savingNb} onClick={() => saveNotebook()}>
                  <Save size={15} /> {savingNb ? 'جاري الحفظ...' : 'حفظ التخصيص'}
                </button>
              </div>
            </div>

            {saveToast && <div className="badge badge-green" style={{ marginBottom: 10 }}>{saveToast}</div>}

            <div className="grid-4" style={{ gap: 12 }}>
              <div>
                <label className="label">نوع الخط اليدوي</label>
                <select
                  className="select"
                  value={nb.font_family}
                  onChange={(e) => saveNotebook({ font_family: e.target.value })}
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">شكل الورق</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  {[
                    { id: 'lined', label: 'مسطر' },
                    { id: 'grid', label: 'مربعات' },
                    { id: 'blank', label: 'أبيض' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`btn btn-sm ${nb.paper_style === p.id ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ flex: 1 }}
                      onClick={() => saveNotebook({ paper_style: p.id as any })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">شكل العناوين</label>
                <select
                  className="select"
                  value={nb.heading_style}
                  onChange={(e) => saveNotebook({ heading_style: e.target.value as any })}
                >
                  <option value="ribbon">شريط ذهبي</option>
                  <option value="badge">شارة متقطّعة</option>
                  <option value="underline">تسطير أنيق</option>
                </select>
              </div>

              <div>
                <label className="label">حجم الخط ({nb.font_size}px)</label>
                <input
                  type="range"
                  min={16}
                  max={28}
                  value={nb.font_size}
                  onChange={(e) => saveNotebook({ font_size: Number(e.target.value) })}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginTop: 12, alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>لون القلم:</span>
                {PEN_COLORS.map((p) => (
                  <button
                    key={p.color}
                    type="button"
                    title={p.name}
                    onClick={() => saveNotebook({ pen_color: p.color })}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: p.color,
                      border: nb.pen_color === p.color ? '3px solid var(--accent-primary)' : '2px solid #fff',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>لون التظليل:</span>
                {HIGHLIGHT_COLORS.map((h) => (
                  <button
                    key={h.color}
                    type="button"
                    title={h.name}
                    onClick={() => saveNotebook({ highlight_color: h.color })}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 6,
                      background: h.color,
                      border: nb.highlight_color === h.color ? '3px solid #0B1530' : '1px solid #94a3b8',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>ملصقات الكشكول:</span>
                {NOTEBOOK_STICKERS.map((s) => {
                  const normalized = (nb.stickers || []).map(resolveStickerKey);
                  const active = normalized.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      title={s.label}
                      className={`btn btn-sm ${active ? 'btn-primary' : 'btn-ghost'}`}
                      style={{ padding: '4px 8px' }}
                      onClick={() => toggleSticker(s.id)}
                    >
                      <AppIcon name={s.id} size={15} color={active ? '#0B1530' : s.color} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Save / Load Templates */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-subtle)', alignItems: 'center' }}>
              <input
                className="input"
                style={{ maxWidth: 210, padding: '0.4rem 0.7rem' }}
                placeholder="اسم قالبك (مثل: كشكول الجبر)"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
              />
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleSaveTemplate}>
                <BookmarkPlus size={14} /> حفظ كقالب
              </button>
              {templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => saveNotebook(t.config)}
                >
                  تطبيق: {t.name}
                </button>
              ))}
            </div>
          </section>

          {/* Actual Printable Handwritten Notebook Pages */}
          <section aria-label="صفحات الكشكول الذكي">
            {activePages.map((page, idx) => (
              <article
                key={page.id}
                className={`notebook-sheet paper-${nb.paper_style} ${activeFont.cls}`}
                style={{ color: nb.pen_color, fontSize: `${nb.font_size}px`, lineHeight: 1.8 }}
              >
                <div className="notebook-margin-line" />
                <div className="notebook-holes">
                  <span className="notebook-hole" />
                  <span className="notebook-hole" />
                  <span className="notebook-hole" />
                  <span className="notebook-hole" />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                  <h2
                    className={`nb-heading-${nb.heading_style}`}
                    style={{ margin: 0, background: nb.highlight_color, color: '#0B1530', fontSize: '1.15em' }}
                  >
                    {page.heading}
                  </h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'Cairo, sans-serif', fontSize: '0.78rem', color: '#475569' }}>
                    {idx === 0 && nb.stickers.length > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {nb.stickers.map((raw, sIdx) => {
                          const key = resolveStickerKey(raw);
                          const meta = NOTEBOOK_STICKERS.find((x) => x.id === key);
                          return <AppIcon key={`${key}-${sIdx}`} name={key} size={18} color={meta?.color || '#D97706'} />;
                        })}
                      </span>
                    )}
                    <span>صفحة {page.pageNumber} · {lesson.subject}</span>
                  </div>
                </div>

                {page.blocks.map((block) => {
                  if (block.type === 'ai_explanation') {
                    return (
                      <div key={block.id} className="nb-ai-addition" style={{ fontFamily: 'Cairo, sans-serif', fontSize: '0.86em' }}>
                        <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                          <Sparkles size={15} /> {block.label || 'إضافة تعليمية مبسّطة (مميّزة عن نص المدرس)'}
                        </div>
                        <div>{block.text}</div>
                      </div>
                    );
                  }
                  if (block.type === 'equation') {
                    return (
                      <div key={block.id} className="nb-equation-box" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Calculator size={18} color="#2997FF" style={{ flexShrink: 0 }} />
                        <span><BidiMathText text={block.text} /></span>
                      </div>
                    );
                  }
                  return (
                    <p key={block.id} style={{ margin: '0.45rem 0' }}>
                      • <BidiMathText text={block.text} />
                    </p>
                  );
                })}

                {/* Student Personal Notes on Page 1 */}
                {idx === 0 && (nb.personal_notes || []).length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    {(nb.personal_notes || []).map((note) => (
                      <div key={note.id} className="nb-personal-note" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <StickyNote size={15} color="#B45309" />
                          ملاحظتي: {note.text}
                        </span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm no-print"
                          style={{ color: '#92400e', padding: '2px 6px' }}
                          onClick={() => removePersonalNote(note.id)}
                          title="حذف الملاحظة"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </section>

          {/* Add Personal Note Bar */}
          <section className="card no-print">
            <label className="label">أضف ملاحظة شخصية داخل كشكولك (تُحفظ تلقائيًا في حسابك)</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="مثال: مهم جدًا في الامتحان — لازم أراجع خطوة القسمة!"
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
              />
              <button type="button" className="btn btn-primary" onClick={addPersonalNote}>
                <Plus size={16} /> إضافة ملاحظة
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: INTERACTIVE QUIZ ENGINE */}
      {tab === 'quiz' && (
        <section className="card">
          {!quiz ? (
            <p style={{ color: 'var(--text-muted)' }}>لا يوجد اختبار منشور لهذا الدرس بعد.</p>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                <div>
                  <h2 style={{ margin: 0 }}>{quiz.title}</h2>
                  <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                    جاوب على الأسئلة وشوف تفاعل شخصيتك المرافقة ونقاط الخبرة اللي هتكسبها!
                  </p>
                </div>
                {quizResult && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setQuizResult(null);
                      setAnswers({});
                      triggerReaction('encouragement', 'برافو على الإصرار! يلا نجرب تاني ونكسب شارة صائد الأخطاء!');
                    }}
                  >
                    <RotateCcw size={15} /> محاولة جديدة لتحسين النتيجة
                  </button>
                )}
              </div>

              {/* Result Summary Banner */}
              {quizResult && (
                <div
                  className="card card-gold"
                  style={{
                    marginBottom: 18,
                    background: 'linear-gradient(135deg, rgba(34,197,94,0.16), rgba(41,151,255,0.16))',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.35rem' }}>
                        نتيجتك: {quizResult.score} من {quizResult.max_score} ({quizResult.percentage}%)
                      </h3>
                      <p style={{ margin: '6px 0 0', color: 'var(--gold-400)', fontWeight: 700 }}>
                        {quizResult.companion_reaction?.message_ar}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-gold">+{quizResult.xp_awarded} XP</span>
                      <span className="badge badge-green">المستوى {quizResult.level}</span>
                    </div>
                  </div>
                  {quizResult.weak_topics?.length > 0 && (
                    <div style={{ marginTop: 10, fontSize: '0.88rem' }}>
                      <strong>مواضيع مقترح مراجعتها في الكشكول:</strong>{' '}
                      {quizResult.weak_topics.map((t: string) => (
                        <span key={t} className="badge badge-warn" style={{ marginInlineStart: 6 }}>{t}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Questions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {quiz.questions.map((q: QuizQuestion, idx: number) => {
                  const graded = quizResult?.breakdown?.find((b: any) => b.question_id === q.id);
                  return (
                    <div
                      key={q.id}
                      style={{
                        background: 'var(--bg-elevated)',
                        border: `1.5px solid ${
                          graded ? (graded.is_correct ? '#22c55e' : '#f59e0b') : 'var(--border-subtle)'
                        }`,
                        borderRadius: 14,
                        padding: '1rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
                        <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                          {idx + 1}. <BidiMathText text={q.prompt} />
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '3px 7px' }}
                            onClick={() => speakText(q.prompt)}
                            title="اقرأ السؤال بصوت واضح"
                          >
                            <Volume2 size={14} />
                          </button>
                          {q.hint && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: '3px 7px' }}
                              onClick={() => {
                                setShownHints({ ...shownHints, [q.id]: !shownHints[q.id] });
                                triggerReaction('hint', `تلميح للسؤال ${idx + 1}: ${q.hint}`);
                              }}
                            >
                              <Lightbulb size={14} /> تلميح
                            </button>
                          )}
                        </div>
                      </div>

                      {shownHints[q.id] && q.hint && (
                        <div className="badge badge-gold" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0.5rem 0.8rem', borderRadius: 10, marginBottom: 10 }}>
                          <Lightbulb size={15} /> تلميح: {q.hint}
                        </div>
                      )}

                      {q.question_type === 'mcq' || q.question_type === 'true_false' ? (
                        <div className="grid-2">
                          {q.options.map((opt) => {
                            const selected = answers[q.id] === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={Boolean(quizResult)}
                                onClick={() => setAnswers({ ...answers, [q.id]: opt })}
                                className={`btn ${selected ? 'btn-primary' : 'btn-ghost'}`}
                                style={{ justifyContent: 'flex-start', textAlign: 'start' }}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          className="input"
                          disabled={Boolean(quizResult)}
                          placeholder="اكتب إجابتك هنا..."
                          value={answers[q.id] || ''}
                          onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                        />
                      )}

                      {graded && (
                        <div style={{ marginTop: 10, fontSize: '0.88rem', lineHeight: 1.6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: graded.is_correct ? '#4ade80' : '#fbbf24' }}>
                            {graded.is_correct ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                            {graded.is_correct
                              ? 'إجابة صحيحة! برافو عليك!'
                              : `قربت! الإجابة الدقيقة هي: ${graded.correct_answer}`}
                          </div>
                          {graded.explanation && (
                            <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{graded.explanation}</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!quizResult && (
                <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-start' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    disabled={submittingQuiz}
                    onClick={handleSubmitQuiz}
                  >
                    {submittingQuiz ? 'جاري التصحيح...' : 'تسليم الإجابات وعرض النتيجة'}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: SUMMARY & FLASHCARDS */}
      {tab === 'flashcards' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card">
            <h2 style={{ marginTop: 0 }}>ملخص الدرس السريع</h2>
            <p style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-line', lineHeight: 1.8 }}>
              {lesson.summary_detailed || lesson.summary_short}
            </p>
          </section>

          <section className="card">
            <h2 style={{ marginTop: 0 }}>بطاقات المراجعة التفاعلية (اضغط لقلب البطاقة)</h2>
            <div className="grid-2">
              {(lesson.flashcards || []).map((fc: any) => {
                const isFlipped = Boolean(flipped[fc.id]);
                const st = cardStatus[fc.id];
                return (
                  <div
                    key={fc.id}
                    className="card"
                    style={{
                      background: isFlipped ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                      borderColor: st === 'known' ? '#22c55e' : st === 'review' ? '#f59e0b' : 'var(--border-accent)',
                      cursor: 'pointer',
                    }}
                    onClick={() => setFlipped({ ...flipped, [fc.id]: !isFlipped })}
                  >
                    <span className="badge badge-gold">{isFlipped ? 'الإجابة' : 'السؤال'} · {fc.topic}</span>
                    <div style={{ margin: '0.85rem 0', fontSize: '1.02rem', fontWeight: 700, whiteSpace: 'pre-line', minHeight: 70 }}>
                      {isFlipped ? fc.back : fc.front}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`btn btn-sm ${st === 'known' ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setCardStatus({ ...cardStatus, [fc.id]: 'known' })}
                      >
                        <CheckCircle2 size={14} /> فهمتها
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${st === 'review' ? 'btn-secondary' : 'btn-ghost'}`}
                        onClick={() => setCardStatus({ ...cardStatus, [fc.id]: 'review' })}
                      >
                        <RotateCcw size={14} /> أحتاج مراجعتها
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
