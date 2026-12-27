import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Upload,
  FileCheck2,
  Sparkles,
  Send,
  Copy,
  Check,
  AlertTriangle,
  BookOpen,
  Layers,
  Users,
  Video,
  FileText,
  FileCheck,
  ClipboardList,
  Link2,
  Trash2,
  Eye,
  EyeOff,
  FolderPlus,
  ExternalLink,
  Image as ImageIcon,
  Mic,
  FileSpreadsheet,
  NotebookPen,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest, getStoredToken } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { STAGE_OPTIONS, SUBJECT_LIST } from '../constants/catalog';
import { AddContentModal } from '../components/AddContentModal';
import type { TeacherProfile } from '../types';

const TYPE_META: Record<string, { label: string; icon: any; color: string }> = {
  video: { label: 'فيديو شرح', icon: Video, color: '#2997FF' },
  exam: { label: 'امتحان إلكتروني', icon: FileCheck, color: '#F5B82E' },
  pdf: { label: 'ملف PDF', icon: FileText, color: '#EF4444' },
  external_link: { label: 'رابط خارجي', icon: Link2, color: '#8B5CF6' },
  assignment: { label: 'واجب', icon: ClipboardList, color: '#10B981' },
  pdf_exam: { label: 'امتحان PDF', icon: FileSpreadsheet, color: '#F97316' },
  image: { label: 'صورة توضيحية', icon: ImageIcon, color: '#06B6D4' },
  audio: { label: 'تسجيل صوتي', icon: Mic, color: '#EC4899' },
};

const VISIBILITY_LABELS: Record<string, string> = {
  all_students: 'متاح لجميع الطلاب',
  classroom: 'متاح للفصل الحالي',
  group: 'لمجموعة محددة',
};

const STORAGE_LABELS: Record<string, string> = {
  file_storage: 'تخزين ملفات (Storage)',
  external_url: 'رابط في قاعدة البيانات',
  database_exam: 'امتحان في قاعدة البيانات',
};

export function TeacherDashboardPage() {
  const { user, profile } = useAuth();
  const tp = profile as TeacherProfile | null;

  // Main 3 LMS Sections
  const [mainTab, setMainTab] = useState<'subjects' | 'content' | 'students'>('content');
  const [contentFilter, setContentFilter] = useState<'all' | 'videos' | 'exams' | 'files' | 'assignments' | 'links' | 'notebook'>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>('');
  const [cmsData, setCmsData] = useState<any>(null);
  const [resultsData, setResultsData] = useState<any>(null);

  // Create classroom form
  const [cName, setCName] = useState('');
  const [cSubject, setCSubject] = useState(tp?.primary_subject || 'الرياضيات');
  const [cStage, setCStage] = useState('preparatory');
  const [cGrade, setCGrade] = useState('الصف الأول الإعدادي');
  const [cDesc, setCDesc] = useState('');

  // Dynamic Unit & Group forms
  const [unitTitle, setUnitTitle] = useState('');
  const [unitDesc, setUnitDesc] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupMembers, setGroupMembers] = useState<string[]>([]);

  // Whiteboard / OCR Smart Notebook Studio state
  const [lTitle, setLTitle] = useState('');
  const [lUnit, setLUnit] = useState('الوحدة الأولى');
  const [lFile, setLFile] = useState<File | null>(null);
  const [lManualText, setLManualText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [activeLesson, setActiveLesson] = useState<any>(null);
  const [activeMaterial, setActiveMaterial] = useState<any>(null);
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [ocrDraft, setOcrDraft] = useState('');
  const [busyStep, setBusyStep] = useState('');

  // Assignment grading draft state
  const [gradeInputs, setGradeInputs] = useState<Record<string, { grade: string; feedback: string }>>({});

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

  const loadCmsAndResults = useCallback(async (cid: string) => {
    if (!cid) return;
    try {
      const [struct, res] = await Promise.all([
        apiRequest<any>(`/api/cms/classrooms/${cid}/structure`),
        apiRequest<any>(`/api/classrooms/${cid}/results`),
      ]);
      setCmsData(struct);
      setResultsData(res);
    } catch {
      // handled cleanly
    }
  }, []);

  useEffect(() => {
    loadClassrooms();
  }, [loadClassrooms]);

  useEffect(() => {
    if (selectedClassroomId) {
      loadCmsAndResults(selectedClassroomId);
    }
  }, [selectedClassroomId, loadCmsAndResults]);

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
      setSelectedClassroomId(res.classroom.id);
      setStatusMsg(`تم إنشاء فصل «${res.classroom.name}» بنجاح! كود الانضمام للطلاب: ${res.classroom.join_code}`);
      await loadClassrooms();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleCreateUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClassroomId || !unitTitle.trim()) return;
    setErrorMsg('');
    try {
      await apiRequest(`/api/cms/classrooms/${selectedClassroomId}/units`, {
        method: 'POST',
        body: { title: unitTitle.trim(), description: unitDesc.trim() },
      });
      setUnitTitle('');
      setUnitDesc('');
      setStatusMsg('تمت إضافة الوحدة الدراسية الجديدة بنجاح.');
      await loadCmsAndResults(selectedClassroomId);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClassroomId || !groupName.trim()) return;
    setErrorMsg('');
    try {
      await apiRequest(`/api/cms/classrooms/${selectedClassroomId}/groups`, {
        method: 'POST',
        body: { name: groupName.trim(), description: groupDesc.trim(), member_ids: groupMembers },
      });
      setGroupName('');
      setGroupDesc('');
      setGroupMembers([]);
      setStatusMsg('تم إنشاء مجموعة الطلاب بنجاح ويمكن الآن توجيه المحتوى لها.');
      await loadCmsAndResults(selectedClassroomId);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function toggleItemPublish(item: any) {
    const nextStatus = item.status === 'published' ? 'draft' : 'published';
    try {
      await apiRequest(`/api/cms/items/${item.id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      setStatusMsg(nextStatus === 'published' ? `تم نشر «${item.title}» للطلاب.` : `تم تحويل «${item.title}» إلى مسودة (Draft).`);
      await loadCmsAndResults(selectedClassroomId);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function deleteCmsItem(itemId: string) {
    if (!window.confirm('هل تريد حذف هذا المحتوى نهائيًا؟')) return;
    try {
      await apiRequest(`/api/cms/items/${itemId}`, { method: 'DELETE' });
      setStatusMsg('تم حذف المحتوى بنجاح.');
      await loadCmsAndResults(selectedClassroomId);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleGradeSubmission(submissionId: string, maxGrade: number) {
    const entry = gradeInputs[submissionId];
    if (!entry || entry.grade === '') return;
    try {
      await apiRequest(`/api/cms/assignments/submissions/${submissionId}/grade`, {
        method: 'PUT',
        body: { grade: Number(entry.grade), teacher_feedback: entry.feedback || '' },
      });
      setStatusMsg(`تم حفظ الدرجة (${entry.grade}/${maxGrade}) وإشعار الطالب بنجاح.`);
      await loadCmsAndResults(selectedClassroomId);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  // Smart Notebook OCR Studio handlers
  async function handleUploadLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClassroomId) return;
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

      const res = await apiRequest<any>('/api/materials/upload', { method: 'POST', formData: form });
      setActiveLesson(res.lesson);
      setActiveMaterial(res.material);
      setActiveQuiz(null);
      setOcrDraft(res.material.extracted_text_reviewed || res.material.extracted_text_raw || '');
      setLTitle('');
      setLFile(null);
      setLManualText('');
      setStatusMsg('تم رفع السبورة/الملف واستخراج النص! راجعه بالأسفل ثم ولّد الكشكول الذكي.');
      await loadClassrooms();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function openLessonInStudio(lessonId: string) {
    try {
      const res = await apiRequest<any>(`/api/materials/lessons/${lessonId}`);
      setActiveLesson(res.lesson);
      setActiveMaterial(res.material);
      setActiveQuiz(res.quiz);
      setOcrDraft(res.material?.extracted_text_reviewed || res.material?.extracted_text_raw || '');
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveOcrReview() {
    if (!activeLesson) return;
    setBusyStep('ocr');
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
    try {
      const res = await apiRequest<any>(`/api/materials/lessons/${activeLesson.id}/publish`, { method: 'POST' });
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
  const allCmsItems: any[] = cmsData?.items || [];
  const filteredCmsItems = allCmsItems.filter((item) => {
    if (contentFilter === 'all') return true;
    if (contentFilter === 'videos') return item.content_type === 'video';
    if (contentFilter === 'exams') return item.content_type === 'exam' || item.content_type === 'pdf_exam';
    if (contentFilter === 'files') return ['pdf', 'image', 'audio', 'pdf_exam'].includes(item.content_type);
    if (contentFilter === 'assignments') return item.content_type === 'assignment';
    if (contentFilter === 'links') return item.content_type === 'external_link';
    return true;
  });

  const token = getStoredToken() || '';

  return (
    <main className="app-container">
      {/* Teacher LMS Header */}
      <section className="card card-gold" style={{ marginBottom: '1.15rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img
              src="/assets/characters/teacher-hero.jpg"
              alt="المدرس"
              style={{ width: 64, height: 64, borderRadius: 18, objectFit: 'cover', border: '2.5px solid #F5B82E' }}
            />
            <div>
              <span className="badge badge-gold">نظام إدارة المحتوى التعليمي (LMS) — لوحة المدرس</span>
              <h1 style={{ margin: '0.25rem 0 0.15rem', fontSize: '1.5rem' }}>
                مرحبًا {user?.full_name.replace(/\s*\((حساب تجريبي|ولي أمر تجريبي|تجريبي)\)\s*/g, '')}
              </h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                أنشئ فصولك ووحداتك ومجموعاتك ديناميكيًا، وارفع الفيديوهات والملفات والامتحانات والواجبات بمرونة كاملة.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {selectedClassroom && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setMainTab('content');
                  setShowAddModal(true);
                }}
              >
                <Plus size={18} />
                إضافة محتوى
              </button>
            )}
          </div>
        </div>

        {/* The 3 Main Structured Teacher LMS Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
          <button
            type="button"
            className={`btn btn-sm ${mainTab === 'subjects' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMainTab('subjects')}
          >
            <Layers size={16} /> إدارة المواد الدراسية والوحدات
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mainTab === 'content' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMainTab('content')}
          >
            <BookOpen size={16} /> المحتوى التعليمي ({allCmsItems.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mainTab === 'students' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMainTab('students')}
          >
            <Users size={16} /> إدارة الطلاب والتسليمات ({cmsData?.students?.length || 0})
          </button>
        </div>
      </section>

      {errorMsg && <div className="badge badge-danger" style={{ display: 'block', padding: 12, borderRadius: 10, marginBottom: 12 }}>{errorMsg}</div>}
      {statusMsg && <div className="badge badge-green" style={{ display: 'block', padding: 12, borderRadius: 10, marginBottom: 12 }}>{statusMsg}</div>}

      {/* Classroom Switcher Strip */}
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
                padding: '0.8rem 1rem',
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
            </div>
          );
        })}
      </section>

      {/* ================================================================== */}
      {/* TAB 1: إدارة المواد الدراسية (Classrooms + Dynamic Units + Groups) */}
      {/* ================================================================== */}
      {mainTab === 'subjects' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <form onSubmit={handleCreateClassroom} className="card">
            <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <FolderPlus size={20} color="#F5B82E" />
              إنشاء فصل / مادة دراسية جديدة
            </h2>
            <div className="grid-4">
              <div>
                <label className="label">اسم الفصل</label>
                <input className="input" required placeholder="مثال: علوم الصف الثاني الإعدادي" value={cName} onChange={(e) => setCName(e.target.value)} />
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
                <label className="label">الصف الدراسي</label>
                <select className="select" value={cGrade} onChange={(e) => setCGrade(e.target.value)}>
                  {(STAGE_OPTIONS.find((x) => x.id === cStage)?.grades || []).map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ marginTop: 10, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input className="input" style={{ flex: 1 }} placeholder="وصف مختصر للمادة أو الفصل (اختياري)" value={cDesc} onChange={(e) => setCDesc(e.target.value)} />
              <button className="btn btn-primary" type="submit">إنشاء الفصل وتوليد كود الانضمام</button>
            </div>
          </form>

          {selectedClassroom && (
            <div className="grid-2" style={{ alignItems: 'start' }}>
              {/* Dynamic Units Manager */}
              <section className="card">
                <h3 style={{ marginTop: 0 }}>وحدات فصل «{selectedClassroom.name}» ({cmsData?.units?.length || 0})</h3>
                <form onSubmit={handleCreateUnit} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  <input
                    className="input"
                    required
                    placeholder="عنوان الوحدة الجديدة (مثال: الوحدة الثالثة: الهندسة)"
                    value={unitTitle}
                    onChange={(e) => setUnitTitle(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      placeholder="وصف مختصر (اختياري)"
                      value={unitDesc}
                      onChange={(e) => setUnitDesc(e.target.value)}
                    />
                    <button className="btn btn-secondary btn-sm" type="submit">
                      <Plus size={15} /> إضافة وحدة
                    </button>
                  </div>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {(cmsData?.units || []).map((u: any) => (
                    <div key={u.id} style={{ background: 'var(--bg-elevated)', padding: '0.7rem 0.9rem', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <strong>{u.title}</strong>
                        {u.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{u.description}</div>}
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={async () => {
                          await apiRequest(`/api/cms/units/${u.id}`, { method: 'DELETE' });
                          loadCmsAndResults(selectedClassroomId);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Targeted Student Groups Manager */}
              <section className="card">
                <h3 style={{ marginTop: 0 }}>مجموعات الطلاب داخل الفصل ({cmsData?.groups?.length || 0})</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 0 }}>
                  أنشئ مجموعات (مثل: مجموعة التميز أو المراجعة) لتوجيه محتوى محدد لها فقط.
                </p>
                <form onSubmit={handleCreateGroup} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  <input
                    className="input"
                    required
                    placeholder="اسم المجموعة (مثال: مجموعة المراجعة السريعة)"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                  />
                  <input
                    className="input"
                    placeholder="وصف المجموعة (اختياري)"
                    value={groupDesc}
                    onChange={(e) => setGroupDesc(e.target.value)}
                  />
                  {(cmsData?.students || []).length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {(cmsData?.students || []).map((st: any) => {
                        const checked = groupMembers.includes(st.student_id);
                        return (
                          <button
                            key={st.student_id}
                            type="button"
                            className={`btn btn-sm ${checked ? 'btn-primary' : 'btn-ghost'}`}
                            onClick={() =>
                              setGroupMembers(
                                checked ? groupMembers.filter((id) => id !== st.student_id) : [...groupMembers, st.student_id]
                              )
                            }
                          >
                            {st.full_name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button className="btn btn-primary btn-sm" type="submit">
                    <Plus size={15} /> إنشاء المجموعة
                  </button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {(cmsData?.groups || []).map((g: any) => (
                    <div key={g.id} style={{ background: 'var(--bg-elevated)', padding: '0.7rem 0.9rem', borderRadius: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{g.name}</strong>
                        <span className="badge badge-gold">{g.member_ids?.length || 0} طالب</span>
                      </div>
                      {g.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>{g.description}</div>}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: المحتوى التعليمي (8 Types + Draft/Schedule + OCR Notebook) */}
      {/* ================================================================== */}
      {mainTab === 'content' && selectedClassroom && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: `الكل (${allCmsItems.length})` },
                { id: 'videos', label: 'الفيديوهات' },
                { id: 'exams', label: 'الامتحانات' },
                { id: 'files', label: 'الملفات والمذكرات' },
                { id: 'assignments', label: 'الواجبات' },
                { id: 'links', label: 'الروابط والمصادر' },
                { id: 'notebook', label: 'الكشكول الذكي (السبورة وOCR)' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`btn btn-sm ${contentFilter === f.id ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setContentFilter(f.id as any)}
                >
                  {f.id === 'notebook' && <NotebookPen size={14} />}
                  {f.label}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)}>
              <Plus size={16} /> إضافة محتوى
            </button>
          </div>

          {contentFilter !== 'notebook' ? (
            filteredCmsItems.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '2.2rem' }}>
                <BookOpen size={36} color="#F5B82E" style={{ marginBottom: 8 }} />
                <h3 style={{ marginTop: 0 }}>لا يوجد محتوى في هذا القسم بعد</h3>
                <p style={{ color: 'var(--text-secondary)' }}>اضغط على زر «إضافة محتوى» لرفع فيديو أو ملف PDF أو إنشاء امتحان إلكتروني أو واجب.</p>
                <button type="button" className="btn btn-primary" onClick={() => setShowAddModal(true)}>
                  <Plus size={16} /> إضافة محتوى الآن
                </button>
              </div>
            ) : (
              <div className="grid-2">
                {filteredCmsItems.map((item) => {
                  const meta = TYPE_META[item.content_type] || TYPE_META.pdf;
                  const Icon = meta.icon;
                  return (
                    <div key={item.id} className="card" style={{ borderRight: `4px solid ${meta.color}`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                          <span className="badge" style={{ borderColor: meta.color }}>
                            <Icon size={13} /> {meta.label}
                          </span>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <span className={`badge ${item.status === 'published' ? 'badge-green' : 'badge-warn'}`}>
                              {item.status === 'published' ? 'منشور' : 'مسودة (Draft)'}
                            </span>
                            <span className="badge badge-gold">
                              {item.visibility === 'group' ? `مجموعة: ${item.group_name || 'محددة'}` : VISIBILITY_LABELS[item.visibility]}
                            </span>
                          </div>
                        </div>

                        <h3 style={{ margin: '0.2rem 0' }}>{item.title}</h3>
                        {item.unit_title && <div style={{ fontSize: '0.8rem', color: 'var(--accent-primary)', marginBottom: 4 }}>{item.unit_title}</div>}
                        {item.description && <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: '4px 0', whiteSpace: 'pre-line' }}>{item.description}</p>}

                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          <span>{STORAGE_LABELS[item.storage_mode]}</span>
                          {item.content_type === 'exam' && <span>· {item.question_count} أسئلة · {item.exam_submission_count} حلول</span>}
                          {item.content_type === 'assignment' && <span>· {item.assignment_submission_count} تسليمات · الدرجة: {item.max_grade}</span>}
                          {item.publish_at && <span>· يظهر: {new Date(item.publish_at).toLocaleDateString('ar-EG')}</span>}
                          {item.hide_at && <span>· يُخفى: {new Date(item.hide_at).toLocaleDateString('ar-EG')}</span>}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleItemPublish(item)}>
                          {item.status === 'published' ? <><EyeOff size={14} /> إرجاع لمسودة</> : <><Eye size={14} /> نشر الآن</>}
                        </button>
                        {item.storage_mode === 'file_storage' && item.file_stored_name && (
                          <a
                            href={`/api/cms/files/${item.id}?token=${encodeURIComponent(token)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            <ExternalLink size={14} /> معاينة الملف
                          </a>
                        )}
                        {item.external_url && (
                          <a href={item.external_url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                            <ExternalLink size={14} /> فتح الرابط
                          </a>
                        )}
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteCmsItem(item.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* Existing AI Smart Notebook & Whiteboard OCR Studio cleanly preserved! */
            <div className="grid-2" style={{ alignItems: 'start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <form onSubmit={handleUploadLesson} className="card">
                  <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Upload size={18} color="#F5B82E" />
                    تحويل صورة سبورة أو ملف إلى كشكول ذكي بخط اليد
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <input className="input" required placeholder="عنوان الدرس" value={lTitle} onChange={(e) => setLTitle(e.target.value)} />
                    <input className="input" placeholder="الوحدة الدراسية" value={lUnit} onChange={(e) => setLUnit(e.target.value)} />
                    <input type="file" className="input" accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md,.docx,.pptx" onChange={(e) => setLFile(e.target.files?.[0] || null)} />
                    <textarea className="textarea" rows={3} placeholder="أو الصق نص السبورة مباشرة هنا..." value={lManualText} onChange={(e) => setLManualText(e.target.value)} />
                    <button className="btn btn-primary" disabled={uploading} type="submit">
                      <Upload size={15} /> {uploading ? 'جاري الاستخراج...' : 'رفع واستخراج النص للمراجعة'}
                    </button>
                  </div>
                </form>

                <section className="card">
                  <h3 style={{ marginTop: 0 }}>دروس الكشكول الذكي ({selectedClassroom.lessons?.length || 0})</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(selectedClassroom.lessons || []).map((l: any) => (
                      <button key={l.id} type="button" onClick={() => openLessonInStudio(l.id)} className="btn btn-ghost" style={{ justifyContent: 'space-between' }}>
                        <span>{l.title}</span>
                        <span className={`badge ${l.status === 'published' ? 'badge-green' : 'badge-gold'}`}>
                          {l.status === 'published' ? 'منشور' : 'مسودة'}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              <section className="card card-gold">
                {!activeLesson ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                    <Sparkles size={32} color="#F5B82E" />
                    <h3>استوديو مراجعة OCR والكشكول الذكي</h3>
                    <p>ارفع صورة سبورة أو اضغط على درس حالي لمراجعة النص وتوليد الكشكول الذكي ونشره.</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <h3 style={{ margin: 0 }}>{activeLesson.title}</h3>
                    {activeMaterial?.uncertain_spans?.length > 0 && (
                      <div className="badge badge-warn" style={{ padding: 10, borderRadius: 10 }}>
                        <AlertTriangle size={14} /> {activeMaterial.uncertain_spans[0].reason}
                      </div>
                    )}
                    <textarea className="textarea" rows={6} value={ocrDraft} onChange={(e) => setOcrDraft(e.target.value)} />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-ghost btn-sm" disabled={busyStep === 'ocr'} onClick={handleSaveOcrReview}>
                        <FileCheck2 size={14} /> حفظ مراجعة OCR
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={busyStep === 'generate'} onClick={handleGenerateAi}>
                        <Sparkles size={14} /> توليد الكشكول والأسئلة
                      </button>
                      {activeLesson.faithful_pages?.length > 0 && (
                        <button type="button" className="btn btn-primary btn-sm" disabled={busyStep === 'publish'} onClick={handlePublishLesson}>
                          <Send size={14} /> اعتماد ونشر للطلاب
                        </button>
                      )}
                    </div>
                    {activeQuiz?.questions?.length > 0 && (
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                        تم توليد {activeLesson.faithful_pages?.length} صفحات كشكول و{activeQuiz.questions.length} أسئلة تدريبية.
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: إدارة الطلاب (Roster + Exam Results + Assignment Grading)   */}
      {/* ================================================================== */}
      {mainTab === 'students' && selectedClassroom && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="grid-3">
            <div className="card">
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>الطلاب المنضمون للفصل</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--accent-primary)' }}>{cmsData?.students?.length || 0}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>نتائج الامتحانات المسجلة</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--accent-secondary)' }}>
                {(cmsData?.exam_submissions?.length || 0) + (resultsData?.submissions?.length || 0)}
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>تسليمات الواجبات</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#22c55e' }}>{cmsData?.assignment_submissions?.length || 0}</div>
            </div>
          </div>

          {/* Assignment Submissions & Grading Desk */}
          <section className="card">
            <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ClipboardList size={20} color="#10B981" />
              متابعة الواجبات وتسليمات الطلاب
            </h2>
            {(cmsData?.assignment_submissions || []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>لم يسلّم أي طالب واجبًا بعد في هذا الفصل.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(cmsData?.assignment_submissions || []).map((sub: any) => {
                  const inputState = gradeInputs[sub.id] || {
                    grade: sub.grade !== null && sub.grade !== undefined ? String(sub.grade) : '',
                    feedback: sub.teacher_feedback || '',
                  };
                  return (
                    <div key={sub.id} style={{ background: 'var(--bg-elevated)', padding: 14, borderRadius: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                        <div>
                          <strong>{sub.student_name}</strong> — <span style={{ color: 'var(--accent-primary)' }}>{sub.assignment_title}</span>
                        </div>
                        <span className={`badge ${sub.status === 'graded' ? 'badge-green' : 'badge-warn'}`}>
                          {sub.status === 'graded' ? `تم التصحيح: ${sub.grade} / ${sub.max_grade}` : 'بانتظار التصحيح'}
                        </span>
                      </div>
                      {sub.submission_text && (
                        <p style={{ margin: '6px 0', whiteSpace: 'pre-line', fontSize: '0.9rem', background: 'var(--bg-surface)', padding: 10, borderRadius: 8 }}>
                          {sub.submission_text}
                        </p>
                      )}
                      {sub.file_stored_name && (
                        <div style={{ marginBottom: 8 }}>
                          <a
                            href={`/api/cms/assignments/files/${sub.id}?token=${encodeURIComponent(token)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-ghost btn-sm"
                          >
                            <ExternalLink size={14} /> عرض الملف المرفق ({sub.file_original_name})
                          </a>
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
                        <input
                          type="number"
                          min={0}
                          max={sub.max_grade}
                          className="input"
                          style={{ width: 120 }}
                          dir="ltr"
                          placeholder={`الدرجة / ${sub.max_grade}`}
                          value={inputState.grade}
                          onChange={(e) => setGradeInputs({ ...gradeInputs, [sub.id]: { ...inputState, grade: e.target.value } })}
                        />
                        <input
                          className="input"
                          style={{ flex: 1, minWidth: 200 }}
                          placeholder="ملاحظة تشجيعية للطالب..."
                          value={inputState.feedback}
                          onChange={(e) => setGradeInputs({ ...gradeInputs, [sub.id]: { ...inputState, feedback: e.target.value } })}
                        />
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleGradeSubmission(sub.id, sub.max_grade)}>
                          <CheckCircle2 size={15} /> اعتماد الدرجة
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Combined Exam Results (CMS Electronic Exams + Lesson Quizzes) */}
          <section className="card">
            <h2 style={{ marginTop: 0 }}>نتائج الامتحانات الإلكترونية واختبارات الدروس</h2>
            {(cmsData?.exam_submissions?.length || 0) + (resultsData?.submissions?.length || 0) === 0 ? (
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>لا توجد نتائج امتحانات مسجلة بعد.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'start' }}>
                      <th style={{ padding: 10 }}>الطالب</th>
                      <th style={{ padding: 10 }}>الامتحان / الدرس</th>
                      <th style={{ padding: 10 }}>النوع</th>
                      <th style={{ padding: 10 }}>الدرجة</th>
                      <th style={{ padding: 10 }}>النسبة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(cmsData?.exam_submissions || []).map((s: any) => (
                      <tr key={s.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: 10, fontWeight: 700 }}>{s.student_name}</td>
                        <td style={{ padding: 10 }}>{s.exam_title}</td>
                        <td style={{ padding: 10 }}><span className="badge badge-gold">امتحان إلكتروني</span></td>
                        <td style={{ padding: 10 }}>{s.score} / {s.max_score}</td>
                        <td style={{ padding: 10 }}><span className="badge badge-green">{s.percentage}%</span></td>
                      </tr>
                    ))}
                    {(resultsData?.submissions || []).map((s: any) => (
                      <tr key={s.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: 10, fontWeight: 700 }}>{s.student_name}</td>
                        <td style={{ padding: 10 }}>{s.lesson_title}</td>
                        <td style={{ padding: 10 }}><span className="badge">اختبار كشكول</span></td>
                        <td style={{ padding: 10 }}>{s.score} / {s.max_score}</td>
                        <td style={{ padding: 10 }}><span className="badge badge-green">{s.percentage}%</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {showAddModal && selectedClassroom && (
        <AddContentModal
          classroomId={selectedClassroom.id}
          units={cmsData?.units || []}
          groups={cmsData?.groups || []}
          onClose={() => setShowAddModal(false)}
          onCreated={(msg) => {
            setStatusMsg(msg);
            loadCmsAndResults(selectedClassroom.id);
          }}
        />
      )}
    </main>
  );
}
