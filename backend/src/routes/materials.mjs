import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import multer from 'multer';
import { requireRole, decryptSecret } from '../auth.mjs';
import { uid } from '../db.mjs';
import { extractMaterialContent } from '../../../ai_services/ocr_extractor.mjs';
import { generateEducationalBundle } from '../../../ai_services/provider_interface.mjs';

const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.txt', '.md', '.docx', '.pptx']);

export function getActiveAiProvider(db) {
  const row = db.prepare('SELECT * FROM ai_provider_settings WHERE is_active = 1 LIMIT 1').get();
  if (!row) {
    return {
      provider: 'mock',
      display_name: 'Development Mock',
      enabled: 1,
      apiKey: '',
      base_url: 'local://mock',
      model_name: 'local-structured-v1',
      daily_request_limit: 99999,
      requests_today: 0,
    };
  }
  return {
    ...row,
    apiKey: decryptSecret(row.api_key_encrypted),
  };
}

export function createMaterialsRouter(db, requireAuth, uploadDir) {
  const router = express.Router();
  fs.mkdirSync(uploadDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, `${Date.now()}-${uid().slice(0, 8)}${ext}`);
    },
  });

  const maxBytes = (Number(process.env.MAX_UPLOAD_MB) || 25) * 1024 * 1024;
  const upload = multer({
    storage,
    limits: { fileSize: maxBytes },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return cb(
          new Error(
            'نوع الملف غير مدعوم. الأنواع المدعومة: صور السبورة (PNG/JPG/WEBP)، ملفات PDF، ملفات Word/PowerPoint، والملفات النصية (TXT/MD).'
          )
        );
      }
      cb(null, true);
    },
  });

  // Upload lesson file (or raw whiteboard text) -> Extract & OCR -> Save draft lesson
  router.post(
    '/upload',
    requireAuth,
    requireRole('teacher'),
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          return res.status(400).json({ error: err.message || 'فشل رفع الملف.' });
        }
        next();
      });
    },
    async (req, res) => {
      try {
        const { classroom_id, title, unit_name = 'الوحدة الأولى', manual_text = '' } = req.body || {};
        if (!classroom_id || !title) {
          return res.status(400).json({ error: 'يرجى اختيار الفصل وإدخال عنوان الدرس.' });
        }

        const classroom = db
          .prepare('SELECT * FROM classrooms WHERE id = ? AND teacher_id = ?')
          .get(classroom_id, req.user.id);
        if (!classroom) {
          return res.status(404).json({ error: 'الفصل غير موجود أو لا يخص حسابك.' });
        }

        let extracted;
        let origName = 'whiteboard-notes.txt';
        let storedName = '';
        let mimeType = 'text/plain';
        let sizeBytes = 0;

        if (req.file) {
          origName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
          storedName = req.file.filename;
          mimeType = req.file.mimetype;
          sizeBytes = req.file.size;
          const activeProvider = getActiveAiProvider(db);
          extracted = await extractMaterialContent({
            filePath: req.file.path,
            originalFilename: origName,
            mimeType,
            manualHintText: String(manual_text || ''),
            activeProviderConfig: activeProvider,
          });
        } else if (String(manual_text || '').trim().length > 0) {
          const textBody = String(manual_text).trim();
          storedName = `${Date.now()}-${uid().slice(0, 8)}.txt`;
          const target = path.join(uploadDir, storedName);
          fs.writeFileSync(target, textBody, 'utf8');
          sizeBytes = Buffer.byteLength(textBody, 'utf8');
          extracted = await extractMaterialContent({
            filePath: target,
            originalFilename: origName,
            mimeType: 'text/plain',
          });
        } else {
          return res.status(400).json({ error: 'يرجى رفع صورة سبورة/ملف PDF/ملف نصي أو كتابة نص الدرس.' });
        }

        const lessonId = uid();
        db.prepare(
          `INSERT INTO lessons (id, classroom_id, teacher_id, title, unit_name, subject, stage, grade, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft')`
        ).run(
          lessonId,
          classroom.id,
          req.user.id,
          String(title).trim(),
          String(unit_name).trim(),
          classroom.subject,
          classroom.stage,
          classroom.grade
        );

        const materialId = uid();
        db.prepare(
          `INSERT INTO uploaded_materials (
            id, lesson_id, uploaded_by, original_filename, stored_filename, mime_type,
            file_size_bytes, source_kind, extracted_text_raw, extracted_text_reviewed,
            uncertain_spans_json, ocr_status, ocr_provider
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          materialId,
          lessonId,
          req.user.id,
          origName,
          storedName,
          mimeType,
          sizeBytes,
          extracted.source_kind,
          extracted.extracted_text_raw,
          extracted.extracted_text_raw,
          JSON.stringify(extracted.uncertain_spans || []),
          extracted.ocr_status,
          extracted.ocr_provider
        );

        const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId);
        const material = db.prepare('SELECT * FROM uploaded_materials WHERE id = ?').get(materialId);

        return res.status(201).json({
          lesson,
          material: {
            ...material,
            uncertain_spans: JSON.parse(material.uncertain_spans_json || '[]'),
          },
        });
      } catch (err) {
        return res.status(500).json({ error: `حدث خطأ أثناء استخراج محتوى الملف: ${err.message}` });
      }
    }
  );

  // Get full draft/published lesson studio data for teacher
  router.get('/lessons/:lessonId', requireAuth, requireRole('teacher'), (req, res) => {
    const lesson = db
      .prepare('SELECT * FROM lessons WHERE id = ? AND teacher_id = ?')
      .get(req.params.lessonId, req.user.id);
    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود.' });

    const material = db
      .prepare('SELECT * FROM uploaded_materials WHERE lesson_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(lesson.id);
    const quiz = db.prepare('SELECT * FROM quizzes WHERE lesson_id = ? ORDER BY created_at DESC LIMIT 1').get(lesson.id);
    const questions = quiz
      ? db
          .prepare('SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC')
          .all(quiz.id)
          .map((q) => ({ ...q, options: JSON.parse(q.options_json || '[]') }))
      : [];

    return res.json({
      lesson: {
        ...lesson,
        faithful_pages: JSON.parse(lesson.faithful_content_json || '[]'),
        personalized_pages: JSON.parse(lesson.personalized_content_json || '[]'),
        flashcards: JSON.parse(lesson.flashcards_json || '[]'),
      },
      material: material
        ? { ...material, uncertain_spans: JSON.parse(material.uncertain_spans_json || '[]') }
        : null,
      quiz: quiz ? { ...quiz, questions } : null,
    });
  });

  // Save teacher's OCR review & corrections
  router.put('/lessons/:lessonId/ocr-review', requireAuth, requireRole('teacher'), (req, res) => {
    const lesson = db
      .prepare('SELECT * FROM lessons WHERE id = ? AND teacher_id = ?')
      .get(req.params.lessonId, req.user.id);
    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود.' });

    const reviewedText = String(req.body?.extracted_text_reviewed || '').trim();
    if (!reviewedText) {
      return res.status(400).json({ error: 'لا يمكن حفظ نص فارغ للمراجعة.' });
    }

    const material = db
      .prepare('SELECT id FROM uploaded_materials WHERE lesson_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(lesson.id);
    if (!material) return res.status(404).json({ error: 'لا يوجد ملف مرفوع لهذا الدرس.' });

    db.prepare(
      `UPDATE uploaded_materials
       SET extracted_text_reviewed = ?, uncertain_spans_json = '[]', ocr_status = 'reviewed'
       WHERE id = ?`
    ).run(reviewedText, material.id);

    return res.json({
      message: 'تم اعتماد مراجعة النص المستخرج بنجاح. يمكنك الآن توليد الكشكول والأسئلة.',
      extracted_text_reviewed: reviewedText,
      ocr_status: 'reviewed',
    });
  });

  // Generate Smart Notebook + Summary + Flashcards + Practice Quiz from reviewed OCR text
  router.post('/lessons/:lessonId/generate', requireAuth, requireRole('teacher'), async (req, res) => {
    try {
      const lesson = db
        .prepare('SELECT * FROM lessons WHERE id = ? AND teacher_id = ?')
        .get(req.params.lessonId, req.user.id);
      if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود.' });

      const material = db
        .prepare('SELECT * FROM uploaded_materials WHERE lesson_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(lesson.id);
      const sourceText = (req.body?.reviewed_text || material?.extracted_text_reviewed || material?.extracted_text_raw || '').trim();
      if (!sourceText) {
        return res.status(400).json({ error: 'يرجى التأكد من وجود نص مراجَع للدرس قبل التوليد.' });
      }

      if (material && req.body?.reviewed_text) {
        db.prepare("UPDATE uploaded_materials SET extracted_text_reviewed = ?, ocr_status = 'reviewed' WHERE id = ?").run(
          sourceText,
          material.id
        );
      }

      const activeProvider = getActiveAiProvider(db);
      const bundle = await generateEducationalBundle({
        text: sourceText,
        title: lesson.title,
        subject: lesson.subject,
        grade: lesson.grade,
        activeProvider,
        onLog: (entry) => {
          db.prepare(
            `INSERT INTO ai_request_logs (id, provider, feature, status, latency_ms, error_message_ar)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).run(uid(), entry.provider, entry.feature, entry.status, entry.latency_ms, entry.error_message_ar || '');
          if (entry.status === 'success' && entry.provider !== 'mock') {
            db.prepare('UPDATE ai_provider_settings SET requests_today = requests_today + 1 WHERE provider = ?').run(
              entry.provider
            );
          }
        },
      });

      db.prepare(
        `UPDATE lessons SET
          status = 'reviewed',
          ai_mode = ?,
          summary_short = ?,
          summary_detailed = ?,
          faithful_content_json = ?,
          personalized_content_json = ?,
          flashcards_json = ?,
          updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        bundle.ai_mode,
        bundle.summary_short || '',
        bundle.summary_detailed || '',
        JSON.stringify(bundle.faithful_pages || []),
        JSON.stringify(bundle.personalized_pages || []),
        JSON.stringify(bundle.flashcards || []),
        lesson.id
      );

      // Replace existing draft quiz for this lesson
      const existingQuiz = db.prepare('SELECT id FROM quizzes WHERE lesson_id = ?').get(lesson.id);
      let quizId;
      if (existingQuiz) {
        quizId = existingQuiz.id;
        db.prepare('DELETE FROM quiz_questions WHERE quiz_id = ?').run(quizId);
      } else {
        quizId = uid();
        db.prepare(
          `INSERT INTO quizzes (id, lesson_id, title, allow_hints, show_immediate_feedback, published)
           VALUES (?, ?, ?, 1, 1, 0)`
        ).run(quizId, lesson.id, `اختبار تدريبي: ${lesson.title}`);
      }

      const insertQ = db.prepare(
        `INSERT INTO quiz_questions (id, quiz_id, order_index, question_type, prompt, options_json, correct_answer, hint, explanation, topic_tag, difficulty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      (bundle.questions || []).forEach((q, idx) => {
        const qType = ['mcq', 'true_false', 'fill_blank', 'short_answer'].includes(q.question_type)
          ? q.question_type
          : 'mcq';
        insertQ.run(
          uid(),
          quizId,
          idx,
          qType,
          String(q.prompt || '').trim(),
          JSON.stringify(Array.isArray(q.options) ? q.options : []),
          String(q.correct_answer || '').trim(),
          String(q.hint || ''),
          String(q.explanation || ''),
          String(q.topic_tag || lesson.title),
          ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium'
        );
      });

      const savedQuestions = db
        .prepare('SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC')
        .all(quizId)
        .map((q) => ({ ...q, options: JSON.parse(q.options_json || '[]') }));

      return res.json({
        message: 'تم توليد الكشكول الذكي والأسئلة بنجاح! راجعها ثم اضغط «اعتماد ونشر للطلاب».',
        ai_mode: bundle.ai_mode,
        summary_short: bundle.summary_short,
        summary_detailed: bundle.summary_detailed,
        faithful_pages: bundle.faithful_pages,
        personalized_pages: bundle.personalized_pages,
        flashcards: bundle.flashcards,
        quiz: {
          id: quizId,
          title: `اختبار تدريبي: ${lesson.title}`,
          questions: savedQuestions,
        },
      });
    } catch (err) {
      return res.status(500).json({ error: `تعذر توليد المحتوى التعليمي: ${err.message}` });
    }
  });

  // Teacher edits generated summary/questions before publishing
  router.put('/lessons/:lessonId/review-content', requireAuth, requireRole('teacher'), (req, res) => {
    const lesson = db
      .prepare('SELECT * FROM lessons WHERE id = ? AND teacher_id = ?')
      .get(req.params.lessonId, req.user.id);
    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود.' });

    const { title, summary_short, faithful_pages, personalized_pages, questions, allow_hints } = req.body || {};

    db.prepare(
      `UPDATE lessons SET
        title = ?,
        summary_short = ?,
        faithful_content_json = ?,
        personalized_content_json = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      title || lesson.title,
      summary_short ?? lesson.summary_short,
      faithful_pages ? JSON.stringify(faithful_pages) : lesson.faithful_content_json,
      personalized_pages ? JSON.stringify(personalized_pages) : lesson.personalized_content_json,
      lesson.id
    );

    const quiz = db.prepare('SELECT id FROM quizzes WHERE lesson_id = ?').get(lesson.id);
    if (quiz) {
      if (allow_hints !== undefined) {
        db.prepare('UPDATE quizzes SET allow_hints = ? WHERE id = ?').run(allow_hints ? 1 : 0, quiz.id);
      }
      if (Array.isArray(questions)) {
        db.prepare('DELETE FROM quiz_questions WHERE quiz_id = ?').run(quiz.id);
        const insertQ = db.prepare(
          `INSERT INTO quiz_questions (id, quiz_id, order_index, question_type, prompt, options_json, correct_answer, hint, explanation, topic_tag, difficulty)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        questions.forEach((q, idx) => {
          insertQ.run(
            uid(),
            quiz.id,
            idx,
            q.question_type || 'mcq',
            String(q.prompt || ''),
            JSON.stringify(q.options || []),
            String(q.correct_answer || ''),
            String(q.hint || ''),
            String(q.explanation || ''),
            String(q.topic_tag || 'عام'),
            q.difficulty || 'medium'
          );
        });
      }
    }

    return res.json({ message: 'تم حفظ تعديلات المدرس بنجاح.' });
  });

  // Teacher approves & publishes the lesson + quiz to enrolled classroom students
  router.post('/lessons/:lessonId/publish', requireAuth, requireRole('teacher'), (req, res) => {
    const lesson = db
      .prepare('SELECT * FROM lessons WHERE id = ? AND teacher_id = ?')
      .get(req.params.lessonId, req.user.id);
    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود.' });

    const faithful = JSON.parse(lesson.faithful_content_json || '[]');
    if (faithful.length === 0) {
      return res.status(400).json({ error: 'يرجى توليد ومراجعة محتوى الكشكول أولًا قبل النشر.' });
    }

    db.prepare(
      `UPDATE lessons SET status = 'published', published_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
    ).run(lesson.id);
    db.prepare('UPDATE quizzes SET published = 1 WHERE lesson_id = ?').run(lesson.id);

    // Notify enrolled students
    const members = db
      .prepare('SELECT student_id FROM classroom_memberships WHERE classroom_id = ?')
      .all(lesson.classroom_id);
    const insertNotif = db.prepare(
      `INSERT INTO notifications (id, user_id, title, body, kind) VALUES (?, ?, ?, ?, 'lesson')`
    );
    for (const m of members) {
      insertNotif.run(
        uid(),
        m.student_id,
        `درس جديد: ${lesson.title}`,
        `نشر مدرسك درس «${lesson.title}» مع الكشكول الذكي والاختبار التفاعلي. افتحه الآن!`,
      );
    }

    const updated = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lesson.id);
    return res.json({
      message: `تم اعتماد ونشر درس «${lesson.title}» للطلاب بنجاح!`,
      lesson: updated,
      notified_students: members.length,
    });
  });

  return router;
}
