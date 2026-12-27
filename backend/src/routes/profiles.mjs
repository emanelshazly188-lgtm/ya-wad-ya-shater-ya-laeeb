import express from 'express';
import { requireRole } from '../auth.mjs';
import { uid } from '../db.mjs';
import { buildUserPayload } from './auth.mjs';

const STAGE_TO_WORLD = {
  kindergarten: 'buds',
  primary: 'explorers',
  preparatory: 'heroes',
  secondary: 'ambition',
};

export function createProfilesRouter(db, requireAuth) {
  const router = express.Router();

  router.put('/student', requireAuth, requireRole('student'), (req, res) => {
    const body = req.body || {};
    const existing = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(req.user.id);
    if (!existing) return res.status(404).json({ error: 'ملف الطالب غير موجود.' });

    const stage = ['kindergarten', 'primary', 'preparatory', 'secondary'].includes(body.stage)
      ? body.stage
      : existing.stage;
    const learningWorld = ['buds', 'explorers', 'heroes', 'ambition'].includes(body.learning_world)
      ? body.learning_world
      : STAGE_TO_WORLD[stage] || existing.learning_world;

    db.prepare(
      `UPDATE student_profiles SET
        stage = ?,
        grade = ?,
        curriculum = ?,
        subjects_json = ?,
        interests_json = ?,
        learning_world = ?,
        theme_id = ?,
        companion_type = ?,
        companion_name = ?,
        companion_config_json = ?,
        avatar_config_json = ?,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      stage,
      body.grade ?? existing.grade,
      body.curriculum ?? existing.curriculum,
      body.subjects ? JSON.stringify(body.subjects) : existing.subjects_json,
      body.interests ? JSON.stringify(body.interests) : existing.interests_json,
      learningWorld,
      body.theme_id ?? existing.theme_id,
      body.companion_type ?? existing.companion_type,
      body.companion_name ?? existing.companion_name,
      body.companion_config ? JSON.stringify(body.companion_config) : existing.companion_config_json,
      body.avatar_config ? JSON.stringify(body.avatar_config) : existing.avatar_config_json,
      req.user.id
    );

    const lang = body.preferred_language === 'en' ? 'en' : body.preferred_language === 'ar' ? 'ar' : req.user.preferred_language;
    const acc = body.accessibility
      ? JSON.stringify({ ...JSON.parse(req.user.accessibility_json || '{}'), ...body.accessibility })
      : req.user.accessibility_json;

    db.prepare(
      `UPDATE users SET
        full_name = ?,
        preferred_language = ?,
        accessibility_json = ?,
        onboarding_completed = 1,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(body.full_name || req.user.full_name, lang, acc, req.user.id);

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    return res.json(buildUserPayload(db, updatedUser));
  });

  router.put('/teacher', requireAuth, requireRole('teacher'), (req, res) => {
    const body = req.body || {};
    const existing = db.prepare('SELECT * FROM teacher_profiles WHERE user_id = ?').get(req.user.id);
    if (!existing) return res.status(404).json({ error: 'ملف المدرس غير موجود.' });

    db.prepare(
      `UPDATE teacher_profiles SET
        primary_subject = ?,
        stages_json = ?,
        grades_json = ?,
        school_name = ?,
        bio = ?,
        updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      body.primary_subject ?? existing.primary_subject,
      body.stages ? JSON.stringify(body.stages) : existing.stages_json,
      body.grades ? JSON.stringify(body.grades) : existing.grades_json,
      body.school_name ?? existing.school_name,
      body.bio ?? existing.bio,
      req.user.id
    );

    const lang = body.preferred_language === 'en' ? 'en' : body.preferred_language === 'ar' ? 'ar' : req.user.preferred_language;
    db.prepare(
      `UPDATE users SET
        full_name = ?,
        preferred_language = ?,
        onboarding_completed = 1,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(body.full_name || req.user.full_name, lang, req.user.id);

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    return res.json(buildUserPayload(db, updatedUser));
  });

  router.put('/parent', requireAuth, requireRole('parent'), (req, res) => {
    const body = req.body || {};
    db.prepare(
      `UPDATE parent_profiles SET notification_frequency = ?, updated_at = datetime('now') WHERE user_id = ?`
    ).run(body.notification_frequency || 'weekly', req.user.id);

    db.prepare(
      `UPDATE users SET full_name = ?, onboarding_completed = 1, updated_at = datetime('now') WHERE id = ?`
    ).run(body.full_name || req.user.full_name, req.user.id);

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    return res.json(buildUserPayload(db, updatedUser));
  });

  router.put('/accessibility', requireAuth, (req, res) => {
    const body = req.body || {};
    const currentAcc = JSON.parse(req.user.accessibility_json || '{}');
    const nextAcc = { ...currentAcc, ...(body.accessibility || {}) };
    const lang = body.preferred_language === 'en' ? 'en' : body.preferred_language === 'ar' ? 'ar' : req.user.preferred_language;

    db.prepare(
      `UPDATE users SET preferred_language = ?, accessibility_json = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(lang, JSON.stringify(nextAcc), req.user.id);

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    return res.json(buildUserPayload(db, updatedUser));
  });

  // Parent links child via student's unique parent_link_code
  router.post('/parent/link-child', requireAuth, requireRole('parent'), (req, res) => {
    const code = String(req.body?.parent_link_code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'يرجى إدخال كود ربط الطالب.' });
    }
    const studentProfile = db
      .prepare('SELECT user_id FROM student_profiles WHERE UPPER(parent_link_code) = ?')
      .get(code);
    if (!studentProfile) {
      return res.status(404).json({ error: 'كود الربط غير صحيح. تأكد من الكود الظاهر في حساب الطالب.' });
    }

    const existing = db
      .prepare('SELECT id FROM guardian_child_links WHERE parent_id = ? AND student_id = ?')
      .get(req.user.id, studentProfile.user_id);

    if (existing) {
      db.prepare("UPDATE guardian_child_links SET status = 'active' WHERE id = ?").run(existing.id);
    } else {
      db.prepare(
        `INSERT INTO guardian_child_links (id, parent_id, student_id, status) VALUES (?, ?, ?, 'active')`
      ).run(uid(), req.user.id, studentProfile.user_id);
    }

    db.prepare(
      `INSERT INTO consent_records (id, user_id, guardian_id, consent_type, granted)
       VALUES (?, ?, ?, 'guardian_account_link', 1)`
    ).run(uid(), studentProfile.user_id, req.user.id);

    db.prepare("UPDATE users SET onboarding_completed = 1 WHERE id = ?").run(req.user.id);

    const studentUser = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(studentProfile.user_id);
    return res.status(201).json({
      message: `تم ربط حساب الطالب «${studentUser.full_name}» بحساب ولي الأمر بنجاح.`,
      student_id: studentUser.id,
      student_name: studentUser.full_name,
    });
  });

  router.get('/parent/children', requireAuth, requireRole('parent'), (req, res) => {
    const links = db
      .prepare(
        `SELECT g.*, u.full_name, u.email, sp.stage, sp.grade, sp.learning_world, sp.theme_id,
                sp.companion_name, sp.xp, sp.level, sp.parent_link_code
         FROM guardian_child_links g
         JOIN users u ON u.id = g.student_id
         JOIN student_profiles sp ON sp.user_id = g.student_id
         WHERE g.parent_id = ? AND g.status = 'active'`
      )
      .all(req.user.id);

    const children = links.map((child) => {
      const progressRows = db
        .prepare(
          `SELECT sp.*, l.title as lesson_title, l.subject
           FROM student_progress sp
           JOIN lessons l ON l.id = sp.lesson_id
           WHERE sp.student_id = ?
           ORDER BY sp.last_accessed_at DESC`
        )
        .all(child.student_id);

      const submissions = db
        .prepare(
          `SELECT qs.id, qs.score, qs.max_score, qs.percentage, qs.weak_topics_json, qs.submitted_at,
                  l.title as lesson_title, l.subject
           FROM quiz_submissions qs
           JOIN lessons l ON l.id = qs.lesson_id
           WHERE qs.student_id = ?
           ORDER BY qs.submitted_at DESC LIMIT 10`
        )
        .all(child.student_id)
        .map((s) => ({ ...s, weak_topics: JSON.parse(s.weak_topics_json || '[]') }));

      const classrooms = db
        .prepare(
          `SELECT c.id, c.name, c.subject, c.grade
           FROM classroom_memberships cm
           JOIN classrooms c ON c.id = cm.classroom_id
           WHERE cm.student_id = ?`
        )
        .all(child.student_id);

      const weakTopicSet = new Set();
      submissions.forEach((s) => s.weak_topics.forEach((t) => weakTopicSet.add(t)));

      return {
        student_id: child.student_id,
        full_name: child.full_name,
        stage: child.stage,
        grade: child.grade,
        learning_world: child.learning_world,
        theme_id: child.theme_id,
        companion_name: child.companion_name,
        xp: child.xp,
        level: child.level,
        controls: {
          audio_allowed: Boolean(child.audio_allowed),
          animations_allowed: Boolean(child.animations_allowed),
          photo_avatar_consent: Boolean(child.photo_avatar_consent),
          daily_limit_minutes: child.daily_limit_minutes,
        },
        classrooms,
        lessons_completed: progressRows.filter((p) => p.quiz_completed).length,
        lessons_opened: progressRows.length,
        recent_submissions: submissions,
        focus_areas: Array.from(weakTopicSet),
      };
    });

    return res.json({ children });
  });

  router.put('/parent/children/:studentId/controls', requireAuth, requireRole('parent'), (req, res) => {
    const { studentId } = req.params;
    const link = db
      .prepare('SELECT * FROM guardian_child_links WHERE parent_id = ? AND student_id = ? AND status = \'active\'')
      .get(req.user.id, studentId);
    if (!link) return res.status(404).json({ error: 'لا يوجد ربط نشط مع هذا الطالب.' });

    const body = req.body || {};
    const audioAllowed = body.audio_allowed !== undefined ? (body.audio_allowed ? 1 : 0) : link.audio_allowed;
    const animAllowed = body.animations_allowed !== undefined ? (body.animations_allowed ? 1 : 0) : link.animations_allowed;
    const photoConsent = body.photo_avatar_consent !== undefined ? (body.photo_avatar_consent ? 1 : 0) : link.photo_avatar_consent;
    const limit = Math.max(15, Math.min(240, Number(body.daily_limit_minutes || link.daily_limit_minutes)));

    db.prepare(
      `UPDATE guardian_child_links
       SET audio_allowed = ?, animations_allowed = ?, photo_avatar_consent = ?, daily_limit_minutes = ?
       WHERE id = ?`
    ).run(audioAllowed, animAllowed, photoConsent, limit, link.id);

    db.prepare(
      `INSERT INTO consent_records (id, user_id, guardian_id, consent_type, granted)
       VALUES (?, ?, ?, 'parental_controls_update', ?)`
    ).run(uid(), studentId, req.user.id, photoConsent);

    return res.json({
      message: 'تم حفظ إعدادات الحماية والتجربة للطفل بنجاح.',
      controls: {
        audio_allowed: Boolean(audioAllowed),
        animations_allowed: Boolean(animAllowed),
        photo_avatar_consent: Boolean(photoConsent),
        daily_limit_minutes: limit,
      },
    });
  });

  router.get('/notifications', requireAuth, (req, res) => {
    const rows = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
      .all(req.user.id);
    return res.json({ notifications: rows });
  });

  router.post('/notifications/read-all', requireAuth, (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
    return res.json({ ok: true });
  });

  return router;
}
