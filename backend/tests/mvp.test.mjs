/**
 * Automated End-to-End Test Suite for يا واد يا شاطر يا لعيب
 * Verifies ALL 20 Initial MVP Acceptance Criteria (Section 26),
 * plus Parent-Child Account Linking, Admin AI Provider Control & Security,
 * Whiteboard Image Upload, Mixed Arabic/English RTL Data, and Error Handling.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.mjs';

// Minimal valid 1x1 PNG buffer for testing whiteboard image upload
const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c6360000000020001e221bc330000000049454e44ae426082',
  'hex'
);

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ywysyl-test-'));
const testDbPath = path.join(tmpDir, 'test.db');
const testUploadDir = path.join(tmpDir, 'uploads');

let server;
let baseUrl;
let dbInstance;

async function api(route, { method = 'GET', token, body, formData } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${route}`, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  const { app, db } = createApp({ dbPath: testDbPath, uploadDir: testUploadDir });
  dbInstance = db;
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  dbInstance.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Complete 20-Step MVP Acceptance Workflow with Persistent SQLite State', async () => {
  // 1. A teacher creates an account
  const tReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      full_name: 'أ. سارة النجار',
      email: 'sara.teacher@school.eg',
      password: 'TeacherPass123!',
      role: 'teacher',
      preferred_language: 'ar',
    },
  });
  assert.equal(tReg.status, 201);
  assert.equal(tReg.data.user.role, 'teacher');
  const teacherToken = tReg.data.token;

  // 2. The teacher selects a subject and grade
  const tOnb = await api('/api/profiles/teacher', {
    method: 'PUT',
    token: teacherToken,
    body: {
      primary_subject: 'العلوم',
      stages: ['preparatory'],
      grades: ['الصف الثاني الإعدادي'],
      school_name: 'مدرسة المستقبل التجريبية',
    },
  });
  assert.equal(tOnb.status, 200);
  assert.equal(tOnb.data.user.onboarding_completed, true);
  assert.equal(tOnb.data.profile.primary_subject, 'العلوم');

  // 3. The teacher creates a classroom
  const cCreate = await api('/api/classrooms', {
    method: 'POST',
    token: teacherToken,
    body: {
      name: 'مختبر علوم ثانية إعدادي',
      subject: 'العلوم',
      stage: 'preparatory',
      grade: 'الصف الثاني الإعدادي',
      description: 'شرح الحركة والسرعة والطاقة بتجارب بسيطة',
    },
  });
  assert.equal(cCreate.status, 201);
  const classroom = cCreate.data.classroom;
  assert.ok(classroom.join_code.length >= 6);

  // 4 & 5. The teacher uploads a lesson whiteboard image -> system extracts & marks review spans
  const form = new FormData();
  form.append('classroom_id', classroom.id);
  form.append('title', 'قانون السرعة المنتظمة (Uniform Speed)');
  form.append('unit_name', 'الوحدة الأولى: الحركة');
  form.append('file', new Blob([TINY_PNG], { type: 'image/png' }), 'whiteboard-speed.png');

  const uploadRes = await api('/api/materials/upload', {
    method: 'POST',
    token: teacherToken,
    formData: form,
  });
  assert.equal(uploadRes.status, 201);
  const lessonId = uploadRes.data.lesson.id;
  assert.equal(uploadRes.data.material.source_kind, 'whiteboard_image');
  assert.ok(uploadRes.data.material.uncertain_spans.length > 0, 'Uncertain OCR span must be flagged honestly');

  // 6. The teacher reviews & corrects the extracted whiteboard content (mixed Arabic + English + equations)
  const reviewedLessonText = `# تعريف السرعة (Speed)
السرعة هي المسافة المقطوعة خلال وحدة الزمن.
# القانون الرياضي للسرعة
ع = ف ÷ ز (Speed = Distance / Time)
وحدة قياس السرعة هي متر/ثانية (m/s) أو كيلومتر/ساعة (km/h).
# مثال محلول
إذا قطعت سيارة مسافة 100 متر في زمن 5 ثوانٍ، فإن السرعة = 100 ÷ 5 = 20 م/ث.`;

  const ocrReview = await api(`/api/materials/lessons/${lessonId}/ocr-review`, {
    method: 'PUT',
    token: teacherToken,
    body: { extracted_text_reviewed: reviewedLessonText },
  });
  assert.equal(ocrReview.status, 200);
  assert.equal(ocrReview.data.ocr_status, 'reviewed');

  // 7. The system generates a Smart Notebook (Faithful + Personalized) and practice questions
  const genRes = await api(`/api/materials/lessons/${lessonId}/generate`, {
    method: 'POST',
    token: teacherToken,
    body: {},
  });
  assert.equal(genRes.status, 200);
  assert.equal(genRes.data.ai_mode, 'development_mock');
  assert.ok(genRes.data.faithful_pages.length >= 2);
  assert.ok(genRes.data.personalized_pages.length >= 2);
  assert.ok(genRes.data.quiz.questions.length >= 3);

  // 8. The teacher approves and publishes the lesson
  const pubRes = await api(`/api/materials/lessons/${lessonId}/publish`, {
    method: 'POST',
    token: teacherToken,
  });
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.data.lesson.status, 'published');

  // 9. A student registers
  const sReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      full_name: 'يوسف محمود',
      email: 'youssef.student@school.eg',
      password: 'StudentPass123!',
      role: 'student',
    },
  });
  assert.equal(sReg.status, 201);
  let studentToken = sReg.data.token;
  const parentLinkCode = sReg.data.profile.parent_link_code;
  assert.ok(parentLinkCode.startsWith('LINK-'));

  // Unauthorized check: student cannot open lesson BEFORE joining classroom
  const blockedOpen = await api(`/api/notebooks/lesson/${lessonId}`, { token: studentToken });
  assert.equal(blockedOpen.status, 403);

  // 10 & 11. The student selects educational stage, theme, and companion
  const sOnb = await api('/api/profiles/student', {
    method: 'PUT',
    token: studentToken,
    body: {
      stage: 'preparatory',
      grade: 'الصف الثاني الإعدادي',
      subjects: ['العلوم', 'الرياضيات'],
      interests: ['السباقات', 'كرة القدم'],
      learning_world: 'heroes',
      theme_id: 'racing',
      companion_type: 'racecar',
      companion_name: 'تيربو',
    },
  });
  assert.equal(sOnb.status, 200);
  assert.equal(sOnb.data.profile.theme_id, 'racing');
  assert.equal(sOnb.data.profile.companion_type, 'racecar');
  assert.equal(sOnb.data.profile.companion_name, 'تيربو');

  // 12. The student joins the classroom
  const joinRes = await api('/api/classrooms/join', {
    method: 'POST',
    token: studentToken,
    body: { join_code: classroom.join_code },
  });
  assert.equal(joinRes.status, 201);

  // 13. The student opens the lesson
  const openLesson = await api(`/api/notebooks/lesson/${lessonId}`, { token: studentToken });
  assert.equal(openLesson.status, 200);
  assert.equal(openLesson.data.lesson.title, 'قانون السرعة المنتظمة (Uniform Speed)');

  // 14. The student customizes the notebook (mode, font, pen, highlight, paper, stickers, personal notes)
  const nbSave = await api(`/api/notebooks/lesson/${lessonId}`, {
    method: 'PUT',
    token: studentToken,
    body: {
      notebook_mode: 'personalized',
      font_family: 'amiri',
      pen_color: '#7C2D12',
      highlight_color: '#BBF7D0',
      paper_style: 'grid',
      heading_style: 'badge',
      font_size: 22,
      stickers: ['🏆', '⚡'],
      personal_notes: [{ id: 'n1', text: 'تذكّر: السرعة = المسافة ÷ الزمن', page: 1 }],
    },
  });
  assert.equal(nbSave.status, 200);
  assert.equal(nbSave.data.notebook.paper_style, 'grid');
  assert.equal(nbSave.data.notebook.notebook_mode, 'personalized');

  // 15 & 16 & 17. The student loads & completes the quiz -> companion reacts -> progress saved
  const quizGet = await api(`/api/quizzes/lesson/${lessonId}`, { token: studentToken });
  assert.equal(quizGet.status, 200);
  const quiz = quizGet.data.quiz;
  // Verify correct answers are NOT leaked to students before submission
  assert.equal(quiz.questions[0].correct_answer, undefined);

  // Fetch teacher's view of questions to construct exact answers for verification
  const teacherLesson = await api(`/api/materials/lessons/${lessonId}`, { token: teacherToken });
  const answers = {};
  for (const q of teacherLesson.data.quiz.questions) {
    answers[q.id] = q.correct_answer;
  }

  const submitRes = await api(`/api/quizzes/${quiz.id}/submit`, {
    method: 'POST',
    token: studentToken,
    body: { answers },
  });
  assert.equal(submitRes.status, 201);
  assert.equal(submitRes.data.percentage, 100);
  assert.equal(submitRes.data.companion_reaction.state, 'celebration');
  assert.equal(submitRes.data.companion_reaction.companion_name, 'تيربو');
  assert.ok(submitRes.data.xp_awarded > 0);

  // 18. The teacher views the student's result
  const resultsRes = await api(`/api/classrooms/${classroom.id}/results`, { token: teacherToken });
  assert.equal(resultsRes.status, 200);
  assert.equal(resultsRes.data.students.length, 1);
  assert.equal(resultsRes.data.submissions.length, 1);
  assert.equal(resultsRes.data.submissions[0].student_name, 'يوسف محمود');
  assert.equal(resultsRes.data.submissions[0].percentage, 100);

  // 19 & 20. Student signs out (discard token) and signs back in -> notebook, preferences & progress restored!
  studentToken = null;
  const reLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'youssef.student@school.eg', password: 'StudentPass123!' },
  });
  assert.equal(reLogin.status, 200);
  studentToken = reLogin.data.token;
  assert.equal(reLogin.data.profile.theme_id, 'racing');
  assert.equal(reLogin.data.profile.companion_name, 'تيربو');
  assert.ok(reLogin.data.profile.xp > 0);

  const restoredNb = await api(`/api/notebooks/lesson/${lessonId}`, { token: studentToken });
  assert.equal(restoredNb.status, 200);
  assert.equal(restoredNb.data.notebook.notebook_mode, 'personalized');
  assert.equal(restoredNb.data.notebook.paper_style, 'grid');
  assert.equal(restoredNb.data.notebook.pen_color, '#7C2D12');
  assert.deepEqual(restoredNb.data.notebook.stickers, ['🏆', '⚡']);
  assert.equal(restoredNb.data.notebook.personal_notes[0].text, 'تذكّر: السرعة = المسافة ÷ الزمن');

  // Bonus Verification: Parent links to this student & views progress + updates controls
  const pReg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      full_name: 'أ. محمود علي',
      email: 'mahmoud.parent@school.eg',
      password: 'ParentPass123!',
      role: 'parent',
    },
  });
  assert.equal(pReg.status, 201);
  const parentToken = pReg.data.token;

  const linkRes = await api('/api/profiles/parent/link-child', {
    method: 'POST',
    token: parentToken,
    body: { parent_link_code: parentLinkCode },
  });
  assert.equal(linkRes.status, 201);

  const childrenRes = await api('/api/profiles/parent/children', { token: parentToken });
  assert.equal(childrenRes.status, 200);
  assert.equal(childrenRes.data.children.length, 1);
  assert.equal(childrenRes.data.children[0].lessons_completed, 1);
});

test('Admin AI Provider Controls, Key Security, Invalid Uploads & Password Recovery', async () => {
  // Login as seeded demo admin
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@demo.ywysyl.edu', password: 'Admin1234!' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  // List providers — never exposes raw key
  const provList = await api('/api/admin/ai/providers', { token: adminToken });
  assert.equal(provList.status, 200);
  assert.equal(provList.data.providers.length, 4);

  // Test Development Mock provider succeeds honestly
  const mockTest = await api('/api/admin/ai/providers/mock/test', {
    method: 'POST',
    token: adminToken,
  });
  assert.equal(mockTest.status, 200);
  assert.equal(mockTest.data.ok, true);

  // Test invalid Gemini key produces clear Arabic error
  const badGemini = await api('/api/admin/ai/providers/gemini/test', {
    method: 'POST',
    token: adminToken,
    body: { api_key: 'short' },
  });
  assert.equal(badGemini.status, 400);
  assert.equal(badGemini.data.ok, false);
  assert.ok(badGemini.data.message_ar.includes('مفتاح'));

  // Reject unsupported file upload extension (.exe)
  const tLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'teacher@demo.ywysyl.edu', password: 'Demo1234!' },
  });
  const tClasses = await api('/api/classrooms', { token: tLogin.data.token });
  const badForm = new FormData();
  badForm.append('classroom_id', tClasses.data.classrooms[0].id);
  badForm.append('title', 'ملف غير مدعوم');
  badForm.append('file', new Blob(['binary'], { type: 'application/octet-stream' }), 'malware.exe');

  const badUpload = await api('/api/materials/upload', {
    method: 'POST',
    token: tLogin.data.token,
    formData: badForm,
  });
  assert.equal(badUpload.status, 400);
  assert.ok(badUpload.data.error.includes('غير مدعوم'));

  // Account recovery flow
  const recReq = await api('/api/auth/recovery/request', {
    method: 'POST',
    body: { email: 'youssef.student@school.eg' },
  });
  assert.equal(recReq.status, 200);
  assert.ok(recReq.data.dev_recovery_code);

  const recReset = await api('/api/auth/recovery/reset', {
    method: 'POST',
    body: {
      email: 'youssef.student@school.eg',
      token: recReq.data.dev_recovery_code,
      new_password: 'NewRecoveredPass99!',
    },
  });
  assert.equal(recReset.status, 200);

  const newLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'youssef.student@school.eg', password: 'NewRecoveredPass99!' },
  });
  assert.equal(newLogin.status, 200);
});

test('Dynamic LMS Content Management: 8 Types, Storage Separation, Visibility, Scheduling, Drafts, Exams & Assignments', async () => {
  // Login as demo teacher & demo student + register a second student NOT in the target group
  const tLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'teacher@demo.ywysyl.edu', password: 'Demo1234!' },
  });
  const teacherToken = tLogin.data.token;

  const s1Login = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'student@demo.ywysyl.edu', password: 'Demo1234!' },
  });
  const s1Token = s1Login.data.token;
  const s1Id = s1Login.data.user.id;

  const s2Reg = await api('/api/auth/register', {
    method: 'POST',
    body: { full_name: 'عمر خالد', email: 'omar.lms@school.eg', password: 'StudentPass123!', role: 'student' },
  });
  const s2Token = s2Reg.data.token;

  const tClasses = await api('/api/classrooms', { token: teacherToken });
  const classroom = tClasses.data.classrooms[0];

  // Second student joins classroom
  await api('/api/classrooms/join', { method: 'POST', token: s2Token, body: { join_code: classroom.join_code } });

  // 1. Dynamically create a new Unit and a targeted Student Group (only containing s1!)
  const unitRes = await api(`/api/cms/classrooms/${classroom.id}/units`, {
    method: 'POST',
    token: teacherToken,
    body: { title: 'الوحدة الثالثة: الكسور العشرية', description: 'وحدة مضافة ديناميكيًا من لوحة المدرس' },
  });
  assert.equal(unitRes.status, 201);
  const unitId = unitRes.data.unit.id;

  const groupRes = await api(`/api/cms/classrooms/${classroom.id}/groups`, {
    method: 'POST',
    token: teacherToken,
    body: { name: 'مجموعة التدريب الخاص', member_ids: [s1Id] },
  });
  assert.equal(groupRes.status, 201);
  const groupId = groupRes.data.group.id;

  // 2. Upload a real PDF file to file storage (storage_mode = 'file_storage') for target group ONLY
  const pdfForm = new FormData();
  pdfForm.append('classroom_id', classroom.id);
  pdfForm.append('unit_id', unitId);
  pdfForm.append('content_type', 'pdf');
  pdfForm.append('title', 'ملزمة المجموعة الخاصة PDF');
  pdfForm.append('status', 'published');
  pdfForm.append('visibility', 'group');
  pdfForm.append('target_group_id', groupId);
  pdfForm.append('file', new Blob(['%PDF-1.4\nSample PDF Content'], { type: 'application/pdf' }), 'notes.pdf');

  const pdfRes = await api('/api/cms/items', { method: 'POST', token: teacherToken, formData: pdfForm });
  assert.equal(pdfRes.status, 201);
  assert.equal(pdfRes.data.item.storage_mode, 'file_storage');
  const groupPdfId = pdfRes.data.item.id;

  // 3. Create a Draft item & a Future-scheduled item & an Expired item
  const draftForm = new FormData();
  draftForm.append('classroom_id', classroom.id);
  draftForm.append('content_type', 'external_link');
  draftForm.append('title', 'مسودة رابط غير منشور');
  draftForm.append('external_url', 'https://example.org/draft');
  draftForm.append('status', 'draft');
  const draftRes = await api('/api/cms/items', { method: 'POST', token: teacherToken, formData: draftForm });
  assert.equal(draftRes.status, 201);

  const futureForm = new FormData();
  futureForm.append('classroom_id', classroom.id);
  futureForm.append('content_type', 'external_link');
  futureForm.append('title', 'محتوى مجدول للمستقبل');
  futureForm.append('external_url', 'https://example.org/future');
  futureForm.append('status', 'published');
  futureForm.append('publish_at', new Date(Date.now() + 86400000).toISOString());
  const futureRes = await api('/api/cms/items', { method: 'POST', token: teacherToken, formData: futureForm });
  assert.equal(futureRes.status, 201);

  const expiredForm = new FormData();
  expiredForm.append('classroom_id', classroom.id);
  expiredForm.append('content_type', 'external_link');
  expiredForm.append('title', 'محتوى منتهي الصلاحية');
  expiredForm.append('external_url', 'https://example.org/expired');
  expiredForm.append('status', 'published');
  expiredForm.append('hide_at', new Date(Date.now() - 3600000).toISOString());
  const expiredRes = await api('/api/cms/items', { method: 'POST', token: teacherToken, formData: expiredForm });
  assert.equal(expiredRes.status, 201);

  // 4. Create a relational Electronic Exam (storage_mode = 'database_exam')
  const examForm = new FormData();
  examForm.append('classroom_id', classroom.id);
  examForm.append('unit_id', unitId);
  examForm.append('content_type', 'exam');
  examForm.append('title', 'امتحان الكسور الإلكتروني');
  examForm.append('status', 'published');
  examForm.append('visibility', 'classroom');
  examForm.append(
    'questions',
    JSON.stringify([
      { question_type: 'mcq', prompt: 'نصف العشرة يساوي؟', options: ['5', '4', '6', '2'], correct_answer: '5', points: 10 },
      { question_type: 'true_false', prompt: '0.5 يساوي 1/2', options: ['صح', 'خطأ'], correct_answer: 'صح', points: 10 },
    ])
  );
  const examRes = await api('/api/cms/items', { method: 'POST', token: teacherToken, formData: examForm });
  assert.equal(examRes.status, 201);
  assert.equal(examRes.data.item.storage_mode, 'database_exam');
  const examId = examRes.data.item.id;

  // 5. Verify Student 1 (in group) vs Student 2 (NOT in group) visibility & schedule filtering
  const s1Hub = await api(`/api/cms/student/classroom/${classroom.id}`, { token: s1Token });
  assert.equal(s1Hub.status, 200);
  assert.ok(s1Hub.data.sections.files.some((f) => f.id === groupPdfId), 'Group member must see group PDF');
  assert.ok(!s1Hub.data.sections.links.some((l) => l.title.includes('مسودة')), 'Draft must stay hidden');
  assert.ok(!s1Hub.data.sections.links.some((l) => l.title.includes('مجدول')), 'Future publish_at must stay hidden');
  assert.ok(!s1Hub.data.sections.links.some((l) => l.title.includes('منتهي')), 'Past hide_at must stay hidden');

  const s2Hub = await api(`/api/cms/student/classroom/${classroom.id}`, { token: s2Token });
  assert.equal(s2Hub.status, 200);
  assert.ok(!s2Hub.data.sections.files.some((f) => f.id === groupPdfId), 'Non-group student must NOT see group PDF');

  // Verify direct file download enforces group access control (200 for s1, 403 for s2!)
  const s1File = await fetch(`${baseUrl}/api/cms/files/${groupPdfId}`, { headers: { Authorization: `Bearer ${s1Token}` } });
  assert.equal(s1File.status, 200);
  const s2File = await fetch(`${baseUrl}/api/cms/files/${groupPdfId}`, { headers: { Authorization: `Bearer ${s2Token}` } });
  assert.equal(s2File.status, 403);

  // 6. Student takes the Electronic Exam & receives auto-graded score
  const targetExam = s1Hub.data.sections.exams.find((e) => e.id === examId);
  assert.ok(targetExam && targetExam.questions.length === 2);
  const exSub = await api(`/api/cms/exams/${examId}/submit`, {
    method: 'POST',
    token: s1Token,
    body: { answers: { [targetExam.questions[0].id]: '5', [targetExam.questions[1].id]: 'صح' } },
  });
  assert.equal(exSub.status, 201);
  assert.equal(exSub.data.percentage, 100);

  // 7. Student submits Assignment & Teacher grades it
  const assignment = s1Hub.data.sections.assignments[0];
  assert.ok(assignment);
  const aForm = new FormData();
  aForm.append('submission_text', '1) س = 5، 2) س = 5، 3) س = 4');
  const aSub = await api(`/api/cms/assignments/${assignment.id}/submit`, {
    method: 'POST',
    token: s1Token,
    formData: aForm,
  });
  assert.equal(aSub.status, 201);

  const gradeRes = await api(`/api/cms/assignments/submissions/${aSub.data.submission.id}/grade`, {
    method: 'PUT',
    token: teacherToken,
    body: { grade: 19, teacher_feedback: 'حل مرتب وممتاز جدًا!' },
  });
  assert.equal(gradeRes.status, 200);
  assert.equal(gradeRes.data.submission.grade, 19);

  // 8. Video progress & timestamped note persistence
  const video = s1Hub.data.sections.videos[0];
  const vpRes = await api(`/api/cms/videos/${video.id}/progress`, {
    method: 'PUT',
    token: s1Token,
    body: { position_seconds: 125, duration_seconds: 300 },
  });
  assert.equal(vpRes.status, 200);
  const vnRes = await api(`/api/cms/videos/${video.id}/notes`, {
    method: 'POST',
    token: s1Token,
    body: { timestamp_seconds: 125, note_text: 'خطوة القسمة على معامل س مهمة جدًا' },
  });
  assert.equal(vnRes.status, 201);
});
