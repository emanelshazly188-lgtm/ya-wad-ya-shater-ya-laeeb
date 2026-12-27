/**
 * Dynamic Educational Content Management System (LMS) Router
 * Cleanly separates:
 *  1) File Storage (videos, PDFs, PDF exams, images, audio, assignment attachments) -> disk/cloud storage volume
 *  2) External Links (YouTube official embeds, educational websites) -> URL + metadata in DB
 *  3) Electronic Exams -> questions, options, answers, grades in relational DB
 * Enforces: Drafts, Visibility (all_students | classroom | group), and Scheduling (publish_at / hide_at).
 */
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import multer from 'multer';
import { requireRole, verifyToken } from '../auth.mjs';
import { uid } from '../db.mjs';
import { addXp } from './classrooms.mjs';

const CMS_ALLOWED_EXT = new Set([
  '.mp4', '.webm', '.mov', '.m4v',
  '.pdf',
  '.png', '.jpg', '.jpeg', '.webp',
  '.mp3', '.wav', '.m4a', '.ogg', '.opus',
  '.txt', '.docx', '.pptx',
]);

const VALID_TYPES = new Set([
  'video',
  'exam',
  'pdf',
  'external_link',
  'assignment',
  'pdf_exam',
  'image',
  'audio',
]);

function parseYouTubeEmbed(urlStr = '') {
  try {
    const u = new URL(urlStr.trim());
    let videoId = '';
    if (u.hostname.includes('youtu.be')) {
      videoId = u.pathname.replace(/^\//, '').split('/')[0];
    } else if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/watch')) videoId = u.searchParams.get('v') || '';
      else if (u.pathname.startsWith('/embed/')) videoId = u.pathname.split('/embed/')[1]?.split('/')[0] || '';
      else if (u.pathname.startsWith('/shorts/')) videoId = u.pathname.split('/shorts/')[1]?.split('/')[0] || '';
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube-nocookie.com/embed/${videoId}`;
    }
    return '';
  } catch {
    return '';
  }
}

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

function isItemCurrentlyVisibleToStudent(db, item, studentId, nowMs = Date.now()) {
  if (!item || item.status !== 'published') return false;
  if (item.publish_at) {
    const pubMs = Date.parse(item.publish_at);
    if (!Number.isNaN(pubMs) && pubMs > nowMs) return false;
  }
  if (item.hide_at) {
    const hideMs = Date.parse(item.hide_at);
    if (!Number.isNaN(hideMs) && hideMs <= nowMs) return false;
  }

  if (item.visibility === 'all_students') return true;

  if (item.visibility === 'classroom') {
    const m = db
      .prepare('SELECT id FROM classroom_memberships WHERE classroom_id = ? AND student_id = ?')
      .get(item.classroom_id, studentId);
    return Boolean(m);
  }

  if (item.visibility === 'group') {
    if (!item.target_group_id) return false;
    const gm = db
      .prepare('SELECT id FROM student_group_members WHERE group_id = ? AND student_id = ?')
      .get(item.target_group_id, studentId);
    return Boolean(gm);
  }

  return false;
}

function resolveUserFromRequest(db, req) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : null;
  const token = bearer || queryToken;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload?.sub) return null;
  return db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub) || null;
}

export function createCmsRouter(db, requireAuth, uploadDir) {
  const router = express.Router();
  const cmsFilesDir = path.join(uploadDir, 'cms');
  fs.mkdirSync(cmsFilesDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, cmsFilesDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, `cms-${Date.now()}-${uid().slice(0, 8)}${ext}`);
    },
  });

  const maxBytes = (Number(process.env.MAX_CMS_UPLOAD_MB) || 100) * 1024 * 1024;
  const upload = multer({
    storage,
    limits: { fileSize: maxBytes },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!CMS_ALLOWED_EXT.has(ext)) {
        return cb(
          new Error(
            'نوع الملف غير مدعوم. الأنواع المدعومة: فيديو (MP4/WebM)، PDF، صور (PNG/JPG/WEBP)، صوت (MP3/WAV/M4A/OGG)، ومستندات.'
          )
        );
      }
      cb(null, true);
    },
  });

  // ==========================================================================
  // 1. TEACHER STRUCTURE: UNITS & STUDENT GROUPS
  // ==========================================================================
  router.get('/classrooms/:classroomId/structure', requireAuth, requireRole('teacher'), (req, res) => {
    const { classroomId } = req.params;
    const classroom = db
      .prepare('SELECT * FROM classrooms WHERE id = ? AND teacher_id = ?')
      .get(classroomId, req.user.id);
    if (!classroom) return res.status(404).json({ error: 'الفصل غير موجود أو غير مصرح لك بالوصول إليه.' });

    const units = db
      .prepare('SELECT * FROM course_units WHERE classroom_id = ? ORDER BY order_index ASC, created_at ASC')
      .all(classroomId);

    const students = db
      .prepare(
        `SELECT u.id as student_id, u.full_name, u.email, sp.xp, sp.level, cm.joined_at
         FROM classroom_memberships cm
         JOIN users u ON u.id = cm.student_id
         JOIN student_profiles sp ON sp.user_id = cm.student_id
         WHERE cm.classroom_id = ?
         ORDER BY u.full_name ASC`
      )
      .all(classroomId);

    const groups = db
      .prepare('SELECT * FROM student_groups WHERE classroom_id = ? ORDER BY created_at DESC')
      .all(classroomId)
      .map((g) => {
        const members = db
          .prepare('SELECT student_id FROM student_group_members WHERE group_id = ?')
          .all(g.id)
          .map((m) => m.student_id);
        return { ...g, member_ids: members };
      });

    const items = db
      .prepare(
        `SELECT ci.*, cu.title as unit_title, sg.name as group_name,
                (SELECT COUNT(*) FROM cms_exam_questions q WHERE q.content_item_id = ci.id) as question_count,
                (SELECT COUNT(*) FROM cms_exam_submissions es WHERE es.content_item_id = ci.id) as exam_submission_count,
                (SELECT COUNT(*) FROM assignment_submissions asub WHERE asub.content_item_id = ci.id) as assignment_submission_count
         FROM content_items ci
         LEFT JOIN course_units cu ON cu.id = ci.unit_id
         LEFT JOIN student_groups sg ON sg.id = ci.target_group_id
         WHERE ci.classroom_id = ?
         ORDER BY ci.created_at DESC`
      )
      .all(classroomId);

    const examSubmissions = db
      .prepare(
        `SELECT es.id, es.content_item_id, ci.title as exam_title, es.student_id, u.full_name as student_name,
                es.score, es.max_score, es.percentage, es.submitted_at
         FROM cms_exam_submissions es
         JOIN content_items ci ON ci.id = es.content_item_id
         JOIN users u ON u.id = es.student_id
         WHERE ci.classroom_id = ?
         ORDER BY es.submitted_at DESC`
      )
      .all(classroomId);

    const assignmentSubmissions = db
      .prepare(
        `SELECT asub.*, ci.title as assignment_title, ci.max_grade, u.full_name as student_name
         FROM assignment_submissions asub
         JOIN content_items ci ON ci.id = asub.content_item_id
         JOIN users u ON u.id = asub.student_id
         WHERE ci.classroom_id = ?
         ORDER BY asub.submitted_at DESC`
      )
      .all(classroomId);

    return res.json({
      classroom,
      units,
      groups,
      students,
      items,
      exam_submissions: examSubmissions,
      assignment_submissions: assignmentSubmissions,
    });
  });

  router.post('/classrooms/:classroomId/units', requireAuth, requireRole('teacher'), (req, res) => {
    const { classroomId } = req.params;
    const classroom = db
      .prepare('SELECT id FROM classrooms WHERE id = ? AND teacher_id = ?')
      .get(classroomId, req.user.id);
    if (!classroom) return res.status(404).json({ error: 'الفصل غير موجود.' });

    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    if (!title) return res.status(400).json({ error: 'يرجى إدخال عنوان الوحدة الدراسية.' });

    const countRow = db.prepare('SELECT COUNT(*) as c FROM course_units WHERE classroom_id = ?').get(classroomId);
    const id = uid();
    db.prepare(
      `INSERT INTO course_units (id, classroom_id, teacher_id, title, description, order_index)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, classroomId, req.user.id, title, description, (countRow?.c || 0) + 1);

    const unit = db.prepare('SELECT * FROM course_units WHERE id = ?').get(id);
    return res.status(201).json({ unit });
  });

  router.delete('/units/:unitId', requireAuth, requireRole('teacher'), (req, res) => {
    const unit = db
      .prepare('SELECT id FROM course_units WHERE id = ? AND teacher_id = ?')
      .get(req.params.unitId, req.user.id);
    if (!unit) return res.status(404).json({ error: 'الوحدة غير موجودة.' });
    db.prepare('DELETE FROM course_units WHERE id = ?').run(unit.id);
    return res.json({ ok: true });
  });

  router.post('/classrooms/:classroomId/groups', requireAuth, requireRole('teacher'), (req, res) => {
    const { classroomId } = req.params;
    const classroom = db
      .prepare('SELECT id FROM classrooms WHERE id = ? AND teacher_id = ?')
      .get(classroomId, req.user.id);
    if (!classroom) return res.status(404).json({ error: 'الفصل غير موجود.' });

    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    const memberIds = Array.isArray(req.body?.member_ids) ? req.body.member_ids : [];
    if (!name) return res.status(400).json({ error: 'يرجى إدخال اسم المجموعة.' });

    const groupId = uid();
    db.prepare(
      `INSERT INTO student_groups (id, classroom_id, teacher_id, name, description)
       VALUES (?, ?, ?, ?, ?)`
    ).run(groupId, classroomId, req.user.id, name, description);

    const insertMem = db.prepare(
      'INSERT OR IGNORE INTO student_group_members (id, group_id, student_id) VALUES (?, ?, ?)'
    );
    for (const sid of memberIds) {
      const enrolled = db
        .prepare('SELECT id FROM classroom_memberships WHERE classroom_id = ? AND student_id = ?')
        .get(classroomId, sid);
      if (enrolled) insertMem.run(uid(), groupId, sid);
    }

    const group = db.prepare('SELECT * FROM student_groups WHERE id = ?').get(groupId);
    const savedMembers = db
      .prepare('SELECT student_id FROM student_group_members WHERE group_id = ?')
      .all(groupId)
      .map((m) => m.student_id);

    return res.status(201).json({ group: { ...group, member_ids: savedMembers } });
  });

  router.put('/groups/:groupId/members', requireAuth, requireRole('teacher'), (req, res) => {
    const group = db
      .prepare('SELECT * FROM student_groups WHERE id = ? AND teacher_id = ?')
      .get(req.params.groupId, req.user.id);
    if (!group) return res.status(404).json({ error: 'المجموعة غير موجودة.' });

    const memberIds = Array.isArray(req.body?.member_ids) ? req.body.member_ids : [];
    db.prepare('DELETE FROM student_group_members WHERE group_id = ?').run(group.id);
    const insertMem = db.prepare(
      'INSERT OR IGNORE INTO student_group_members (id, group_id, student_id) VALUES (?, ?, ?)'
    );
    for (const sid of memberIds) {
      const enrolled = db
        .prepare('SELECT id FROM classroom_memberships WHERE classroom_id = ? AND student_id = ?')
        .get(group.classroom_id, sid);
      if (enrolled) insertMem.run(uid(), group.id, sid);
    }
    return res.json({ ok: true, member_ids: memberIds });
  });

  // ==========================================================================
  // 2. DYNAMIC CONTENT CREATION ("إضافة محتوى" — ALL 8 TYPES)
  // ==========================================================================
  router.post(
    '/items',
    requireAuth,
    requireRole('teacher'),
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message || 'فشل رفع الملف.' });
        next();
      });
    },
    (req, res) => {
      const body = req.body || {};
      const classroomId = String(body.classroom_id || '').trim();
      const contentType = String(body.content_type || '').trim();
      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const unitId = body.unit_id ? String(body.unit_id).trim() : null;
      const status = body.status === 'published' ? 'published' : 'draft';
      const visibility = ['all_students', 'classroom', 'group'].includes(body.visibility)
        ? body.visibility
        : 'classroom';
      const targetGroupId = visibility === 'group' && body.target_group_id ? String(body.target_group_id).trim() : null;
      const publishAt = body.publish_at ? String(body.publish_at).trim() : null;
      const hideAt = body.hide_at ? String(body.hide_at).trim() : null;
      const dueAt = body.due_at ? String(body.due_at).trim() : null;
      const maxGrade = Math.max(1, Number(body.max_grade) || 100);
      const externalUrl = String(body.external_url || '').trim();

      if (!classroomId || !title || !VALID_TYPES.has(contentType)) {
        return res.status(400).json({ error: 'يرجى تحديد الفصل، عنوان المحتوى، ونوع المحتوى الصحيح.' });
      }

      const classroom = db
        .prepare('SELECT id FROM classrooms WHERE id = ? AND teacher_id = ?')
        .get(classroomId, req.user.id);
      if (!classroom) return res.status(404).json({ error: 'الفصل غير موجود أو غير مصرح لك بالتعديل فيه.' });

      if (visibility === 'group' && !targetGroupId) {
        return res.status(400).json({ error: 'يرجى اختيار المجموعة المستهدفة عند تحديد صلاحية «لمجموعة محددة».' });
      }

      // Determine exact storage_mode cleanly across the 3 required patterns
      let storageMode = 'external_url';
      let storedName = '';
      let origName = '';
      let mimeType = '';
      let sizeBytes = 0;
      let embedUrl = '';

      if (contentType === 'exam') {
        storageMode = 'database_exam';
      } else if (req.file) {
        storageMode = 'file_storage';
        storedName = req.file.filename;
        origName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
        mimeType = req.file.mimetype;
        sizeBytes = req.file.size;
      } else if (contentType === 'video') {
        if (!externalUrl) {
          return res.status(400).json({ error: 'يرجى رفع ملف فيديو أو إدخال رابط YouTube.' });
        }
        storageMode = 'external_url';
        embedUrl = parseYouTubeEmbed(externalUrl);
      } else if (contentType === 'external_link') {
        if (!externalUrl || !/^https?:\/\//i.test(externalUrl)) {
          return res.status(400).json({ error: 'يرجى إدخال رابط صحيح يبدأ بـ https:// أو http://.' });
        }
        storageMode = 'external_url';
      } else if (['pdf', 'pdf_exam', 'image', 'audio'].includes(contentType)) {
        return res.status(400).json({ error: 'يرجى اختيار ورفع الملف المطلوب لهذا النوع من المحتوى.' });
      } else if (contentType === 'assignment') {
        storageMode = 'external_url';
      }

      // Parse questions for electronic exam
      let parsedQuestions = [];
      if (contentType === 'exam') {
        try {
          parsedQuestions =
            typeof body.questions === 'string' ? JSON.parse(body.questions) : Array.isArray(body.questions) ? body.questions : [];
        } catch {
          return res.status(400).json({ error: 'صيغة أسئلة الامتحان غير صحيحة.' });
        }
        if (parsedQuestions.length === 0) {
          return res.status(400).json({ error: 'يرجى إضافة سؤال واحد على الأقل داخل الامتحان الإلكتروني.' });
        }
      }

      const itemId = uid();
      db.prepare(
        `INSERT INTO content_items (
          id, classroom_id, unit_id, teacher_id, title, description, content_type, storage_mode,
          file_stored_name, file_original_name, file_mime_type, file_size_bytes,
          external_url, embed_url, due_at, max_grade, status, visibility, target_group_id, publish_at, hide_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        itemId,
        classroomId,
        unitId || null,
        req.user.id,
        title,
        description,
        contentType,
        storageMode,
        storedName,
        origName,
        mimeType,
        sizeBytes,
        externalUrl,
        embedUrl,
        dueAt || null,
        maxGrade,
        status,
        visibility,
        targetGroupId,
        publishAt || null,
        hideAt || null
      );

      if (contentType === 'exam') {
        const insertQ = db.prepare(
          `INSERT INTO cms_exam_questions
             (id, content_item_id, order_index, question_type, prompt, options_json, correct_answer, points, hint, explanation)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        parsedQuestions.forEach((q, idx) => {
          const qt = ['mcq', 'true_false', 'fill_blank', 'short_answer'].includes(q.question_type)
            ? q.question_type
            : 'mcq';
          insertQ.run(
            uid(),
            itemId,
            idx,
            qt,
            String(q.prompt || '').trim(),
            JSON.stringify(Array.isArray(q.options) ? q.options : []),
            String(q.correct_answer || '').trim(),
            Math.max(1, Number(q.points) || 1),
            String(q.hint || ''),
            String(q.explanation || '')
          );
        });
      }

      // Notify classroom students if published immediately
      if (status === 'published' && visibility !== 'group') {
        const members = db
          .prepare('SELECT student_id FROM classroom_memberships WHERE classroom_id = ?')
          .all(classroomId);
        const insNotif = db.prepare(
          "INSERT INTO notifications (id, user_id, title, body, kind) VALUES (?, ?, ?, ?, 'cms')"
        );
        for (const m of members) {
          insNotif.run(uid(), m.student_id, `محتوى جديد: ${title}`, `أضاف مدرسك محتوى تعليميًا جديدًا في المادة.`);
        }
      }

      const item = db.prepare('SELECT * FROM content_items WHERE id = ?').get(itemId);
      return res.status(201).json({
        message: status === 'published' ? 'تم إضافة ونشر المحتوى بنجاح.' : 'تم حفظ المحتوى كمسودة (Draft) بنجاح.',
        item,
      });
    }
  );

  // Update metadata / publish or unpublish draft / visibility / schedule
  router.put('/items/:itemId', requireAuth, requireRole('teacher'), (req, res) => {
    const item = db
      .prepare('SELECT * FROM content_items WHERE id = ? AND teacher_id = ?')
      .get(req.params.itemId, req.user.id);
    if (!item) return res.status(404).json({ error: 'المحتوى غير موجود.' });

    const b = req.body || {};
    const status = b.status === 'published' || b.status === 'draft' ? b.status : item.status;
    const visibility = ['all_students', 'classroom', 'group'].includes(b.visibility) ? b.visibility : item.visibility;
    const targetGroupId =
      visibility === 'group' ? (b.target_group_id !== undefined ? b.target_group_id : item.target_group_id) : null;

    db.prepare(
      `UPDATE content_items SET
        title = ?,
        description = ?,
        unit_id = ?,
        status = ?,
        visibility = ?,
        target_group_id = ?,
        publish_at = ?,
        hide_at = ?,
        due_at = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      b.title !== undefined ? String(b.title).trim() : item.title,
      b.description !== undefined ? String(b.description).trim() : item.description,
      b.unit_id !== undefined ? b.unit_id || null : item.unit_id,
      status,
      visibility,
      targetGroupId,
      b.publish_at !== undefined ? b.publish_at || null : item.publish_at,
      b.hide_at !== undefined ? b.hide_at || null : item.hide_at,
      b.due_at !== undefined ? b.due_at || null : item.due_at,
      item.id
    );

    const updated = db.prepare('SELECT * FROM content_items WHERE id = ?').get(item.id);
    return res.json({ message: 'تم تحديث إعدادات المحتوى بنجاح.', item: updated });
  });

  router.delete('/items/:itemId', requireAuth, requireRole('teacher'), (req, res) => {
    const item = db
      .prepare('SELECT * FROM content_items WHERE id = ? AND teacher_id = ?')
      .get(req.params.itemId, req.user.id);
    if (!item) return res.status(404).json({ error: 'المحتوى غير موجود.' });

    if (item.file_stored_name) {
      const fp = path.join(cmsFilesDir, item.file_stored_name);
      if (fs.existsSync(fp)) {
        try { fs.unlinkSync(fp); } catch { /* ignore */ }
      }
    }
    db.prepare('DELETE FROM content_items WHERE id = ?').run(item.id);
    return res.json({ ok: true, message: 'تم حذف المحتوى بنجاح.' });
  });

  // ==========================================================================
  // 3. SECURE FILE STREAMING (VIDEO/AUDIO RANGE + PDF/IMAGE VIEW)
  // ==========================================================================
  router.get('/files/:itemId', (req, res) => {
    const user = resolveUserFromRequest(db, req);
    if (!user) return res.status(401).json({ error: 'يرجى تسجيل الدخول للوصول إلى الملف.' });

    const item = db.prepare('SELECT * FROM content_items WHERE id = ?').get(req.params.itemId);
    if (!item || !item.file_stored_name) return res.status(404).json({ error: 'الملف غير موجود.' });

    if (user.role === 'teacher') {
      if (item.teacher_id !== user.id) return res.status(403).json({ error: 'غير مصرح لك بالوصول لهذا الملف.' });
    } else if (user.role === 'student') {
      if (!isItemCurrentlyVisibleToStudent(db, item, user.id)) {
        return res.status(403).json({ error: 'هذا المحتوى غير متاح لك حاليًا.' });
      }
    } else if (user.role !== 'admin') {
      return res.status(403).json({ error: 'غير مصرح لك.' });
    }

    const filePath = path.join(cmsFilesDir, path.basename(item.file_stored_name));
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'الملف غير موجود على وحدة التخزين.' });

    const stat = fs.statSync(filePath);
    const mime = item.file_mime_type || 'application/octet-stream';
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mime,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': mime,
        'Accept-Ranges': 'bytes',
        'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(item.file_original_name || 'file')}`,
      });
      fs.createReadStream(filePath).pipe(res);
    }
  });

  // Stream student assignment attachment for teacher or owning student
  router.get('/assignments/files/:submissionId', (req, res) => {
    const user = resolveUserFromRequest(db, req);
    if (!user) return res.status(401).json({ error: 'يرجى تسجيل الدخول.' });

    const sub = db
      .prepare(
        `SELECT asub.*, ci.teacher_id FROM assignment_submissions asub
         JOIN content_items ci ON ci.id = asub.content_item_id
         WHERE asub.id = ?`
      )
      .get(req.params.submissionId);
    if (!sub || !sub.file_stored_name) return res.status(404).json({ error: 'لا يوجد ملف مرفق.' });

    if (user.id !== sub.student_id && user.id !== sub.teacher_id) {
      return res.status(403).json({ error: 'غير مصرح لك بالوصول لهذا المرفق.' });
    }

    const filePath = path.join(cmsFilesDir, path.basename(sub.file_stored_name));
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'الملف غير موجود.' });

    res.setHeader('Content-Type', sub.file_mime_type || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(sub.file_original_name || 'submission')}`
    );
    fs.createReadStream(filePath).pipe(res);
  });

  // ==========================================================================
  // 4. STUDENT ORGANIZED 5-SECTION SUBJECT HUB
  // ==========================================================================
  router.get('/student/classroom/:classroomId', requireAuth, requireRole('student'), (req, res) => {
    const { classroomId } = req.params;
    const enrolled = db
      .prepare('SELECT id FROM classroom_memberships WHERE classroom_id = ? AND student_id = ?')
      .get(classroomId, req.user.id);
    if (!enrolled) return res.status(403).json({ error: 'يجب الانضمام إلى الفصل أولًا.' });

    const classroom = db
      .prepare(
        `SELECT c.*, u.full_name as teacher_name
         FROM classrooms c JOIN users u ON u.id = c.teacher_id
         WHERE c.id = ?`
      )
      .get(classroomId);

    const units = db
      .prepare('SELECT * FROM course_units WHERE classroom_id = ? ORDER BY order_index ASC, created_at ASC')
      .all(classroomId);

    // Fetch all items in this classroom OR platform-wide all_students items in same subject/classroom
    const rawItems = db
      .prepare(
        `SELECT ci.*, cu.title as unit_title
         FROM content_items ci
         LEFT JOIN course_units cu ON cu.id = ci.unit_id
         WHERE (ci.classroom_id = ? OR ci.visibility = 'all_students') AND ci.status = 'published'
         ORDER BY ci.created_at DESC`
      )
      .all(classroomId);

    const nowMs = Date.now();
    const visibleItems = rawItems.filter((item) => isItemCurrentlyVisibleToStudent(db, item, req.user.id, nowMs));

    const enriched = visibleItems.map((item) => {
      const base = { ...item };
      if (item.content_type === 'video') {
        const prog = db
          .prepare('SELECT position_seconds, duration_seconds, completed FROM video_progress WHERE content_item_id = ? AND student_id = ?')
          .get(item.id, req.user.id);
        const notes = db
          .prepare('SELECT id, timestamp_seconds, note_text, created_at FROM video_notes WHERE content_item_id = ? AND student_id = ? ORDER BY timestamp_seconds ASC')
          .all(item.id, req.user.id);
        base.video_progress = prog || { position_seconds: 0, duration_seconds: 0, completed: 0 };
        base.video_notes = notes;
      } else if (item.content_type === 'exam') {
        const questions = db
          .prepare(
            'SELECT id, order_index, question_type, prompt, options_json, points, hint FROM cms_exam_questions WHERE content_item_id = ? ORDER BY order_index ASC'
          )
          .all(item.id)
          .map((q) => ({ ...q, options: JSON.parse(q.options_json || '[]') }));
        const lastSub = db
          .prepare(
            'SELECT id, score, max_score, percentage, xp_awarded, submitted_at FROM cms_exam_submissions WHERE content_item_id = ? AND student_id = ? ORDER BY submitted_at DESC LIMIT 1'
          )
          .get(item.id, req.user.id);
        base.questions = questions;
        base.last_submission = lastSub || null;
      } else if (item.content_type === 'assignment') {
        const sub = db
          .prepare('SELECT * FROM assignment_submissions WHERE content_item_id = ? AND student_id = ?')
          .get(item.id, req.user.id);
        base.my_submission = sub || null;
      }
      return base;
    });

    const lessons = db
      .prepare(
        `SELECT l.id, l.title, l.unit_name, l.summary_short, l.ai_mode,
                sp.quiz_completed, sp.best_score_pct
         FROM lessons l
         LEFT JOIN student_progress sp ON sp.lesson_id = l.id AND sp.student_id = ?
         WHERE l.classroom_id = ? AND l.status = 'published'
         ORDER BY l.published_at DESC`
      )
      .all(req.user.id, classroomId);

    return res.json({
      classroom,
      units,
      lessons,
      sections: {
        videos: enriched.filter((x) => x.content_type === 'video'),
        files: enriched.filter((x) => ['pdf', 'pdf_exam', 'image', 'audio'].includes(x.content_type)),
        exams: enriched.filter((x) => x.content_type === 'exam'),
        assignments: enriched.filter((x) => x.content_type === 'assignment'),
        links: enriched.filter((x) => x.content_type === 'external_link'),
      },
    });
  });

  // ==========================================================================
  // 5. ELECTRONIC EXAM SUBMISSION & AUTO-GRADING
  // ==========================================================================
  router.post('/exams/:itemId/submit', requireAuth, requireRole('student'), (req, res) => {
    const item = db.prepare("SELECT * FROM content_items WHERE id = ? AND content_type = 'exam'").get(req.params.itemId);
    if (!item || !isItemCurrentlyVisibleToStudent(db, item, req.user.id)) {
      return res.status(403).json({ error: 'هذا الامتحان غير متاح لك حاليًا.' });
    }

    const questions = db
      .prepare('SELECT * FROM cms_exam_questions WHERE content_item_id = ? ORDER BY order_index ASC')
      .all(item.id);
    if (questions.length === 0) return res.status(400).json({ error: 'الامتحان لا يحتوي على أسئلة.' });

    const answers = req.body?.answers || {};
    let score = 0;
    let maxScore = 0;
    const breakdown = [];

    for (const q of questions) {
      const pts = Number(q.points) || 1;
      maxScore += pts;
      const submitted = String(answers[q.id] ?? '').trim();
      const normSub = normalizeAnswer(submitted);
      const normCor = normalizeAnswer(q.correct_answer);
      const isCorrect =
        q.question_type === 'short_answer'
          ? normSub.length > 0 && (normSub.includes(normCor) || normCor.includes(normSub))
          : normSub === normCor;
      if (isCorrect) score += pts;

      breakdown.push({
        question_id: q.id,
        prompt: q.prompt,
        submitted_answer: submitted,
        correct_answer: q.correct_answer,
        is_correct: isCorrect,
        points: isCorrect ? pts : 0,
        max_points: pts,
        explanation: q.explanation,
      });
    }

    const percentage = Math.round((score / maxScore) * 1000) / 10;
    const xpAwarded = Math.max(15, Math.round((percentage / 100) * 60));

    const subId = uid();
    db.prepare(
      `INSERT INTO cms_exam_submissions (id, content_item_id, student_id, answers_json, score, max_score, percentage, xp_awarded)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(subId, item.id, req.user.id, JSON.stringify(answers), score, maxScore, percentage, xpAwarded);

    addXp(db, req.user.id, xpAwarded, `أنهيت الامتحان الإلكتروني «${item.title}» (${percentage}%)`);
    const stats = db.prepare('SELECT xp, level, companion_name FROM student_profiles WHERE user_id = ?').get(req.user.id);

    const reaction =
      percentage >= 80
        ? { state: 'celebration', message_ar: `ممتاز يا بطل! جبت ${percentage}% في امتحان «${item.title}» وكسبت ${xpAwarded} نقطة خبرة!` }
        : { state: 'encouragement', message_ar: `محاولة رائعة (${percentage}%)! راجع الشروحات وحاول تاني علشان تقفل الامتحان.` };

    return res.status(201).json({
      submission_id: subId,
      score,
      max_score: maxScore,
      percentage,
      xp_awarded: xpAwarded,
      total_xp: stats?.xp,
      level: stats?.level,
      companion_reaction: reaction,
      breakdown,
    });
  });

  // ==========================================================================
  // 6. ASSIGNMENT SUBMISSION (STUDENT) & GRADING (TEACHER)
  // ==========================================================================
  router.post(
    '/assignments/:itemId/submit',
    requireAuth,
    requireRole('student'),
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message || 'فشل رفع ملف الواجب.' });
        next();
      });
    },
    (req, res) => {
      const item = db
        .prepare("SELECT * FROM content_items WHERE id = ? AND content_type = 'assignment'")
        .get(req.params.itemId);
      if (!item || !isItemCurrentlyVisibleToStudent(db, item, req.user.id)) {
        return res.status(403).json({ error: 'هذا الواجب غير متاح للتسليم حاليًا.' });
      }

      const submissionText = String(req.body?.submission_text || '').trim();
      if (!submissionText && !req.file) {
        return res.status(400).json({ error: 'يرجى كتابة إجابتك أو إرفاق ملف/صورة للواجب.' });
      }

      const storedName = req.file ? req.file.filename : '';
      const origName = req.file ? Buffer.from(req.file.originalname, 'latin1').toString('utf8') : '';
      const mimeType = req.file ? req.file.mimetype : '';

      const existing = db
        .prepare('SELECT id, file_stored_name FROM assignment_submissions WHERE content_item_id = ? AND student_id = ?')
        .get(item.id, req.user.id);

      let subId;
      if (existing) {
        subId = existing.id;
        db.prepare(
          `UPDATE assignment_submissions
           SET submission_text = ?,
               file_stored_name = CASE WHEN ? != '' THEN ? ELSE file_stored_name END,
               file_original_name = CASE WHEN ? != '' THEN ? ELSE file_original_name END,
               file_mime_type = CASE WHEN ? != '' THEN ? ELSE file_mime_type END,
               status = 'submitted',
               submitted_at = datetime('now')
           WHERE id = ?`
        ).run(submissionText, storedName, storedName, origName, origName, mimeType, mimeType, subId);
      } else {
        subId = uid();
        db.prepare(
          `INSERT INTO assignment_submissions
             (id, content_item_id, student_id, submission_text, file_stored_name, file_original_name, file_mime_type)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(subId, item.id, req.user.id, submissionText, storedName, origName, mimeType);
        addXp(db, req.user.id, 20, `سلمت واجب «${item.title}»`);
      }

      db.prepare("INSERT INTO notifications (id, user_id, title, body, kind) VALUES (?, ?, ?, ?, 'assignment')").run(
        uid(),
        item.teacher_id,
        `تسليم واجب جديد: ${item.title}`,
        `قام الطالب ${req.user.full_name} بتسليم واجب «${item.title}».`
      );

      const saved = db.prepare('SELECT * FROM assignment_submissions WHERE id = ?').get(subId);
      return res.status(201).json({ message: 'تم تسليم الواجب بنجاح! سيتم إشعارك فور تصحيحه من مدرسك.', submission: saved });
    }
  );

  router.put('/assignments/submissions/:submissionId/grade', requireAuth, requireRole('teacher'), (req, res) => {
    const sub = db
      .prepare(
        `SELECT asub.*, ci.teacher_id, ci.title as assignment_title, ci.max_grade
         FROM assignment_submissions asub
         JOIN content_items ci ON ci.id = asub.content_item_id
         WHERE asub.id = ?`
      )
      .get(req.params.submissionId);
    if (!sub || sub.teacher_id !== req.user.id) {
      return res.status(404).json({ error: 'التسليم غير موجود أو غير مصرح لك بتصحيحه.' });
    }

    const grade = Number(req.body?.grade);
    const feedback = String(req.body?.teacher_feedback || '').trim();
    if (Number.isNaN(grade) || grade < 0 || grade > sub.max_grade) {
      return res.status(400).json({ error: `الدرجة يجب أن تكون بين 0 و ${sub.max_grade}.` });
    }

    db.prepare(
      `UPDATE assignment_submissions
       SET grade = ?, teacher_feedback = ?, status = 'graded', graded_at = datetime('now')
       WHERE id = ?`
    ).run(grade, feedback, sub.id);

    db.prepare("INSERT INTO notifications (id, user_id, title, body, kind) VALUES (?, ?, ?, ?, 'grade')").run(
      uid(),
      sub.student_id,
      `تم تصحيح واجب «${sub.assignment_title}»`,
      `حصلت على ${grade} من ${sub.max_grade}${feedback ? ` — ملاحظة المدرس: ${feedback}` : ''}.`
    );

    const updated = db.prepare('SELECT * FROM assignment_submissions WHERE id = ?').get(sub.id);
    return res.json({ message: 'تم حفظ الدرجة وملاحظة المدرس بنجاح.', submission: updated });
  });

  // ==========================================================================
  // 7. VIDEO RESUME PROGRESS & TIMESTAMPED PERSONAL NOTES
  // ==========================================================================
  router.put('/videos/:itemId/progress', requireAuth, requireRole('student'), (req, res) => {
    const pos = Math.max(0, Number(req.body?.position_seconds) || 0);
    const dur = Math.max(0, Number(req.body?.duration_seconds) || 0);
    const completed = dur > 0 && pos / dur >= 0.85 ? 1 : 0;

    const existing = db
      .prepare('SELECT id FROM video_progress WHERE content_item_id = ? AND student_id = ?')
      .get(req.params.itemId, req.user.id);
    if (existing) {
      db.prepare(
        "UPDATE video_progress SET position_seconds = ?, duration_seconds = ?, completed = MAX(completed, ?), updated_at = datetime('now') WHERE id = ?"
      ).run(pos, dur, completed, existing.id);
    } else {
      db.prepare(
        'INSERT INTO video_progress (id, content_item_id, student_id, position_seconds, duration_seconds, completed) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(uid(), req.params.itemId, req.user.id, pos, dur, completed);
    }
    return res.json({ position_seconds: pos, duration_seconds: dur, completed: Boolean(completed) });
  });

  router.post('/videos/:itemId/notes', requireAuth, requireRole('student'), (req, res) => {
    const ts = Math.max(0, Number(req.body?.timestamp_seconds) || 0);
    const noteText = String(req.body?.note_text || '').trim();
    if (!noteText) return res.status(400).json({ error: 'يرجى كتابة نص الملاحظة.' });

    const id = uid();
    db.prepare(
      'INSERT INTO video_notes (id, content_item_id, student_id, timestamp_seconds, note_text) VALUES (?, ?, ?, ?, ?)'
    ).run(id, req.params.itemId, req.user.id, ts, noteText);
    const note = db.prepare('SELECT * FROM video_notes WHERE id = ?').get(id);
    return res.status(201).json({ note });
  });

  router.delete('/videos/notes/:noteId', requireAuth, requireRole('student'), (req, res) => {
    db.prepare('DELETE FROM video_notes WHERE id = ? AND student_id = ?').run(req.params.noteId, req.user.id);
    return res.json({ ok: true });
  });

  return router;
}
