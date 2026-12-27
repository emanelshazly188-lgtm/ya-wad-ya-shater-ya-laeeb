/**
 * SQLite Database Initialization (Node.js 26 node:sqlite) + Seeding
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.mjs';
import { generateWithMockProvider } from '../../ai_services/mock_provider.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const SCHEMA_PATH = path.join(ROOT_DIR, 'database', 'schema.sqlite.sql');

export function uid() {
  return crypto.randomUUID();
}

export function randomCode(prefix = '', len = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return prefix ? `${prefix}-${out}` : out;
}

export function openDatabase(dbPath) {
  const targetPath = dbPath || path.join(ROOT_DIR, 'backend', 'data', 'ywysyl.db');
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);
  seedDefaults(db);
  return db;
}

export function seedDefaults(db) {
  // 1. Seed Achievements
  const achievements = [
    ['first_lesson', 'بداية البطل', 'First Mission', 'فتحت أول كشكول ذكي وبدأت رحلتك التعليمية', 'book-open', 20],
    ['quiz_finisher', 'بطل المثابرة', 'Persistence Star', 'أنهيت أول اختبار تفاعلي بنجاح', 'award', 30],
    ['math_star', 'نجم الرياضيات', 'Math Champion', 'حققت 80% أو أكثر في اختبار تعليمي', 'star', 50],
    ['notebook_artist', 'فنان الكشكول', 'Notebook Designer', 'خصّصت كشكولك الذكي بالخط والألوان والملصقات', 'palette', 25],
    ['error_hunter', 'صائد الأخطاء', 'Error Hunter', 'حاولت مجددًا وحسّنت نتيجتك بعد المراجعة', 'target', 35],
    ['focus_hero', 'بطل التركيز', 'Focus Master', 'أكملت جلسة مذاكرة منظمة بتركيز', 'zap', 25],
    ['kind_friend', 'صديق الخير', 'Kindness Champion', 'تعاونت وتعلّمت بروح إيجابية', 'heart', 20],
    ['team_leader', 'قائد الفريق', 'Team Leader', 'انضممت لفصلك الدراسي وشاركت في المهام', 'trophy', 25],
  ];

  const insertAch = db.prepare(`
    INSERT OR IGNORE INTO achievements (id, code, title_ar, title_en, description_ar, icon, xp_reward)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const [code, titleAr, titleEn, desc, icon, xp] of achievements) {
    insertAch.run(uid(), code, titleAr, titleEn, desc, icon, xp);
  }

  // 2. Seed AI Provider Settings (Free-first: Development Mock active by default)
  const providers = [
    ['mock', 'وضع التطوير المحلي (Development Mock)', 1, 1, '', 'local://mock', 'local-structured-v1', 99999, 'ok', 'يعمل محليًا بدون مفتاح API مع شارة توضيحية واضحة.'],
    ['ollama', 'Ollama المحلي المجاني (Local AI)', 0, 0, '', process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434', process.env.OLLAMA_MODEL || 'qwen2.5:7b', 500, 'untested', 'شغّل ollama serve على جهازك ثم اضغط اختبار الاتصال.'],
    ['gemini', 'Google Gemini API', 0, 0, '', 'https://generativelanguage.googleapis.com', process.env.GEMINI_MODEL || 'gemini-2.5-flash', 200, 'untested', 'أدخل مفتاح Gemini API لاختبار الاتصال وتفعيل Vision OCR.'],
    ['openai', 'OpenAI-Compatible API', 0, 0, '', process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1', process.env.OPENAI_MODEL || 'gpt-4o-mini', 200, 'untested', 'أدخل مفتاح OpenAI API لاختبار الاتصال.'],
  ];

  const insertProv = db.prepare(`
    INSERT OR IGNORE INTO ai_provider_settings
      (id, provider, display_name, enabled, is_active, api_key_encrypted, base_url, model_name, daily_request_limit, last_test_status, last_test_message)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const row of providers) {
    insertProv.run(uid(), ...row);
  }

  // 3. Seed Realistic Demo Accounts + Classroom + Published Sample Lesson (only if not yet seeded)
  const existingTeacher = db.prepare('SELECT id FROM users WHERE email = ?').get('teacher@demo.ywysyl.edu');
  if (existingTeacher) {
    seedDemoCmsContent(db);
    return;
  }

  const teacherId = uid();
  const studentId = uid();
  const parentId = uid();
  const adminId = uid();

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, role, preferred_language, onboarding_completed, is_demo)
    VALUES (?, ?, ?, ?, ?, 'ar', 1, 1)
  `);

  insertUser.run(teacherId, 'teacher@demo.ywysyl.edu', hashPassword('Demo1234!'), 'أ. كريم منصور', 'teacher');
  insertUser.run(studentId, 'student@demo.ywysyl.edu', hashPassword('Demo1234!'), 'آدم طارق', 'student');
  insertUser.run(parentId, 'parent@demo.ywysyl.edu', hashPassword('Demo1234!'), 'أ. طارق حسن', 'parent');
  insertUser.run(adminId, 'admin@demo.ywysyl.edu', hashPassword('Admin1234!'), 'مشرف المنصة', 'admin');

  db.prepare(`
    INSERT INTO teacher_profiles (user_id, primary_subject, stages_json, grades_json, school_name, bio)
    VALUES (?, 'الرياضيات', '["preparatory","primary"]', '["الصف الأول الإعدادي","الصف السادس الابتدائي"]', 'مدرسة النيل الحديثة للتعليم الأساسي', 'مدرس رياضيات شغوف بتبسيط الجبر والهندسة بالأمثلة العملية.')
  `).run(teacherId);

  db.prepare(`
    INSERT INTO student_profiles (user_id, stage, grade, curriculum, subjects_json, interests_json, learning_world, theme_id, companion_type, companion_name, xp, level, parent_link_code)
    VALUES (?, 'preparatory', 'الصف الأول الإعدادي', 'المنهج المصري', '["الرياضيات","العلوم","اللغة العربية","اللغة الإنجليزية"]', '["كرة القدم","الأنمي","الروبوتات"]', 'heroes', 'football', 'robot', 'زيكو', 75, 2, 'LINK-ADAM-01')
  `).run(studentId);

  db.prepare(`INSERT INTO parent_profiles (user_id) VALUES (?)`).run(parentId);

  db.prepare(`
    INSERT INTO guardian_child_links (id, parent_id, student_id, status, audio_allowed, animations_allowed, photo_avatar_consent, daily_limit_minutes)
    VALUES (?, ?, ?, 'active', 1, 1, 0, 90)
  `).run(uid(), parentId, studentId);

  // Sample Classroom
  const classroomId = uid();
  db.prepare(`
    INSERT INTO classrooms (id, teacher_id, name, subject, subject_world, stage, grade, description, join_code)
    VALUES (?, ?, 'أبطال الجبر — أولى إعدادي', 'الرياضيات', 'math', 'preparatory', 'الصف الأول الإعدادي', 'فصل تفاعلي لشرح المعادلات والكسور الجبرية بخطوات سهلة.', 'MATH7A')
  `).run(classroomId, teacherId);

  db.prepare(`
    INSERT INTO classroom_memberships (id, classroom_id, student_id)
    VALUES (?, ?, ?)
  `).run(uid(), classroomId, studentId);

  // Sample Published Lesson with bilingual Arabic/English terms & real math equations
  const sampleText = `# تعريف المعادلة الخطية (Linear Equation)
المعادلة هي جملة رياضية تتضمن علامة يساوي (=) بين عبارتين جبريتين.
نهدف عند حل المعادلة إلى إيجاد قيمة المجهول (س أو x) التي تجعل الطرفين متساويين.

# خطوات حل المعادلة من الدرجة الأولى
القاعدة الذهبية: ما نفعله في الطرف الأيمن نفعله في الطرف الأيسر للحفاظ على التوازن.
مثال تطبيقي: 2س + 4 = 10
الخطوة 1: نطرح 4 من الطرفين فنحصل على 2س = 6
الخطوة 2: نقسم الطرفين على 2 فنحصل على س = 3

# التحقق من صحة الحل (Verification)
نعوض بقيمة س = 3 داخل المعادلة الأصلية: 2 × 3 + 4 = 6 + 4 = 10
بما أن الطرف الأيمن يساوي الطرف الأيسر، فإن مجموعة الحل = { 3 }.`;

  const generated = generateWithMockProvider({
    text: sampleText,
    title: 'حل المعادلات الخطية من الدرجة الأولى',
    subject: 'الرياضيات',
    grade: 'الصف الأول الإعدادي',
  });

  const lessonId = uid();
  db.prepare(`
    INSERT INTO lessons (
      id, classroom_id, teacher_id, title, unit_name, subject, stage, grade,
      status, ai_mode, summary_short, summary_detailed,
      faithful_content_json, personalized_content_json, flashcards_json, published_at
    ) VALUES (?, ?, ?, ?, 'الوحدة الأولى: الجبر', 'الرياضيات', 'preparatory', 'الصف الأول الإعدادي',
      'published', 'development_mock', ?, ?, ?, ?, ?, datetime('now'))
  `).run(
    lessonId,
    classroomId,
    teacherId,
    'حل المعادلات الخطية من الدرجة الأولى',
    generated.summary_short,
    generated.summary_detailed,
    JSON.stringify(generated.faithful_pages),
    JSON.stringify(generated.personalized_pages),
    JSON.stringify(generated.flashcards)
  );

  db.prepare(`
    INSERT INTO uploaded_materials (
      id, lesson_id, uploaded_by, original_filename, stored_filename, mime_type,
      file_size_bytes, source_kind, extracted_text_raw, extracted_text_reviewed,
      uncertain_spans_json, ocr_status, ocr_provider
    ) VALUES (?, ?, ?, 'linear-equations-board.txt', 'demo-sample.txt', 'text/plain', ?, 'text', ?, ?, '[]', 'reviewed', 'utf8_text_parser')
  `).run(uid(), lessonId, teacherId, Buffer.byteLength(sampleText, 'utf8'), sampleText, sampleText);

  const quizId = uid();
  db.prepare(`
    INSERT INTO quizzes (id, lesson_id, title, allow_hints, show_immediate_feedback, published)
    VALUES (?, ?, 'تحدي أبطال المعادلات الخطية', 1, 1, 1)
  `).run(quizId, lessonId);

  const insertQ = db.prepare(`
    INSERT INTO quiz_questions (id, quiz_id, order_index, question_type, prompt, options_json, correct_answer, hint, explanation, topic_tag, difficulty)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const curatedQuestions = [
    {
      question_type: 'mcq',
      prompt: 'إذا كانت المعادلة 2س + 4 = 10، فما قيمة س؟',
      options: ['س = 3', 'س = 5', 'س = 7', 'س = 2'],
      correct_answer: 'س = 3',
      hint: 'اطرح 4 من الطرفين أولًا ليصبح لديك 2س = 6، ثم اقسم على 2.',
      explanation: '2س + 4 = 10 ⇐ 2س = 6 ⇐ س = 3. وبالتحقق: 2×3 + 4 = 10.',
      topic_tag: 'خطوات حل المعادلة',
      difficulty: 'easy',
    },
    {
      question_type: 'true_false',
      prompt: 'صح أم خطأ: القاعدة الذهبية في حل المعادلات هي أن ما نفعله في الطرف الأيمن يجب فعله في الطرف الأيسر.',
      options: ['صح', 'خطأ'],
      correct_answer: 'صح',
      hint: 'تذكّر فكرة الميزان المتوازن بين طرفي علامة (=).',
      explanation: 'صحيح! المعادلة مثل الميزان، وأي عملية على طرف واحد فقط تخلّ بالتوازن.',
      topic_tag: 'تعريف المعادلة الخطية',
      difficulty: 'easy',
    },
    {
      question_type: 'fill_blank',
      prompt: 'أكمل: للتحقق من صحة الحل، نعوّض بقيمة المجهول داخل المعادلة ______.',
      options: [],
      correct_answer: 'الأصلية',
      hint: 'تبدأ بـ «الأص...» وهي المعادلة التي بدأنا بها السؤال.',
      explanation: 'نعوّض دائمًا في المعادلة الأصلية للتأكد أن الطرف الأيمن يساوي الأيسر.',
      topic_tag: 'التحقق من صحة الحل',
      difficulty: 'medium',
    },
    {
      question_type: 'mcq',
      prompt: 'ما مجموعة حل المعادلة: 3x - 3 = 9؟',
      options: ['{ 4 }', '{ 2 }', '{ 6 }', '{ 3 }'],
      correct_answer: '{ 4 }',
      hint: 'أضف 3 للطرفين لتصبح 3x = 12 ثم اقسم على 3.',
      explanation: '3x = 12 ⇐ x = 4، وبالتحقق: 3×4 - 3 = 9.',
      topic_tag: 'تطبيقات باللغة الإنجليزية والعربية',
      difficulty: 'medium',
    },
  ];

  curatedQuestions.forEach((q, idx) => {
    insertQ.run(
      uid(),
      quizId,
      idx,
      q.question_type,
      q.prompt,
      JSON.stringify(q.options),
      q.correct_answer,
      q.hint,
      q.explanation,
      q.topic_tag,
      q.difficulty
    );
  });

  // Award welcome achievement to demo student
  const leaderAch = db.prepare("SELECT id FROM achievements WHERE code = 'team_leader'").get();
  if (leaderAch) {
    db.prepare('INSERT OR IGNORE INTO user_achievements (id, user_id, achievement_id) VALUES (?, ?, ?)').run(
      uid(),
      studentId,
      leaderAch.id
    );
  }
  db.prepare('INSERT INTO xp_history (id, user_id, amount, reason) VALUES (?, ?, 75, ?)').run(
    uid(),
    studentId,
    'بداية رحلتك في عالم الأبطال والانضمام لفصل الرياضيات'
  );
  db.prepare('INSERT INTO notifications (id, user_id, title, body, kind) VALUES (?, ?, ?, ?, ?)').run(
    uid(),
    studentId,
    'درس جديد من أ. كريم منصور!',
    'تم نشر درس «حل المعادلات الخطية من الدرجة الأولى» مع كشكول ذكي واختبار تفاعلي.',
    'lesson'
  );

  seedDemoCmsContent(db);
}

function seedDemoCmsContent(db) {
  const existingUnits = db.prepare('SELECT COUNT(*) as c FROM course_units').get();
  if (existingUnits && existingUnits.c > 0) return;

  const classroom = db.prepare("SELECT id, teacher_id FROM classrooms WHERE join_code = 'MATH7A'").get();
  const student = db.prepare("SELECT id FROM users WHERE email = 'student@demo.ywysyl.edu'").get();
  if (!classroom) return;

  const unit1Id = uid();
  const unit2Id = uid();
  db.prepare(
    `INSERT INTO course_units (id, classroom_id, teacher_id, title, description, order_index)
     VALUES (?, ?, ?, 'الوحدة الأولى: الجبر والمعادلات الخطية', 'مفاهيم المعادلات وطرق الحل والتطبيقات العملية.', 1)`
  ).run(unit1Id, classroom.id, classroom.teacher_id);
  db.prepare(
    `INSERT INTO course_units (id, classroom_id, teacher_id, title, description, order_index)
     VALUES (?, ?, ?, 'الوحدة الثانية: النسبة والتناسب والهندسة', 'تطبيقات النسبة ومساحات الأشكال الهندسية.', 2)`
  ).run(unit2Id, classroom.id, classroom.teacher_id);

  // Sample Student Group
  const groupId = uid();
  db.prepare(
    `INSERT INTO student_groups (id, classroom_id, teacher_id, name, description)
     VALUES (?, ?, ?, 'مجموعة أبطال التميز', 'تمارين إضافية وتحديات متقدمة للطلاب المتفوقين.')`
  ).run(groupId, classroom.id, classroom.teacher_id);
  if (student) {
    db.prepare('INSERT OR IGNORE INTO student_group_members (id, group_id, student_id) VALUES (?, ?, ?)').run(
      uid(),
      groupId,
      student.id
    );
  }

  // 1. Video Explanation (YouTube official embed)
  db.prepare(
    `INSERT INTO content_items (
      id, classroom_id, unit_id, teacher_id, title, description, content_type, storage_mode,
      external_url, embed_url, status, visibility
    ) VALUES (?, ?, ?, ?, 'فيديو شرح: حل المعادلات الخطية خطوة بخطوة',
      'شرح مرئي مبسّط لطريقة نقل الحدود والتعويض للتحقق من الحل.',
      'video', 'external_url',
      'https://www.youtube.com/watch?v=9DxrFfMgNuA',
      'https://www.youtube-nocookie.com/embed/9DxrFfMgNuA',
      'published', 'classroom')`
  ).run(uid(), classroom.id, unit1Id, classroom.teacher_id);

  // 2. External Educational Link
  db.prepare(
    `INSERT INTO content_items (
      id, classroom_id, unit_id, teacher_id, title, description, content_type, storage_mode,
      external_url, status, visibility
    ) VALUES (?, ?, ?, ?, 'بنك المعرفة المصري — مصادر الجبر التفاعلية',
      'مصدر إضافي موثوق لاستكشاف تدريبات وتمارين إضافية في الجبر والهندسة.',
      'external_link', 'external_url',
      'https://www.ekb.eg/',
      'published', 'all_students')`
  ).run(uid(), classroom.id, unit1Id, classroom.teacher_id);

  // 3. Assignment with Due Date
  const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    `INSERT INTO content_items (
      id, classroom_id, unit_id, teacher_id, title, description, content_type, storage_mode,
      due_at, max_grade, status, visibility
    ) VALUES (?, ?, ?, ?, 'واجب الوحدة الأولى: 3 مسائل تطبيقية على المعادلات',
      'أوجد قيمة المجهول س في المعادلات الآتية مع كتابة خطوات التحقق:\n1) 4س - 8 = 12\n2) 3س + 5 = 20\n3) 2(س + 1) = 10',
      'assignment', 'external_url',
      ?, 20, 'published', 'classroom')`
  ).run(uid(), classroom.id, unit1Id, classroom.teacher_id, dueDate);

  // 4. Standalone Electronic Exam stored relationally in DB
  const examId = uid();
  db.prepare(
    `INSERT INTO content_items (
      id, classroom_id, unit_id, teacher_id, title, description, content_type, storage_mode,
      max_grade, status, visibility
    ) VALUES (?, ?, ?, ?, 'امتحان إلكتروني سريع: أبطال المعادلات',
      'امتحان تفاعلي مصحّح تلقائيًا لقياس فهمك لخطوات حل المعادلة الخطية.',
      'exam', 'database_exam',
      30, 'published', 'classroom')`
  ).run(examId, classroom.id, unit1Id, classroom.teacher_id);

  const insertQ = db.prepare(
    `INSERT INTO cms_exam_questions (id, content_item_id, order_index, question_type, prompt, options_json, correct_answer, points, hint, explanation)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertQ.run(
    uid(),
    examId,
    0,
    'mcq',
    'ما قيمة س في المعادلة: 5س - 10 = 15؟',
    JSON.stringify(['س = 5', 'س = 3', 'س = 1', 'س = 25']),
    'س = 5',
    10,
    'أضف 10 للطرفين أولًا لتصبح 5س = 25 ثم اقسم على 5.',
    '5س = 25 ⇐ س = 5.'
  );
  insertQ.run(
    uid(),
    examId,
    1,
    'true_false',
    'صح أم خطأ: إذا كانت 2س = 14 فإن قيمة س تساوي 7.',
    JSON.stringify(['صح', 'خطأ']),
    'صح',
    10,
    'اقسم 14 على 2.',
    '14 ÷ 2 = 7، إذن العبارة صحيحة.'
  );
  insertQ.run(
    uid(),
    examId,
    2,
    'fill_blank',
    'أكمل: إذا كان س + 9 = 17 فإن س = ______.',
    JSON.stringify([]),
    '8',
    10,
    'اطرح 9 من 17.',
    '17 - 9 = 8.'
  );
}
