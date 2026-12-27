import express from 'express';
import { requireRole } from '../auth.mjs';
import { uid, randomCode } from '../db.mjs';

function inferSubjectWorld(subject = '') {
  const s = subject.toLowerCase();
  if (s.includes('رياض') || s.includes('math') || s.includes('جبر') || s.includes('هندس')) return 'math';
  if (s.includes('عرب') || s.includes('arab')) return 'arabic';
  if (s.includes('إنجليز') || s.includes('انجليز') || s.includes('english')) return 'english';
  if (s.includes('علوم') || s.includes('فيز') || s.includes('كيم') || s.includes('أحياء') || s.includes('science'))
    return 'science';
  if (s.includes('دراسات') || s.includes('تاريخ') || s.includes('جغرافي') || s.includes('social')) return 'social';
  if (s.includes('قرآن') || s.includes('دين') || s.includes('quran')) return 'quran';
  if (s.includes('حاسب') || s.includes('برمج') || s.includes('كمبيوتر') || s.includes('computer')) return 'computer';
  return 'math';
}

export function awardAchievement(db, userId, achievementCode) {
  const ach = db.prepare('SELECT * FROM achievements WHERE code = ?').get(achievementCode);
  if (!ach) return null;
  const already = db
    .prepare('SELECT id FROM user_achievements WHERE user_id = ? AND achievement_id = ?')
    .get(userId, ach.id);
  if (already) return null;

  db.prepare('INSERT INTO user_achievements (id, user_id, achievement_id) VALUES (?, ?, ?)').run(
    uid(),
    userId,
    ach.id
  );
  addXp(db, userId, ach.xp_reward, `حصلت على شارة: ${ach.title_ar}`);
  return ach;
}

export function addXp(db, userId, amount, reason) {
  const sp = db.prepare('SELECT xp FROM student_profiles WHERE user_id = ?').get(userId);
  if (!sp) return null;
  const newXp = sp.xp + amount;
  const newLevel = Math.floor(newXp / 100) + 1;
  db.prepare("UPDATE student_profiles SET xp = ?, level = ?, updated_at = datetime('now') WHERE user_id = ?").run(
    newXp,
    newLevel,
    userId
  );
  db.prepare('INSERT INTO xp_history (id, user_id, amount, reason) VALUES (?, ?, ?, ?)').run(
    uid(),
    userId,
    amount,
    reason
  );
  return { xp: newXp, level: newLevel };
}

export function createClassroomsRouter(db, requireAuth) {
  const router = express.Router();

  router.post('/', requireAuth, requireRole('teacher'), (req, res) => {
    const { name, subject, stage = 'preparatory', grade, description = '' } = req.body || {};
    if (!name || !subject || !grade) {
      return res.status(400).json({ error: 'يرجى إدخال اسم الفصل والمادة والصف الدراسي.' });
    }

    const id = uid();
    let joinCode = randomCode('', 6);
    while (db.prepare('SELECT id FROM classrooms WHERE join_code = ?').get(joinCode)) {
      joinCode = randomCode('', 6);
    }

    const subjectWorld = inferSubjectWorld(subject);
    db.prepare(
      `INSERT INTO classrooms (id, teacher_id, name, subject, subject_world, stage, grade, description, join_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, req.user.id, String(name).trim(), String(subject).trim(), subjectWorld, stage, String(grade).trim(), String(description).trim(), joinCode);

    const classroom = db.prepare('SELECT * FROM classrooms WHERE id = ?').get(id);
    return res.status(201).json({ classroom });
  });

  router.get('/', requireAuth, (req, res) => {
    if (req.user.role === 'teacher') {
      const classrooms = db
        .prepare(
          `SELECT c.*,
             (SELECT COUNT(*) FROM classroom_memberships cm WHERE cm.classroom_id = c.id) as student_count,
             (SELECT COUNT(*) FROM lessons l WHERE l.classroom_id = c.id) as lesson_count,
             (SELECT COUNT(*) FROM lessons l WHERE l.classroom_id = c.id AND l.status = 'published') as published_count
           FROM classrooms c
           WHERE c.teacher_id = ?
           ORDER BY c.created_at DESC`
        )
        .all(req.user.id);

      const enriched = classrooms.map((c) => {
        const lessons = db
          .prepare(
            `SELECT l.id, l.title, l.unit_name, l.status, l.ai_mode, l.published_at, l.created_at,
                    (SELECT COUNT(*) FROM quiz_submissions qs WHERE qs.lesson_id = l.id) as submission_count
             FROM lessons l
             WHERE l.classroom_id = ?
             ORDER BY l.created_at DESC`
          )
          .all(c.id);
        return { ...c, lessons };
      });
      return res.json({ classrooms: enriched });
    }

    if (req.user.role === 'student') {
      const classrooms = db
        .prepare(
          `SELECT c.*, u.full_name as teacher_name
           FROM classroom_memberships cm
           JOIN classrooms c ON c.id = cm.classroom_id
           JOIN users u ON u.id = c.teacher_id
           WHERE cm.student_id = ?
           ORDER BY cm.joined_at DESC`
        )
        .all(req.user.id);

      const enriched = classrooms.map((c) => {
        const lessons = db
          .prepare(
            `SELECT l.id, l.title, l.unit_name, l.subject, l.ai_mode, l.summary_short, l.published_at,
                    sp.notebook_opened, sp.quiz_completed, sp.best_score_pct, sp.mastery_level
             FROM lessons l
             LEFT JOIN student_progress sp ON sp.lesson_id = l.id AND sp.student_id = ?
             WHERE l.classroom_id = ? AND l.status = 'published'
             ORDER BY l.published_at DESC`
          )
          .all(req.user.id, c.id);
        return { ...c, lessons };
      });

      return res.json({ classrooms: enriched });
    }

    return res.json({ classrooms: [] });
  });

  router.post('/join', requireAuth, requireRole('student'), (req, res) => {
    const code = String(req.body?.join_code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'يرجى إدخال كود الانضمام للفصل.' });
    }
    const classroom = db.prepare('SELECT * FROM classrooms WHERE UPPER(join_code) = ?').get(code);
    if (!classroom) {
      return res.status(404).json({ error: 'كود الفصل غير موجود. تأكد من الكود الصحيح من مدرسك.' });
    }

    const existing = db
      .prepare('SELECT id FROM classroom_memberships WHERE classroom_id = ? AND student_id = ?')
      .get(classroom.id, req.user.id);

    if (existing) {
      return res.json({
        already_joined: true,
        message: `أنت منضم بالفعل إلى فصل «${classroom.name}».`,
        classroom,
      });
    }

    db.prepare('INSERT INTO classroom_memberships (id, classroom_id, student_id) VALUES (?, ?, ?)').run(
      uid(),
      classroom.id,
      req.user.id
    );

    const earned = awardAchievement(db, req.user.id, 'team_leader');

    return res.status(201).json({
      message: `أهلاً بك في فصل «${classroom.name}»!`,
      classroom,
      achievement_earned: earned,
    });
  });

  router.get('/:classroomId/results', requireAuth, requireRole('teacher'), (req, res) => {
    const { classroomId } = req.params;
    const classroom = db
      .prepare('SELECT * FROM classrooms WHERE id = ? AND teacher_id = ?')
      .get(classroomId, req.user.id);
    if (!classroom) {
      return res.status(404).json({ error: 'الفصل غير موجود أو غير مصرح لك بالوصول إليه.' });
    }

    const students = db
      .prepare(
        `SELECT u.id as student_id, u.full_name, u.email, sp.xp, sp.level, sp.learning_world, cm.joined_at
         FROM classroom_memberships cm
         JOIN users u ON u.id = cm.student_id
         JOIN student_profiles sp ON sp.user_id = cm.student_id
         WHERE cm.classroom_id = ?
         ORDER BY cm.joined_at DESC`
      )
      .all(classroomId);

    const submissions = db
      .prepare(
        `SELECT qs.id, qs.student_id, u.full_name as student_name, qs.lesson_id, l.title as lesson_title,
                qs.score, qs.max_score, qs.percentage, qs.xp_awarded, qs.weak_topics_json, qs.submitted_at
         FROM quiz_submissions qs
         JOIN lessons l ON l.id = qs.lesson_id
         JOIN users u ON u.id = qs.student_id
         WHERE l.classroom_id = ?
         ORDER BY qs.submitted_at DESC`
      )
      .all(classroomId)
      .map((r) => ({ ...r, weak_topics: JSON.parse(r.weak_topics_json || '[]') }));

    // Aggregate weak topics across the classroom
    const topicCounts = {};
    submissions.forEach((s) => {
      s.weak_topics.forEach((t) => {
        topicCounts[t] = (topicCounts[t] || 0) + 1;
      });
    });

    return res.json({
      classroom,
      students,
      submissions,
      common_weak_topics: Object.entries(topicCounts)
        .map(([topic, count]) => ({ topic, count }))
        .sort((a, b) => b.count - a.count),
    });
  });

  return router;
}
