import React, { useState } from 'react';
import {
  Video,
  FileCheck,
  FileText,
  Link2,
  ClipboardList,
  FileSpreadsheet,
  Image as ImageIcon,
  Mic,
  X,
  Plus,
  Trash2,
  Upload,
  Calendar,
  Eye,
  Save,
  Send,
} from 'lucide-react';
import { apiRequest } from '../api/client';

export const CONTENT_TYPES = [
  { id: 'video', label: 'فيديو شرح', desc: 'رفع فيديو من الجهاز أو إضافة رابط YouTube', icon: Video, accept: '.mp4,.webm,.mov,.m4v' },
  { id: 'exam', label: 'امتحان إلكتروني', desc: 'أسئلة واختيارات وإجابات وتصحيح تلقائي', icon: FileCheck, accept: '' },
  { id: 'pdf', label: 'ملف PDF', desc: 'رفع ملزمة أو مذكرة أو كتاب دراسي', icon: FileText, accept: '.pdf' },
  { id: 'external_link', label: 'روابط خارجية', desc: 'إضافة روابط لمواقع تعليمية أو مصادر', icon: Link2, accept: '' },
  { id: 'assignment', label: 'واجبات', desc: 'إضافة واجب وتحديد موعد التسليم والدرجة', icon: ClipboardList, accept: '.pdf,.png,.jpg,.jpeg,.docx,.txt' },
  { id: 'pdf_exam', label: 'امتحانات PDF', desc: 'رفع امتحان سابق أو نموذج إجابة', icon: FileSpreadsheet, accept: '.pdf' },
  { id: 'image', label: 'صور توضيحية', desc: 'رفع صور شرح أو صفحات من الكتاب', icon: ImageIcon, accept: '.png,.jpg,.jpeg,.webp' },
  { id: 'audio', label: 'تسجيل صوتي', desc: 'رفع شرح صوتي للطلاب (MP3/WAV/M4A)', icon: Mic, accept: '.mp3,.wav,.m4a,.ogg,.opus' },
] as const;

type ContentTypeId = (typeof CONTENT_TYPES)[number]['id'];

interface DraftQuestion {
  question_type: 'mcq' | 'true_false' | 'fill_blank' | 'short_answer';
  prompt: string;
  options: string[];
  correct_answer: string;
  points: number;
  hint: string;
  explanation: string;
}

export function AddContentModal({
  classroomId,
  units,
  groups,
  onClose,
  onCreated,
}: {
  classroomId: string;
  units: any[];
  groups: any[];
  onClose: () => void;
  onCreated: (message: string) => void;
}) {
  const [contentType, setContentType] = useState<ContentTypeId>('video');
  const [videoMode, setVideoMode] = useState<'youtube' | 'upload'>('youtube');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [unitId, setUnitId] = useState(units[0]?.id || '');
  const [externalUrl, setExternalUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dueAt, setDueAt] = useState('');
  const [maxGrade, setMaxGrade] = useState(20);

  // Visibility, Scheduling & Draft controls
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [visibility, setVisibility] = useState<'all_students' | 'classroom' | 'group'>('classroom');
  const [targetGroupId, setTargetGroupId] = useState(groups[0]?.id || '');
  const [publishAt, setPublishAt] = useState('');
  const [hideAt, setHideAt] = useState('');

  // Dynamic Exam Question Builder
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    {
      question_type: 'mcq',
      prompt: '',
      options: ['', '', '', ''],
      correct_answer: '',
      points: 10,
      hint: '',
      explanation: '',
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const activeMeta = CONTENT_TYPES.find((t) => t.id === contentType) || CONTENT_TYPES[0];

  function addQuestion() {
    setQuestions([
      ...questions,
      {
        question_type: 'mcq',
        prompt: '',
        options: ['', '', '', ''],
        correct_answer: '',
        points: 10,
        hint: '',
        explanation: '',
      },
    ]);
  }

  function updateQuestion(idx: number, patch: Partial<DraftQuestion>) {
    setQuestions(questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function removeQuestion(idx: number) {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent, submitStatus: 'published' | 'draft') {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('classroom_id', classroomId);
      form.append('content_type', contentType);
      form.append('title', title);
      form.append('description', description);
      if (unitId) form.append('unit_id', unitId);
      form.append('status', submitStatus);
      form.append('visibility', visibility);
      if (visibility === 'group' && targetGroupId) form.append('target_group_id', targetGroupId);
      if (publishAt) form.append('publish_at', new Date(publishAt).toISOString());
      if (hideAt) form.append('hide_at', new Date(hideAt).toISOString());
      if (contentType === 'assignment') {
        if (dueAt) form.append('due_at', new Date(dueAt).toISOString());
        form.append('max_grade', String(maxGrade));
      }

      if (contentType === 'external_link' || (contentType === 'video' && videoMode === 'youtube')) {
        form.append('external_url', externalUrl);
      } else if (file) {
        form.append('file', file);
      }

      if (contentType === 'exam') {
        const cleaned = questions.map((q) => ({
          ...q,
          options:
            q.question_type === 'true_false'
              ? ['صح', 'خطأ']
              : q.question_type === 'mcq'
                ? q.options.map((o) => o.trim()).filter(Boolean)
                : [],
        }));
        if (cleaned.some((q) => !q.prompt.trim() || !q.correct_answer.trim())) {
          setError('يرجى كتابة نص السؤال والإجابة الصحيحة لكل سؤال في الامتحان.');
          setSubmitting(false);
          return;
        }
        form.append('questions', JSON.stringify(cleaned));
      }

      const res = await apiRequest<{ message: string }>('/api/cms/items', {
        method: 'POST',
        formData: form,
      });
      onCreated(res.message);
      onClose();
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء حفظ المحتوى.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(4, 10, 26, 0.78)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        overflowY: 'auto',
      }}
      onClick={onClose}
    >
      <div
        className="card card-gold"
        style={{ width: '100%', maxWidth: 880, maxHeight: '92vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0 }}>إضافة محتوى تعليمي جديد</h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              اختر نوع المحتوى وحدّد الوحدة والصلاحيات ومواعيد الظهور، أو احفظه كمسودة (Draft) قبل النشر.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        {/* 8 Content Types Picker */}
        <div className="grid-4" style={{ marginBottom: 16 }}>
          {CONTENT_TYPES.map((ct) => {
            const Icon = ct.icon;
            const active = contentType === ct.id;
            return (
              <button
                key={ct.id}
                type="button"
                onClick={() => {
                  setContentType(ct.id);
                  setFile(null);
                  setError('');
                }}
                style={{
                  background: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                  border: `2px solid ${active ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                  borderRadius: 12,
                  padding: '0.7rem',
                  cursor: 'pointer',
                  textAlign: 'start',
                  color: 'var(--text-primary)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800, fontSize: '0.88rem' }}>
                  <Icon size={17} color={active ? '#F5B82E' : '#2997FF'} />
                  <span>{ct.label}</span>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.4 }}>{ct.desc}</div>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="badge badge-danger" style={{ display: 'block', padding: 10, borderRadius: 10, marginBottom: 12 }}>
            {error}
          </div>
        )}

        <form onSubmit={(e) => handleSubmit(e, status)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="grid-2">
            <div>
              <label className="label">عنوان المحتوى</label>
              <input
                className="input"
                required
                placeholder={`مثال: ${activeMeta.label} — الدرس الأول`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="label">الوحدة الدراسية</label>
              <select className="select" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                <option value="">بدون وحدة محددة (عام للفصل)</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label">وصف أو تعليمات للطلاب</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder="اكتب وصفًا مختصرًا أو تعليمات مهمة للطلاب..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Type-Specific Input (Cleanly separated across the 3 storage strategies) */}
          {contentType === 'video' && (
            <div style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12 }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${videoMode === 'youtube' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setVideoMode('youtube')}
                >
                  <Link2 size={14} /> رابط YouTube (تضمين رسمي)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${videoMode === 'upload' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setVideoMode('upload')}
                >
                  <Upload size={14} /> رفع ملف فيديو إلى وحدة التخزين
                </button>
              </div>
              {videoMode === 'youtube' ? (
                <div>
                  <label className="label">رابط فيديو YouTube</label>
                  <input
                    className="input"
                    dir="ltr"
                    required
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                  />
                </div>
              ) : (
                <div>
                  <label className="label">اختر ملف الفيديو (MP4 / WebM — يُحفظ في Storage وليس داخل قاعدة البيانات)</label>
                  <input
                    type="file"
                    className="input"
                    required
                    accept=".mp4,.webm,.mov,.m4v"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </div>
              )}
            </div>
          )}

          {contentType === 'external_link' && (
            <div>
              <label className="label">الرابط الخارجي (يُخزّن الرابط والعنوان والوصف في قاعدة البيانات)</label>
              <input
                className="input"
                dir="ltr"
                type="url"
                required
                placeholder="https://www.ekb.eg/..."
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
              />
            </div>
          )}

          {['pdf', 'pdf_exam', 'image', 'audio'].includes(contentType) && (
            <div style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12 }}>
              <label className="label">
                رفع الملف ({activeMeta.label} — يُخزّن على وحدة التخزين السحابية Storage)
              </label>
              <input
                type="file"
                className="input"
                required
                accept={activeMeta.accept}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
          )}

          {contentType === 'assignment' && (
            <div className="grid-3" style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12 }}>
              <div>
                <label className="label">آخر موعد للتسليم</label>
                <input type="datetime-local" className="input" dir="ltr" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
              </div>
              <div>
                <label className="label">الدرجة العظمى</label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  className="input"
                  dir="ltr"
                  value={maxGrade}
                  onChange={(e) => setMaxGrade(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="label">ملف مرفق للواجب (اختياري)</label>
                <input type="file" className="input" accept={activeMeta.accept} onChange={(e) => setFile(e.target.files?.[0] || null)} />
              </div>
            </div>
          )}

          {contentType === 'exam' && (
            <div style={{ background: 'var(--bg-elevated)', padding: 12, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>أسئلة الامتحان الإلكتروني (تُخزّن الأسئلة والاختيارات والإجابات في قاعدة البيانات)</strong>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addQuestion}>
                  <Plus size={14} /> إضافة سؤال
                </button>
              </div>
              {questions.map((q, idx) => (
                <div key={idx} style={{ background: 'var(--bg-surface)', padding: 10, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span className="badge badge-gold">سؤال {idx + 1}</span>
                    {questions.length > 1 && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => removeQuestion(idx)}>
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <div className="grid-3" style={{ marginBottom: 8 }}>
                    <div style={{ gridColumn: 'span 2' }}>
                      <label className="label">نص السؤال</label>
                      <input
                        className="input"
                        required
                        placeholder="اكتب السؤال هنا..."
                        value={q.prompt}
                        onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="label">نوع السؤال</label>
                      <select
                        className="select"
                        value={q.question_type}
                        onChange={(e) => {
                          const qt = e.target.value as DraftQuestion['question_type'];
                          updateQuestion(idx, {
                            question_type: qt,
                            options: qt === 'true_false' ? ['صح', 'خطأ'] : qt === 'mcq' ? ['', '', '', ''] : [],
                            correct_answer: qt === 'true_false' ? 'صح' : '',
                          });
                        }}
                      >
                        <option value="mcq">اختيار من متعدد</option>
                        <option value="true_false">صح وخطأ</option>
                        <option value="fill_blank">أكمل الفراغ</option>
                        <option value="short_answer">إجابة قصيرة</option>
                      </select>
                    </div>
                  </div>

                  {q.question_type === 'mcq' && (
                    <div className="grid-2" style={{ marginBottom: 8 }}>
                      {q.options.map((opt, oIdx) => (
                        <input
                          key={oIdx}
                          className="input"
                          placeholder={`الاختيار ${oIdx + 1}`}
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = [...q.options];
                            nextOpts[oIdx] = e.target.value;
                            updateQuestion(idx, { options: nextOpts });
                          }}
                        />
                      ))}
                    </div>
                  )}

                  <div className="grid-3">
                    <div>
                      <label className="label">الإجابة الصحيحة (مطابقة لأحد الاختيارات)</label>
                      {q.question_type === 'true_false' ? (
                        <select
                          className="select"
                          value={q.correct_answer || 'صح'}
                          onChange={(e) => updateQuestion(idx, { correct_answer: e.target.value })}
                        >
                          <option value="صح">صح</option>
                          <option value="خطأ">خطأ</option>
                        </select>
                      ) : (
                        <input
                          className="input"
                          required
                          placeholder="الإجابة الصحيحة"
                          value={q.correct_answer}
                          onChange={(e) => updateQuestion(idx, { correct_answer: e.target.value })}
                        />
                      )}
                    </div>
                    <div>
                      <label className="label">الدرجة</label>
                      <input
                        type="number"
                        min={1}
                        className="input"
                        dir="ltr"
                        value={q.points}
                        onChange={(e) => updateQuestion(idx, { points: Number(e.target.value) })}
                      />
                    </div>
                    <div>
                      <label className="label">شرح الإجابة (اختياري)</label>
                      <input
                        className="input"
                        placeholder="توضيح يظهر للطالب بعد الحل"
                        value={q.explanation}
                        onChange={(e) => updateQuestion(idx, { explanation: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Visibility & Scheduling Controls */}
          <div style={{ background: 'var(--bg-surface)', padding: 12, borderRadius: 12, border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontWeight: 800, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Eye size={16} color="#F5B82E" />
              صلاحية الوصول وجدولة الظهور
            </div>
            <div className="grid-2" style={{ marginBottom: 10 }}>
              <div>
                <label className="label">من يمكنه رؤية هذا المحتوى؟</label>
                <select className="select" value={visibility} onChange={(e) => setVisibility(e.target.value as any)}>
                  <option value="classroom">متاح لفصل معين (الفصل الحالي)</option>
                  <option value="all_students">متاح لجميع الطلاب على المنصة</option>
                  <option value="group">متاح لمجموعة طلاب محددة</option>
                </select>
              </div>
              {visibility === 'group' && (
                <div>
                  <label className="label">اختر المجموعة المستهدفة</label>
                  <select className="select" value={targetGroupId} onChange={(e) => setTargetGroupId(e.target.value)}>
                    {groups.length === 0 ? (
                      <option value="">لا توجد مجموعات بعد — أنشئ مجموعة من قسم «إدارة المواد»</option>
                    ) : (
                      groups.map((g) => (
                        <option key={g.id} value={g.id}>{g.name} ({g.member_ids?.length || 0} طالب)</option>
                      ))
                    )}
                  </select>
                </div>
              )}
            </div>

            <div className="grid-2">
              <div>
                <label className="label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Calendar size={13} /> يظهر في موعد معين (اختياري)
                </label>
                <input type="datetime-local" className="input" dir="ltr" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />
              </div>
              <div>
                <label className="label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Calendar size={13} /> يُخفى بعد تاريخ معين (اختياري)
                </label>
                <input type="datetime-local" className="input" dir="ltr" value={hideAt} onChange={(e) => setHideAt(e.target.value)} />
              </div>
            </div>
          </div>

          {/* Action Buttons: Save as Draft OR Publish Immediately */}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={submitting}
              onClick={(e) => {
                setStatus('published');
                handleSubmit(e, 'published');
              }}
            >
              <Send size={17} />
              {submitting ? 'جاري الرفع والحفظ...' : 'إضافة ونشر المحتوى الآن'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-lg"
              disabled={submitting}
              onClick={(e) => {
                setStatus('draft');
                handleSubmit(e, 'draft');
              }}
            >
              <Save size={17} />
              حفظ كمسودة (Draft) قبل النشر
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
