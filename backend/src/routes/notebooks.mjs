import express from 'express';
import { requireRole } from '../auth.mjs';
import { uid } from '../db.mjs';
import { awardAchievement } from './classrooms.mjs';

function assertLessonAccess(db, user, lessonId) {
  const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId);
  if (!lesson) return { error: 'الدرس غير موجود.', status: 404 };

  if (user.role === 'teacher') {
    if (lesson.teacher_id !== user.id) {
      return { error: 'غير مصرح لك بالوصول إلى هذا الدرس.', status: 403 };
    }
    return { lesson };
  }

  if (user.role === 'student') {
    if (lesson.status !== 'published') {
      return { error: 'هذا الدرس لم يُنشر بعد من قِبل المدرس.', status: 403 };
    }
    const member = db
      .prepare('SELECT id FROM classroom_memberships WHERE classroom_id = ? AND student_id = ?')
      .get(lesson.classroom_id, user.id);
    if (!member) {
      return { error: 'يجب الانضمام إلى الفصل أولًا لفتح هذا الدرس.', status: 403 };
    }
    return { lesson };
  }

  return { error: 'غير مصرح لك بالوصول.', status: 403 };
}

export function createNotebooksRouter(db, requireAuth) {
  const router = express.Router();

  router.get('/lesson/:lessonId', requireAuth, (req, res) => {
    const check = assertLessonAccess(db, req.user, req.params.lessonId);
    if (check.error) return res.status(check.status).json({ error: check.error });
    const { lesson } = check;

    let notebook = null;
    let achievementEarned = null;

    if (req.user.role === 'student') {
      notebook = db
        .prepare('SELECT * FROM student_notebooks WHERE student_id = ? AND lesson_id = ?')
        .get(req.user.id, lesson.id);

      if (!notebook) {
        const nbId = uid();
        db.prepare(`INSERT INTO student_notebooks (id, student_id, lesson_id) VALUES (?, ?, ?)`).run(
          nbId,
          req.user.id,
          lesson.id
        );
        notebook = db.prepare('SELECT * FROM student_notebooks WHERE id = ?').get(nbId);
      }

      // Track lesson open in student_progress
      const prog = db
        .prepare('SELECT id FROM student_progress WHERE student_id = ? AND lesson_id = ?')
        .get(req.user.id, lesson.id);
      if (!prog) {
        db.prepare(
          `INSERT INTO student_progress (id, student_id, lesson_id, notebook_opened, mastery_level)
           VALUES (?, ?, ?, 1, 'in_progress')`
        ).run(uid(), req.user.id, lesson.id);
      } else {
        db.prepare(
          `UPDATE student_progress SET notebook_opened = 1, last_accessed_at = datetime('now') WHERE id = ?`
        ).run(prog.id);
      }

      achievementEarned = awardAchievement(db, req.user.id, 'first_lesson');
    }

    const material = db
      .prepare('SELECT original_filename, source_kind, ocr_provider FROM uploaded_materials WHERE lesson_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(lesson.id);

    const classroom = db.prepare('SELECT id, name, subject, subject_world, grade FROM classrooms WHERE id = ?').get(lesson.classroom_id);

    return res.json({
      classroom,
      lesson: {
        id: lesson.id,
        title: lesson.title,
        unit_name: lesson.unit_name,
        subject: lesson.subject,
        stage: lesson.stage,
        grade: lesson.grade,
        status: lesson.status,
        ai_mode: lesson.ai_mode,
        summary_short: lesson.summary_short,
        summary_detailed: lesson.summary_detailed,
        faithful_pages: JSON.parse(lesson.faithful_content_json || '[]'),
        personalized_pages: JSON.parse(lesson.personalized_content_json || '[]'),
        flashcards: JSON.parse(lesson.flashcards_json || '[]'),
        published_at: lesson.published_at,
        source_material: material || null,
      },
      notebook: notebook
        ? {
            id: notebook.id,
            notebook_mode: notebook.notebook_mode,
            font_family: notebook.font_family,
            pen_color: notebook.pen_color,
            highlight_color: notebook.highlight_color,
            paper_style: notebook.paper_style,
            heading_style: notebook.heading_style,
            font_size: notebook.font_size,
            stickers: JSON.parse(notebook.stickers_json || '[]'),
            personal_notes: JSON.parse(notebook.personal_notes_json || '[]'),
            highlights: JSON.parse(notebook.highlights_json || '[]'),
            page_order: JSON.parse(notebook.page_order_json || '[]'),
            updated_at: notebook.updated_at,
          }
        : null,
      achievement_earned: achievementEarned,
    });
  });

  router.put('/lesson/:lessonId', requireAuth, requireRole('student'), (req, res) => {
    const check = assertLessonAccess(db, req.user, req.params.lessonId);
    if (check.error) return res.status(check.status).json({ error: check.error });

    const body = req.body || {};
    let existing = db
      .prepare('SELECT * FROM student_notebooks WHERE student_id = ? AND lesson_id = ?')
      .get(req.user.id, req.params.lessonId);

    if (!existing) {
      const nbId = uid();
      db.prepare(`INSERT INTO student_notebooks (id, student_id, lesson_id) VALUES (?, ?, ?)`).run(
        nbId,
        req.user.id,
        req.params.lessonId
      );
      existing = db.prepare('SELECT * FROM student_notebooks WHERE id = ?').get(nbId);
    }

    const mode = ['faithful', 'personalized'].includes(body.notebook_mode) ? body.notebook_mode : existing.notebook_mode;
    const paper = ['lined', 'grid', 'blank'].includes(body.paper_style) ? body.paper_style : existing.paper_style;
    const fontSize = body.font_size !== undefined ? Math.max(14, Math.min(32, Number(body.font_size))) : existing.font_size;

    db.prepare(
      `UPDATE student_notebooks SET
        notebook_mode = ?,
        font_family = ?,
        pen_color = ?,
        highlight_color = ?,
        paper_style = ?,
        heading_style = ?,
        font_size = ?,
        stickers_json = ?,
        personal_notes_json = ?,
        highlights_json = ?,
        page_order_json = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      mode,
      body.font_family || existing.font_family,
      body.pen_color || existing.pen_color,
      body.highlight_color || existing.highlight_color,
      paper,
      body.heading_style || existing.heading_style,
      fontSize,
      body.stickers ? JSON.stringify(body.stickers) : existing.stickers_json,
      body.personal_notes ? JSON.stringify(body.personal_notes) : existing.personal_notes_json,
      body.highlights ? JSON.stringify(body.highlights) : existing.highlights_json,
      body.page_order ? JSON.stringify(body.page_order) : existing.page_order_json,
      existing.id
    );

    const earned = awardAchievement(db, req.user.id, 'notebook_artist');
    const updated = db.prepare('SELECT * FROM student_notebooks WHERE id = ?').get(existing.id);

    return res.json({
      message: 'تم حفظ تخصيص كشكولك الذكي في حسابك بنجاح!',
      notebook: {
        id: updated.id,
        notebook_mode: updated.notebook_mode,
        font_family: updated.font_family,
        pen_color: updated.pen_color,
        highlight_color: updated.highlight_color,
        paper_style: updated.paper_style,
        heading_style: updated.heading_style,
        font_size: updated.font_size,
        stickers: JSON.parse(updated.stickers_json || '[]'),
        personal_notes: JSON.parse(updated.personal_notes_json || '[]'),
        highlights: JSON.parse(updated.highlights_json || '[]'),
        page_order: JSON.parse(updated.page_order_json || '[]'),
        updated_at: updated.updated_at,
      },
      achievement_earned: earned,
    });
  });

  router.get('/templates', requireAuth, (req, res) => {
    const rows = db
      .prepare('SELECT id, name, config_json, created_at FROM notebook_templates WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user.id)
      .map((r) => ({ id: r.id, name: r.name, config: JSON.parse(r.config_json || '{}'), created_at: r.created_at }));
    return res.json({ templates: rows });
  });

  router.post('/templates', requireAuth, (req, res) => {
    const { name, config } = req.body || {};
    if (!name || !config) {
      return res.status(400).json({ error: 'يرجى إدخال اسم القالب وإعداداته.' });
    }
    const id = uid();
    db.prepare('INSERT INTO notebook_templates (id, user_id, name, config_json) VALUES (?, ?, ?, ?)').run(
      id,
      req.user.id,
      String(name).trim(),
      JSON.stringify(config)
    );
    return res.status(201).json({ id, name: String(name).trim(), config });
  });

  return router;
}
