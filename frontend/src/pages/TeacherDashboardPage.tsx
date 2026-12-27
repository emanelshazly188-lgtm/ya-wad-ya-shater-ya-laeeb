import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Upload,
  FileCheck2,
  Sparkles,
  Send,
  BarChart3,
  Copy,
  Check,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { STAGE_OPTIONS, SUBJECT_LIST } from '../constants/catalog';
import type { TeacherProfile } from '../types';

export function TeacherDashboardPage() {
  const { user, profile } = useAuth();
  const tp = profile as TeacherProfile | null;

  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>('');
  const [activePanel, setActivePanel] = useState<'studio' | 'results'>('studio');

  // Create classroom form
  const [showNewClass, setShowNewClass] = useState(false);
  const [cName, setCName] = useState('');
  const [cSubject, setCSubject] = useState(tp?.primary_subject || 'الرياضيات');
  const [cStage, setCStage] = useState('preparatory');
  const [cGrade, setCGrade] = useState('الصف الأول الإعدادي');
  const [cDesc, setCDesc] = useState('');

  // Upload lesson form
  const [lTitle, setLTitle] = useState('');
  const [lUnit, setLUnit] = useState('الوحدة الأولى');
  const [lFile, setLFile] = useState<File | null>(null);
  const [lManualText, setLManualText] = useState('');
  const [uploading, setUploading] = useState(false);

  // Active Lesson Studio (OCR Review -> AI Generate -> Approve & Publish)
  const [activeLesson, setActiveLesson] = useState<any>(null);
  const [activeMaterial, setActiveMaterial] = useState<any>(null);
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [ocrDraft, setOcrDraft] = useState('');
  const [busyStep, setBusyStep] = useState('');

  // Classroom student results
  const [resultsData, setResultsData] = useState<any>(null);
  const [copiedId, setCopiedId] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadClassrooms = useCallback(async () => {
    try {
      const data = await apiRequest<{ classrooms: any[] }>('/api/classrooms');
      setClassrooms(data.classrooms || []);
      if (!selectedClassroomId && data.classrooms?.length > 0) {
        setSelectedClassroomId(data.classrooms[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }, [selectedClassroomId]);

  useEffect(() => {
    loadClassrooms();
  }, [loadClassrooms]);

  const loadResults = useCallback(async (cid: string) => {
    if (!cid) return;
    try {
      const data = await apiRequest<any>(`/api/classrooms/${cid}/results`);
      setResultsData(data);
    } catch {
      setResultsData(null);
    }
  }, []);

  useEffect(() => {
    if (selectedClassroomId && activePanel === 'results') {
      loadResults(selectedClassroomId);
    }
  }, [selectedClassroomId, activePanel, loadResults]);

  async function handleCreateClassroom(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiRequest<{ classroom: any }>('/api/classrooms', {
        method: 'POST',
        body: { name: cName, subject: cSubject, stage: cStage, grade: cGrade, description: cDesc },
      });
      setCName('');
      setCDesc('');
      setShowNewClass(false);
      setSelectedClassroomId(res.classroom.id);
      setStatusMsg(`تم إنشاء فصل «${res.classroom.name}» بنجاح! كود الانضمام للطلاب: ${res.classroom.join_code}`);
      await loadClassrooms();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleUploadLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClassroomId) {
      setErrorMsg('يرجى إنشاء فصل أو اختياره أولًا.');
      return;
    }
    setUploading(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const form = new FormData();
      form.append('classroom_id', selectedClassroomId);
      form.append('title', lTitle);
      form.append('unit_name', lUnit);
      if (lFile) form.append('file', lFile);
      if (lManualText.trim()) form.append('manual_text', lManualText.trim());

      const res = await apiRequest<any>('/api/materials/upload', {
        method: 'POST',
        formData: form,
      });
      setActiveLesson(res.lesson);
      setActiveMaterial(res.material);
      setActiveQuiz(null);
      setOcrDraft(res.material.extracted_text_reviewed || res.material.extracted_text_raw || '');
      setLTitle('');
      setLFile(null);
      setLManualText('');
      setStatusMsg('تم رفع الملف واستخراج النص! راجع النص بالأسفل قبل توليد الكشكول والأسئلة.');
      await loadClassrooms();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function openLessonInStudio(lessonId: string) {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await apiRequest<any>(`/api/materials/lessons/${lessonId}`);
      setActiveLesson(res.lesson);
      setActiveMaterial(res.material);
      setActiveQuiz(res.quiz);
      setOcrDraft(res.material?.extracted_text_reviewed || res.material?.extracted_text_raw || '');
      setActivePanel('studio');
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveOcrReview() {
    if (!activeLesson) return;
    setBusyStep('ocr');
    setErrorMsg('');
    try {
      const res = await apiRequest<any>(`/api/materials/lessons/${activeLesson.id}/ocr-review`, {
        method: 'PUT',
        body: { extracted_text_reviewed: ocrDraft },
      });
      setActiveMaterial({ ...activeMaterial, ocr_status: 'reviewed', uncertain_spans: [] });
      setStatusMsg(res.message);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusyStep('');
    }
  }

  async function handleGenerateAi() {
    if (!activeLesson) return;
    setBusyStep('generate');
    setErrorMsg('');
    try {
      const res = await apiRequest<any>(`/api/materials/lessons/${activeLesson.id}/generate`, {
        method: 'POST',
        body: { reviewed_text: ocrDraft },
      });
      setActiveLesson({
        ...activeLesson,
        status: 'reviewed',
        ai_mode: res.ai_mode,
        summary_short: res.summary_short,
        faithful_pages: res.faithful_pages,
        personalized_pages: res.personalized_pages,
      });
      setActiveQuiz(res.quiz);
      setStatusMsg(res.message);
      await loadClassrooms();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusyStep('');
    }
  }

  async function handlePublishLesson() {
    if (!activeLesson) return;
    setBusyStep('publish');
    setErrorMsg('');
    try {
      const res = await apiRequest<any>(`/api/materials/lessons/${activeLesson.id}/publish`, {
        method: 'POST',
      });
      setActiveLesson({ ...activeLesson, status: 'published' });
      setStatusMsg(`${res.message} (تم إشعار ${res.notified_students} طالب)`);
      await loadClassrooms();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusyStep('');
    }
  }

  const selectedClassroom = classrooms.find((c) => c.id === selectedClassroomId);

  return (
    <main className="app-container" style={{ paddingBottom: '5rem' }}>
      {/* Teacher Header */}
      <section className="card card-gold" style={{ marginBottom: '1.15rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="badge badge-gold">لوحة تحكم المدرس — Teacher Studio</span>
            <h1 style={{ margin: '0.35rem 0 0.2rem', fontSize: '1.55rem' }}>مرحبًا {user?.full_name}</h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              المسار السريع: أنشئ فصل ← ارفع السبورة أو الملف ← راجع نص OCR ← ولّد الكشكول والأسئلة ← اعتمد وانشر لطلابك.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className={`btn btn-sm ${activePanel === 'studio' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActivePanel('studio')}
            >
              <BookOpen size={15} /> استوديو الدروس والكشكول
            </button>
            <button
              className={`btn btn-sm ${activePanel === 'results' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActivePanel('results')}
            >
              <BarChart3 size={15} /> نتائج الطلاب والأداء
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowNewClass(!showNewClass)}>
              <Plus size={15} /> فصل جديد
            </button>
          </div>
        </div>
      </section>

      {errorMsg && <div className="badge badge-danger" style={{ display: 'block', padding: 12, borderRadius: 10, marginBottom: 12 }}>{errorMsg}</div>}
      {statusMsg && <div className="badge badge-green" style={{ display: 'block', padding: 12, borderRadius: 10, marginBottom: 12 }}>{statusMsg}</div>}

      {/* Create Classroom Drawer */}
      {showNewClass && (
        <form onSubmit={handleCreateClassroom} className="card" style={{ marginBottom: '1.15rem', borderColor: 'var(--accent-secondary)' }}>
          <h3 style={{ marginTop: 0 }}>إنشاء فصل دراسي جديد</h3>
          <div className="grid-4">
            <div>
              <label className="label">اسم الفصل</label>
              <input className="input" required placeholder="مثال: أبطال العلوم 2 إعدادي" value={cName} onChange={(e) => setCName(e.target.value)} />
            </div>
            <div>
              <label className="label">المادة</label>
              <select className="select" value={cSubject} onChange={(e) => setCSubject(e.target.value)}>
                {SUBJECT_LIST.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label">المرحلة</label>
              <select
                className="select"
                value={cStage}
                onChange={(e) => {
                  setCStage(e.target.value);
                  const st = STAGE_OPTIONS.find((x) => x.id === e.target.value);
                  if (st) setCGrade(st.grades[0]);
                }}
              >
                {STAGE_OPTIONS.map((st) => <option key={st.id} value={st.id}>{st.label_ar}</option>)}
              </select>
            </div>
            <div>
              <label className="label">الصف</label>
              <select className="select" value={cGrade} onChange={(e) => setCGrade(e.target.value)}>
                {(STAGE_OPTIONS.find((x) => x.id === cStage)?.grades || []).map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ marginTop: 10, display: 'flex', gap: 10, alignItems: 'center' }}>
            <input className="input" placeholder="وصف مختصر للفصل (اختياري)" value={cDesc} onChange={(e) => setCDesc(e.target.value)} />
            <button className="btn btn-primary" type="submit">إنشاء وتوليد كود الانضمام</button>
          </div>
        </form>
      )}

      {/* Classroom Selector Bar */}
      <section style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: '1.15rem' }}>
        {classrooms.map((c) => {
          const active = c.id === selectedClassroomId;
          return (
            <div
              key={c.id}
              onClick={() => setSelectedClassroomId(c.id)}
              className="card"
              style={{
                cursor: 'pointer',
                padding: '0.85rem 1.1rem',
                minWidth: 220,
                borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                background: active ? 'var(--bg-elevated)' : 'var(--bg-card)',
              }}
            >
              <div style={{ fontWeight: 800 }}>{c.name}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '3px 0 6px' }}>
                {c.subject} · {c.grade}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="badge badge-gold" dir="ltr">كود: {c.join_code}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '2px 6px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard?.writeText(c.join_code);
                    setCopiedId(c.id);
                    setTimeout(() => setCopiedId(''), 1500);
                  }}
                >
                  {copiedId === c.id ? <Check size={13} /> : <Copy size={13} />}
                </button>
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 6 }}>
                {c.student_count} طالب · {c.lesson_count} درس ({c.published_count} منشور)
              </div>
            </div>
          );
        })}
      </section>

      {/* PANEL A: LESSON UPLOAD, OCR REVIEW & PUBLISH STUDIO */}
      {activePanel === 'studio' && selectedClassroom && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* Left Column: Upload New Whiteboard / File + Existing Classroom Lessons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <form onSubmit={handleUploadLesson} className="card">
              <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Upload size={19} color="#F5B82E" />
                رفع درس جديد (صورة سبورة / PDF / ملف نصي)
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <label className="label">عنوان الدرس</label>
                  <input
                    className="input"
                    required
                    placeholder="مثال: قانون نيوتن الأول أو جمع الكسور"
                    value={lTitle}
                    onChange={(e) => setLTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">الوحدة الدراسية</label>
                  <input className="input" value={lUnit} onChange={(e) => setLUnit(e.target.value)} />
                </div>
                <div>
                  <label className="label">اختر ملفًا (PNG / JPG / PDF / TXT / DOCX / PPTX)</label>
                  <input
                    type="file"
                    className="input"
                    accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md,.docx,.pptx"
                    onChange={(e) => setLFile(e.target.files?.[0] || null)}
                  />
                </div>
                <div>
                  <label className="label">أو اكتب / الصق نص السبورة مباشرة (يدعم العربية والإنجليزية والمعادلات)</label>
                  <textarea
                    className="textarea"
                    rows={4}
                    placeholder="# عنوان رئيسي&#10;- نقطة أولى&#10;مثال: 2س + 5 = 15"
                    value={lManualText}
                    onChange={(e) => setLManualText(e.target.value)}
                  />
                </div>
                <button className="btn btn-primary" disabled={uploading} type="submit">
                  <Upload size={16} />
                  {uploading ? 'جاري الاستخراج والـ OCR...' : 'رفع واستخراج النص للمراجعة'}
                </button>
              </div>
            </form>

            <section className="card">
              <h3 style={{ marginTop: 0 }}>دروس فصل «{selectedClassroom.name}»</h3>
              {selectedClassroom.lessons?.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>لا توجد دروس بعد — ارفع أول درس بالأعلى.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selectedClassroom.lessons.map((l: any) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => openLessonInStudio(l.id)}
                      className="btn btn-ghost"
                      style={{
                        justifyContent: 'space-between',
                        borderColor: activeLesson?.id === l.id ? 'var(--accent-primary)' : undefined,
                      }}
                    >
                      <span>{l.title}</span>
                      <span className={`badge ${l.status === 'published' ? 'badge-green' : l.status === 'reviewed' ? 'badge-gold' : 'badge-warn'}`}>
                        {l.status === 'published' ? 'منشور' : l.status === 'reviewed' ? 'جاهز للنشر' : 'مسودة OCR'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: OCR Review -> AI Generate -> Approve & Publish */}
          <section className="card card-gold">
            {!activeLesson ? (
              <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-secondary)' }}>
                <Sparkles size={36} color="#F5B82E" style={{ marginBottom: 8 }} />
                <h3 style={{ marginTop: 0 }}>استوديو مراجعة OCR وتوليد الكشكول الذكي</h3>
                <p style={{ margin: 0 }}>
                  ارفع صورة سبورة أو ملفًا من القائمة الجانبية، أو اضغط على أي درس حالي لمراجعته وتوليد كشكوله وأسئلته
                  ونشره للطلاب.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <h3 style={{ margin: 0 }}>{activeLesson.title}</h3>
                  <span className={`badge ${activeLesson.status === 'published' ? 'badge-green' : 'badge-gold'}`}>
                    الحالة: {activeLesson.status === 'published' ? 'منشور للطلاب' : activeLesson.status === 'reviewed' ? 'تم التوليد — بانتظار النشر' : 'مراجعة OCR'}
                  </span>
                </div>

                {/* Step 1: OCR Review */}
                <div>
                  <label className="label">
                    الخطوة 1: مراجعة النص المستخرج قبل التوليد (مصدر الاستخراج: {activeMaterial?.ocr_provider || 'نص مباشر'})
                  </label>

                  {activeMaterial?.uncertain_spans?.length > 0 && (
                    <div className="badge badge-warn" style={{ display: 'block', padding: '0.6rem 0.85rem', borderRadius: 10, marginBottom: 8, lineHeight: 1.55 }}>
                      <AlertTriangle size={15} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
                      تنبيه دقة OCR: {activeMaterial.uncertain_spans[0].reason}
                    </div>
                  )}

                  <textarea
                    className="textarea"
                    rows={7}
                    value={ocrDraft}
                    onChange={(e) => setOcrDraft(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busyStep === 'ocr'}
                      onClick={handleSaveOcrReview}
                    >
                      <FileCheck2 size={15} /> {busyStep === 'ocr' ? 'جاري الحفظ...' : 'حفظ المراجعة'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyStep === 'generate'}
                      onClick={handleGenerateAi}
                    >
                      <Sparkles size={15} /> {busyStep === 'generate' ? 'جاري التوليد...' : 'الخطوة 2: توليد الكشكول والأسئلة بالـ AI'}
                    </button>
                  </div>
                </div>

                {/* Step 2 Preview: Generated Notebook & Questions */}
                {activeLesson.faithful_pages?.length > 0 && (
                  <div style={{ paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong>معاينة المحتوى المولّد قبل النشر:</strong>
                      <span className={`badge ${activeLesson.ai_mode === 'development_mock' ? 'badge-warn' : 'badge-green'}`}>
                        {activeLesson.ai_mode === 'development_mock' ? 'وضع التطوير المحلي' : activeLesson.ai_mode}
                      </span>
                    </div>
                    <div style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12, fontSize: '0.88rem', marginBottom: 10 }}>
                      <div><strong>الملخص:</strong> {activeLesson.summary_short}</div>
                      <div style={{ marginTop: 6 }}>
                        <strong>عدد صفحات الكشكول:</strong> {activeLesson.faithful_pages.length} صفحة (نسخة مطابقة + نسخة تعليمية)
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <strong>عدد أسئلة الاختبار التفاعلي:</strong> {activeQuiz?.questions?.length || 0} أسئلة
                      </div>
                    </div>

                    {activeQuiz?.questions?.length > 0 && (
                      <div style={{ maxHeight: 200, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                        {activeQuiz.questions.map((q: any, i: number) => (
                          <div key={q.id} style={{ background: 'var(--bg-surface)', padding: '0.55rem 0.75rem', borderRadius: 8, fontSize: '0.83rem' }}>
                            <strong>س{i + 1}:</strong> {q.prompt}
                            <div style={{ color: '#4ade80' }}>الإجابة المعتمدة: {q.correct_answer}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      className="btn btn-primary btn-lg"
                      style={{ width: '100%' }}
                      disabled={busyStep === 'publish'}
                      onClick={handlePublishLesson}
                    >
                      <Send size={18} />
                      {busyStep === 'publish'
                        ? 'جاري النشر...'
                        : activeLesson.status === 'published'
                          ? 'إعادة اعتماد وتحديث النشر للطلاب'
                          : 'الخطوة 3: اعتماد ونشر الدرس والاختبار للطلاب'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PANEL B: STUDENT RESULTS & CLASS ANALYTICS */}
      {activePanel === 'results' && selectedClassroom && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>نتائج طلاب فصل «{selectedClassroom.name}»</h2>
          {!resultsData ? (
            <p style={{ color: 'var(--text-muted)' }}>جاري تحميل النتائج...</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="grid-3">
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>عدد الطلاب المنضمين</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--accent-primary)' }}>{resultsData.students.length}</div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>إجمالي الاختبارات المحلولة</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--accent-secondary)' }}>{resultsData.submissions.length}</div>
                </div>
                <div className="card" style={{ background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>نقاط تحتاج مراجعة للفصل</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 700, marginTop: 6 }}>
                    {resultsData.common_weak_topics.length === 0
                      ? 'أداء ممتاز — لا توجد أخطاء متكررة!'
                      : resultsData.common_weak_topics.slice(0, 2).map((x: any) => `${x.topic} (${x.count})`).join(' · ')}
                  </div>
                </div>
              </div>

              <div>
                <h3>أحدث تسليمات الاختبارات</h3>
                {resultsData.submissions.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>لم يسلّم أي طالب اختبارًا بعد في هذا الفصل.</p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'start' }}>
                          <th style={{ padding: 10 }}>الطالب</th>
                          <th style={{ padding: 10 }}>الدرس</th>
                          <th style={{ padding: 10 }}>الدرجة</th>
                          <th style={{ padding: 10 }}>النسبة</th>
                          <th style={{ padding: 10 }}>نقاط للمراجعة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resultsData.submissions.map((s: any) => (
                          <tr key={s.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                            <td style={{ padding: 10, fontWeight: 700 }}>{s.student_name}</td>
                            <td style={{ padding: 10 }}>{s.lesson_title}</td>
                            <td style={{ padding: 10 }}>{s.score} / {s.max_score}</td>
                            <td style={{ padding: 10 }}>
                              <span className={`badge ${s.percentage >= 80 ? 'badge-green' : s.percentage >= 50 ? 'badge-gold' : 'badge-warn'}`}>
                                {s.percentage}%
                              </span>
                            </td>
                            <td style={{ padding: 10, color: 'var(--text-secondary)' }}>
                              {s.weak_topics.length > 0 ? s.weak_topics.join('، ') : 'متقن بالكامل'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
