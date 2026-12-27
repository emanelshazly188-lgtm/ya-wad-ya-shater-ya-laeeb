import express from 'express';
import crypto from 'node:crypto';
import { hashPassword, verifyPassword, signToken } from '../auth.mjs';
import { uid, randomCode } from '../db.mjs';

export function buildUserPayload(db, userRow) {
  if (!userRow) return null;
  const user = {
    id: userRow.id,
    email: userRow.email,
    full_name: userRow.full_name,
    role: userRow.role,
    preferred_language: userRow.preferred_language,
    onboarding_completed: Boolean(userRow.onboarding_completed),
    is_demo: Boolean(userRow.is_demo),
    accessibility: JSON.parse(userRow.accessibility_json || '{}'),
    created_at: userRow.created_at,
  };

  let profile = null;
  if (user.role === 'student') {
    const row = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(user.id);
    if (row) {
      profile = {
        stage: row.stage,
        grade: row.grade,
        curriculum: row.curriculum,
        subjects: JSON.parse(row.subjects_json || '[]'),
        interests: JSON.parse(row.interests_json || '[]'),
        learning_world: row.learning_world,
        theme_id: row.theme_id,
        companion_type: row.companion_type,
        companion_name: row.companion_name,
        companion_config: JSON.parse(row.companion_config_json || '{}'),
        avatar_config: JSON.parse(row.avatar_config_json || '{}'),
        xp: row.xp,
        level: row.level,
        parent_link_code: row.parent_link_code,
      };
    }
  } else if (user.role === 'teacher') {
    const row = db.prepare('SELECT * FROM teacher_profiles WHERE user_id = ?').get(user.id);
    if (row) {
      profile = {
        primary_subject: row.primary_subject,
        stages: JSON.parse(row.stages_json || '[]'),
        grades: JSON.parse(row.grades_json || '[]'),
        school_name: row.school_name || '',
        bio: row.bio || '',
      };
    }
  } else if (user.role === 'parent') {
    const row = db.prepare('SELECT * FROM parent_profiles WHERE user_id = ?').get(user.id);
    profile = {
      notification_frequency: row?.notification_frequency || 'weekly',
    };
  }

  const achievements = db
    .prepare(
      `SELECT a.code, a.title_ar, a.title_en, a.description_ar, a.icon, a.xp_reward, ua.earned_at
       FROM user_achievements ua
       JOIN achievements a ON a.id = ua.achievement_id
       WHERE ua.user_id = ?
       ORDER BY ua.earned_at DESC`
    )
    .all(user.id);

  const unreadCountRow = db
    .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(user.id);

  return {
    user,
    profile,
    achievements,
    unread_notifications: unreadCountRow?.c || 0,
  };
}

export function createAuthRouter(db, requireAuth) {
  const router = express.Router();

  router.post('/register', (req, res) => {
    const { email, password, full_name, role, preferred_language = 'ar' } = req.body || {};

    if (!email || !password || !full_name || !role) {
      return res.status(400).json({ error: 'يرجى إدخال الاسم والبريد الإلكتروني وكلمة المرور ونوع الحساب.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.' });
    }
    if (!['student', 'teacher', 'parent'].includes(role)) {
      return res.status(400).json({ error: 'نوع الحساب يجب أن يكون طالبًا أو مدرسًا أو ولي أمر.' });
    }

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (exists) {
      return res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول.' });
    }

    const userId = uid();
    const lang = preferred_language === 'en' ? 'en' : 'ar';

    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, role, preferred_language, onboarding_completed, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0)`
    ).run(userId, cleanEmail, hashPassword(String(password)), String(full_name).trim(), role, lang);

    if (role === 'student') {
      db.prepare(
        `INSERT INTO student_profiles (user_id, parent_link_code) VALUES (?, ?)`
      ).run(userId, randomCode('LINK', 6));
    } else if (role === 'teacher') {
      db.prepare(`INSERT INTO teacher_profiles (user_id) VALUES (?)`).run(userId);
    } else if (role === 'parent') {
      db.prepare(`INSERT INTO parent_profiles (user_id) VALUES (?)`).run(userId);
    }

    db.prepare(
      `INSERT INTO notifications (id, user_id, title, body, kind) VALUES (?, ?, ?, ?, 'welcome')`
    ).run(
      uid(),
      userId,
      'أهلًا بيك في يا واد يا شاطر يا لعيب!',
      'أكمل خطوات التعريف البسيطة علشان نجهز لك عالمك التعليمي الخاص.'
    );

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const token = signToken({ sub: userId, role });
    return res.status(201).json({ token, ...buildUserPayload(db, userRow) });
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    if (!userRow || !verifyPassword(String(password), userRow.password_hash)) {
      return res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' });
    }
    const token = signToken({ sub: userRow.id, role: userRow.role });
    return res.json({ token, ...buildUserPayload(db, userRow) });
  });

  router.get('/me', requireAuth, (req, res) => {
    return res.json(buildUserPayload(db, req.user));
  });

  router.post('/recovery/request', (req, res) => {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(cleanEmail);
    if (!user) {
      // Safe generic response
      return res.json({
        message: 'إذا كان البريد مسجلًا لدينا، فقد تم إنشاء رمز استعادة صالح لمدة 30 دقيقة.',
      });
    }
    const token = crypto.randomBytes(4).toString('hex').toUpperCase();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare(
      `INSERT INTO password_recovery_tokens (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)`
    ).run(uid(), user.id, token, expiresAt);

    return res.json({
      message: 'تم إنشاء رمز استعادة الحساب بنجاح (في وضع التطوير المحلي يظهر الرمز هنا لعدم ربط بريد SMTP).',
      dev_recovery_code: process.env.NODE_ENV === 'production' ? undefined : token,
    });
  });

  router.post('/recovery/reset', (req, res) => {
    const { email, token, new_password } = req.body || {};
    if (!email || !token || !new_password || String(new_password).length < 6) {
      return res.status(400).json({ error: 'يرجى إدخال البريد ورمز الاستعادة وكلمة مرور جديدة (6 أحرف على الأقل).' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (!user) return res.status(400).json({ error: 'رمز الاستعادة غير صالح.' });

    const rec = db
      .prepare(
        `SELECT * FROM password_recovery_tokens
         WHERE user_id = ? AND token = ? AND used_at IS NULL
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(user.id, String(token).trim().toUpperCase());

    if (!rec || new Date(rec.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'رمز الاستعادة غير صالح أو منتهي الصلاحية.' });
    }

    db.prepare('UPDATE users SET password_hash = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
      hashPassword(String(new_password)),
      user.id
    );
    db.prepare('UPDATE password_recovery_tokens SET used_at = datetime(\'now\') WHERE id = ?').run(rec.id);

    return res.json({ message: 'تم تحديث كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن.' });
  });

  router.delete('/account', requireAuth, (req, res) => {
    if (req.user.is_demo) {
      return res.status(400).json({ error: 'لا يمكن حذف الحسابات التجريبية الجاهزة.' });
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
    return res.json({ message: 'تم حذف حسابك وجميع بياناتك المرتبطة به بنجاح.' });
  });

  return router;
}
