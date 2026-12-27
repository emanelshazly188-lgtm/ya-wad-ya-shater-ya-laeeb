import express from 'express';
import { requireRole } from '../auth.mjs';
import { uid } from '../db.mjs';
import { addXp, awardAchievement } from './classrooms.mjs';

function normalizeAnswer(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\s+/g, ' ');
}

function buildCompanionReaction({ percentage, improved, companionName = 'زيكو' }) {
  if (percentage >= 90) {
    return {
      state: 'celebration',
      companion_name: companionName,
      message_ar: `يا بطل! جبت ${Math.round(percentage)}% — كده أنت فهمت الفكرة تمامًا ومهمة جديدة اتفتحت لك!`,
      message_en: `Champion! You scored ${Math.round(percentage)}% — you nailed the concept!`,
    };
  }
  if (percentage >= 70) {
    return {
      state: 'correct',
      companion_name: companionName,
      message_ar: improved
        ? `برافو عليك! نتيجتك اتحسنت جدًا ووصلت ${Math.round(percentage)}% — استمر كده!`
        : `شاطر جدًا! نتيجتك ${Math.round(percentage)}% — خطوة كمان وتقفل الدرس 100%!`,
      message_en: `Great job! You scored ${Math.round(percentage)}% — almost mastery!`,
    };
  }
  if (percentage >= 40) {
    return {
      state: 'encouragement',
      companion_name: companionName,
      message_ar: `قربت جدًا! جبت ${Math.round(percentage)}% — تعالى نراجع النقط اللي فاتتنا في الكشكول ونجرب تاني.`,
      message_en: `You're close (${Math.round(percentage)}%)! Let's review the missed points in your notebook and try again.`,
    };
  }
  return {
    state: 'hint',
    companion_name: companionName,
    message_ar: `ولا يهمك خالص! كل بطل بيبدأ بالمحاولة. تعالى نبص على الكشكول بنسخة الشرح المبسّط ونجرب مرة تانية سوا.`,
    message_en: `No worries at all! Let's switch to the Personalized Learning Notebook and try again together.`,
  };
}

export function createQuizzesRouter(db, requireAuth) {
  const router = express.Router();

  router.get('/lesson/:lessonId', requireAuth, (req, res) => {
    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(req.params.lessonId);
    if (!lesson) return res.status(404).json({ error: 'الدرس غير موجود.' });

    if (req.user.role === 'student') {
      if (lesson.status !== 'published') return res.status(403).json({ error: 'الدرس غير منشور بعد.' });
      const member = db
        .prepare('SELECT id FROM classroom_memberships WHERE classroom_id = ? AND student_id = ?')
        .get(lesson.classroom_id, req.user.id);
      if (!member) return res.status(403).json({ error: 'يجب الانضمام للفصل أولًا.' });
    } else if (req.user.role === 'teacher' && lesson.teacher_id !== req.user.id) {
      return res.status(403).json({ error: 'غير مصرح لك بالوصول.' });
    }

    const quiz = db.prepare('SELECT * FROM quizzes WHERE lesson_id = ? ORDER BY created_at DESC LIMIT 1').get(lesson.id);
    if (!quiz || (req.user.role === 'student' && !quiz.published)) {
      return res.status(404).json({ error: 'لا يوجد اختبار منشور لهذا الدرس بعد.' });
    }

    const questions = db
      .prepare('SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC')
      .all(quiz.id)
      .map((q) => {
        const base = {
          id: q.id,
          order_index: q.order_index,
          question_type: q.question_type,
          prompt: q.prompt,
          options: JSON.parse(q.options_json || '[]'),
          hint: quiz.allow_hints ? q.hint : '',
          topic_tag: q.topic_tag,
          difficulty: q.difficulty,
        };
        if (req.user.role === 'teacher') {
          base.correct_answer = q.correct_answer;
          base.explanation = q.explanation;
        }
        return base;
      });

    const pastSubmissions =
      req.user.role === 'student'
        ? db
            .prepare(
              `SELECT id, score, max_score, percentage, xp_awarded, weak_topics_json, companion_reaction_json, submitted_at
               FROM quiz_submissions WHERE quiz_id = ? AND student_id = ? ORDER BY submitted_at DESC LIMIT 5`
            )
            .all(quiz.id, req.user.id)
            .map((s) => ({
              ...s,
              weak_topics: JSON.parse(s.weak_topics_json || '[]'),
              companion_reaction: JSON.parse(s.companion_reaction_json || '{}'),
            }))
        : [];

    return res.json({
      quiz: {
        id: quiz.id,
        lesson_id: quiz.lesson_id,
        title: quiz.title,
        allow_hints: Boolean(quiz.allow_hints),
        show_immediate_feedback: Boolean(quiz.show_immediate_feedback),
        questions,
      },
      past_submissions: pastSubmissions,
    });
  });

  router.post('/:quizId/submit', requireAuth, requireRole('student'), (req, res) => {
    const quiz = db.prepare('SELECT * FROM quizzes WHERE id = ? AND published = 1').get(req.params.quizId);
    if (!quiz) return res.status(404).json({ error: 'الاختبار غير موجود أو غير منشور.' });

    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(quiz.lesson_id);
    const member = db
      .prepare('SELECT id FROM classroom_memberships WHERE classroom_id = ? AND student_id = ?')
      .get(lesson.classroom_id, req.user.id);
    if (!member) return res.status(403).json({ error: 'يجب الانضمام للفصل أولًا قبل تسليم الاختبار.' });

    const answers = req.body?.answers || {};
    const questions = db
      .prepare('SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index ASC')
      .all(quiz.id);

    if (questions.length === 0) {
      return res.status(400).json({ error: 'الاختبار لا يحتوي على أسئلة.' });
    }

    let score = 0;
    const weakTopics = new Set();
    const breakdown = [];

    for (const q of questions) {
      const submitted = String(answers[q.id] ?? '').trim();
      const normSub = normalizeAnswer(submitted);
      const normCor = normalizeAnswer(q.correct_answer);
      let isCorrect = false;

      if (q.question_type === 'short_answer') {
        isCorrect = normSub.length > 0 && (normSub.includes(normCor) || normCor.includes(normSub));
      } else {
        isCorrect = normSub === normCor;
      }

      if (isCorrect) {
        score += 1;
      } else {
        weakTopics.add(q.topic_tag || lesson.title);
      }

      breakdown.push({
        question_id: q.id,
        prompt: q.prompt,
        submitted_answer: submitted,
        correct_answer: q.correct_answer,
        is_correct: isCorrect,
        explanation: q.explanation,
        topic_tag: q.topic_tag,
      });
    }

    const maxScore = questions.length;
    const percentage = Math.round((score / maxScore) * 1000) / 10;

    // Check previous attempts to detect improvement (reward learning & persistence!)
    const prevBestRow = db
      .prepare('SELECT MAX(percentage) as best, COUNT(*) as attempts FROM quiz_submissions WHERE quiz_id = ? AND student_id = ?')
      .get(quiz.id, req.user.id);
    const prevAttempts = prevBestRow?.attempts || 0;
    const prevBest = prevBestRow?.best || 0;
    const improved = prevAttempts > 0 && percentage > prevBest;

    // XP rewards effort + understanding (no harsh penalties for wrong answers!)
    const xpAwarded = Math.max(10, score * 15 + (improved ? 15 : 0));
    const studentProfile = db.prepare('SELECT companion_name FROM student_profiles WHERE user_id = ?').get(req.user.id);
    const companionReaction = buildCompanionReaction({
      percentage,
      improved,
      companionName: studentProfile?.companion_name || 'زيكو',
    });

    const submissionId = uid();
    const weakList = Array.from(weakTopics);

    db.prepare(
      `INSERT INTO quiz_submissions (
        id, quiz_id, lesson_id, student_id, answers_json, score, max_score, percentage,
        xp_awarded, weak_topics_json, companion_reaction_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      submissionId,
      quiz.id,
      lesson.id,
      req.user.id,
      JSON.stringify(answers),
      score,
      maxScore,
      percentage,
      xpAwarded,
      JSON.stringify(weakList),
      JSON.stringify(companionReaction)
    );

    const xpResult = addXp(db, req.user.id, xpAwarded, `أنهيت اختبار درس «${lesson.title}» (${percentage}%)`);

    // Update student_progress mastery
    const bestPct = Math.max(prevBest, percentage);
    const masteryLevel = bestPct >= 80 ? 'mastered' : bestPct >= 50 ? 'in_progress' : 'needs_review';
    const existingProg = db
      .prepare('SELECT id FROM student_progress WHERE student_id = ? AND lesson_id = ?')
      .get(req.user.id, lesson.id);

    if (existingProg) {
      db.prepare(
        `UPDATE student_progress
         SET quiz_completed = 1, best_score_pct = ?, mastery_level = ?, last_accessed_at = datetime('now')
         WHERE id = ?`
      ).run(bestPct, masteryLevel, existingProg.id);
    } else {
      db.prepare(
        `INSERT INTO student_progress (id, student_id, lesson_id, notebook_opened, quiz_completed, best_score_pct, mastery_level)
         VALUES (?, ?, ?, 1, 1, ?, ?)`
      ).run(uid(), req.user.id, lesson.id, bestPct, masteryLevel);
    }

    const newlyEarned = [];
    const a1 = awardAchievement(db, req.user.id, 'quiz_finisher');
    if (a1) newlyEarned.push(a1);
    if (percentage >= 80) {
      const a2 = awardAchievement(db, req.user.id, 'math_star');
      if (a2) newlyEarned.push(a2);
    }
    if (improved) {
      const a3 = awardAchievement(db, req.user.id, 'error_hunter');
      if (a3) newlyEarned.push(a3);
    }

    // Re-read final XP & level AFTER awarding all achievement bonuses so response matches navbar 100%
    const finalStats = db.prepare('SELECT xp, level FROM student_profiles WHERE user_id = ?').get(req.user.id);

    // Notify teacher about submission
    db.prepare(
      `INSERT INTO notifications (id, user_id, title, body, kind) VALUES (?, ?, ?, ?, 'quiz')`
    ).run(
      uid(),
      lesson.teacher_id,
      `نتيجة جديدة في درس «${lesson.title}»`,
      `أكمل الطالب ${req.user.full_name} الاختبار بنتيجة ${score}/${maxScore} (${percentage}%).`
    );

    return res.status(201).json({
      submission_id: submissionId,
      score,
      max_score: maxScore,
      percentage,
      xp_awarded: xpAwarded,
      total_xp: finalStats?.xp ?? xpResult?.xp,
      level: finalStats?.level ?? xpResult?.level,
      mastery_level: masteryLevel,
      weak_topics: weakList,
      companion_reaction: companionReaction,
      achievements_earned: newlyEarned,
      breakdown,
    });
  });

  return router;
}
