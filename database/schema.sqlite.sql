-- ============================================================================
-- يا واد يا شاطر يا لعيب (Ya Wad Ya Shater Ya Laeeb)
-- SQLite Relational Schema (Node.js 26 built-in node:sqlite)
-- Fully aligned with database/schema.postgres.sql for seamless cloud migration
-- ============================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- 1. Users & Authentication
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'teacher', 'parent', 'admin')),
  preferred_language TEXT NOT NULL DEFAULT 'ar' CHECK (preferred_language IN ('ar', 'en')),
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  accessibility_json TEXT NOT NULL DEFAULT '{"reducedMotion":false,"highContrast":false,"fontScale":1,"audioEnabled":true,"speechRate":1,"companionVisible":true}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS password_recovery_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Role Profiles
CREATE TABLE IF NOT EXISTS student_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'preparatory' CHECK (stage IN ('kindergarten', 'primary', 'preparatory', 'secondary')),
  grade TEXT NOT NULL DEFAULT 'الصف الأول الإعدادي',
  curriculum TEXT NOT NULL DEFAULT 'المنهج المصري',
  subjects_json TEXT NOT NULL DEFAULT '["الرياضيات","العلوم","اللغة العربية","اللغة الإنجليزية"]',
  interests_json TEXT NOT NULL DEFAULT '["كرة القدم","الأنمي"]',
  learning_world TEXT NOT NULL DEFAULT 'heroes' CHECK (learning_world IN ('buds', 'explorers', 'heroes', 'ambition')),
  theme_id TEXT NOT NULL DEFAULT 'anime',
  companion_type TEXT NOT NULL DEFAULT 'robot',
  companion_name TEXT NOT NULL DEFAULT 'زيكو',
  companion_config_json TEXT NOT NULL DEFAULT '{"color":"#2997FF","accent":"#F5B82E","outfit":"scholar","accessory":"visor","voiceLang":"ar-EG","animationIntensity":"normal"}',
  avatar_config_json TEXT NOT NULL DEFAULT '{"style":"anime","skinTone":"#E8B896","hairStyle":"spiky","hairColor":"#1E293B","outfit":"hoodie","outfitColor":"#2997FF","accessory":"glasses","palette":"navy-gold"}',
  xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  parent_link_code TEXT NOT NULL UNIQUE,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teacher_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  primary_subject TEXT NOT NULL DEFAULT 'الرياضيات',
  stages_json TEXT NOT NULL DEFAULT '["preparatory"]',
  grades_json TEXT NOT NULL DEFAULT '["الصف الأول الإعدادي"]',
  school_name TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS parent_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  notification_frequency TEXT NOT NULL DEFAULT 'weekly',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS guardian_child_links (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'revoked')),
  audio_allowed INTEGER NOT NULL DEFAULT 1,
  animations_allowed INTEGER NOT NULL DEFAULT 1,
  photo_avatar_consent INTEGER NOT NULL DEFAULT 0,
  daily_limit_minutes INTEGER NOT NULL DEFAULT 90,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (parent_id, student_id)
);

-- 3. Classrooms & Enrollments
CREATE TABLE IF NOT EXISTS classrooms (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  subject_world TEXT NOT NULL DEFAULT 'math',
  stage TEXT NOT NULL CHECK (stage IN ('kindergarten', 'primary', 'preparatory', 'secondary')),
  grade TEXT NOT NULL,
  description TEXT DEFAULT '',
  join_code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS classroom_memberships (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (classroom_id, student_id)
);

-- 4. Lessons, Uploaded Materials & OCR Review
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  unit_name TEXT DEFAULT 'الوحدة الأولى',
  subject TEXT NOT NULL,
  stage TEXT NOT NULL,
  grade TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed', 'published')),
  ai_mode TEXT NOT NULL DEFAULT 'development_mock',
  summary_short TEXT DEFAULT '',
  summary_detailed TEXT DEFAULT '',
  faithful_content_json TEXT NOT NULL DEFAULT '[]',
  personalized_content_json TEXT NOT NULL DEFAULT '[]',
  flashcards_json TEXT NOT NULL DEFAULT '[]',
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS uploaded_materials (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  uploaded_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  stored_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  source_kind TEXT NOT NULL DEFAULT 'document' CHECK (source_kind IN ('whiteboard_image', 'handwritten_image', 'textbook_image', 'pdf', 'docx', 'pptx', 'text')),
  extracted_text_raw TEXT NOT NULL DEFAULT '',
  extracted_text_reviewed TEXT NOT NULL DEFAULT '',
  uncertain_spans_json TEXT NOT NULL DEFAULT '[]',
  ocr_status TEXT NOT NULL DEFAULT 'pending' CHECK (ocr_status IN ('pending', 'extracted', 'reviewed', 'failed')),
  ocr_provider TEXT NOT NULL DEFAULT 'local_parser',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Student Personalized Smart Notebooks & Templates
CREATE TABLE IF NOT EXISTS student_notebooks (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  notebook_mode TEXT NOT NULL DEFAULT 'faithful' CHECK (notebook_mode IN ('faithful', 'personalized')),
  font_family TEXT NOT NULL DEFAULT 'aref-ruqaa',
  pen_color TEXT NOT NULL DEFAULT '#1E3A8A',
  highlight_color TEXT NOT NULL DEFAULT '#FEF08A',
  paper_style TEXT NOT NULL DEFAULT 'lined' CHECK (paper_style IN ('lined', 'grid', 'blank')),
  heading_style TEXT NOT NULL DEFAULT 'ribbon',
  font_size INTEGER NOT NULL DEFAULT 20,
  stickers_json TEXT NOT NULL DEFAULT '[]',
  personal_notes_json TEXT NOT NULL DEFAULT '[]',
  highlights_json TEXT NOT NULL DEFAULT '[]',
  page_order_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS notebook_templates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  config_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 6. Quizzes, Questions & Submissions
CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  allow_hints INTEGER NOT NULL DEFAULT 1,
  show_immediate_feedback INTEGER NOT NULL DEFAULT 1,
  published INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL DEFAULT 0,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'true_false', 'fill_blank', 'short_answer')),
  prompt TEXT NOT NULL,
  options_json TEXT NOT NULL DEFAULT '[]',
  correct_answer TEXT NOT NULL,
  hint TEXT DEFAULT '',
  explanation TEXT DEFAULT '',
  topic_tag TEXT DEFAULT 'عام',
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard'))
);

CREATE TABLE IF NOT EXISTS quiz_submissions (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers_json TEXT NOT NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  percentage REAL NOT NULL,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  weak_topics_json TEXT NOT NULL DEFAULT '[]',
  companion_reaction_json TEXT NOT NULL DEFAULT '{}',
  submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 7. Progress, Gamification & Notifications
CREATE TABLE IF NOT EXISTS student_progress (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  notebook_opened INTEGER NOT NULL DEFAULT 0,
  quiz_completed INTEGER NOT NULL DEFAULT 0,
  best_score_pct REAL NOT NULL DEFAULT 0,
  mastery_level TEXT NOT NULL DEFAULT 'in_progress' CHECK (mastery_level IN ('not_started', 'in_progress', 'needs_review', 'mastered')),
  time_spent_seconds INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  icon TEXT NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS user_achievements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS xp_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'info',
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 8. Centralized AI Provider Configuration & Sanitized Audit Log (Admin Control)
CREATE TABLE IF NOT EXISTS ai_provider_settings (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL UNIQUE CHECK (provider IN ('mock', 'ollama', 'gemini', 'openai')),
  display_name TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 0,
  api_key_encrypted TEXT DEFAULT '',
  base_url TEXT DEFAULT '',
  model_name TEXT DEFAULT '',
  daily_request_limit INTEGER NOT NULL DEFAULT 200,
  requests_today INTEGER NOT NULL DEFAULT 0,
  last_test_status TEXT DEFAULT 'untested',
  last_test_message TEXT DEFAULT '',
  last_tested_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_request_logs (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  feature TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'fallback', 'error')),
  latency_ms INTEGER NOT NULL DEFAULT 0,
  error_message_ar TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 9. Privacy & Consent Audit Log
CREATE TABLE IF NOT EXISTS consent_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guardian_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  consent_type TEXT NOT NULL,
  granted INTEGER NOT NULL DEFAULT 0,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================================
-- 10. Dynamic Educational Content Management System (LMS)
-- Separates: (1) File Storage paths, (2) External Links, (3) Relational Exams
-- Supports: Dynamic Units, Student Groups, 8 Content Types, Drafts, Scheduling
-- ============================================================================

CREATE TABLE IF NOT EXISTS course_units (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_groups (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_group_members (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (group_id, student_id)
);

CREATE TABLE IF NOT EXISTS content_items (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  unit_id TEXT REFERENCES course_units(id) ON DELETE SET NULL,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  content_type TEXT NOT NULL CHECK (content_type IN ('video', 'exam', 'pdf', 'external_link', 'assignment', 'pdf_exam', 'image', 'audio')),
  storage_mode TEXT NOT NULL CHECK (storage_mode IN ('file_storage', 'external_url', 'database_exam')),
  file_stored_name TEXT DEFAULT '',
  file_original_name TEXT DEFAULT '',
  file_mime_type TEXT DEFAULT '',
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  external_url TEXT DEFAULT '',
  embed_url TEXT DEFAULT '',
  due_at TEXT,
  max_grade REAL NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  visibility TEXT NOT NULL DEFAULT 'classroom' CHECK (visibility IN ('all_students', 'classroom', 'group')),
  target_group_id TEXT REFERENCES student_groups(id) ON DELETE SET NULL,
  publish_at TEXT,
  hide_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cms_exam_questions (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL DEFAULT 0,
  question_type TEXT NOT NULL DEFAULT 'mcq' CHECK (question_type IN ('mcq', 'true_false', 'fill_blank', 'short_answer')),
  prompt TEXT NOT NULL,
  options_json TEXT NOT NULL DEFAULT '[]',
  correct_answer TEXT NOT NULL,
  points REAL NOT NULL DEFAULT 1,
  hint TEXT DEFAULT '',
  explanation TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS cms_exam_submissions (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers_json TEXT NOT NULL,
  score REAL NOT NULL,
  max_score REAL NOT NULL,
  percentage REAL NOT NULL,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assignment_submissions (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  submission_text TEXT DEFAULT '',
  file_stored_name TEXT DEFAULT '',
  file_original_name TEXT DEFAULT '',
  file_mime_type TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded')),
  grade REAL,
  teacher_feedback TEXT DEFAULT '',
  submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
  graded_at TEXT,
  UNIQUE (content_item_id, student_id)
);

CREATE TABLE IF NOT EXISTS video_progress (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position_seconds REAL NOT NULL DEFAULT 0,
  duration_seconds REAL NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (content_item_id, student_id)
);

CREATE TABLE IF NOT EXISTS video_notes (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  timestamp_seconds REAL NOT NULL DEFAULT 0,
  note_text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
