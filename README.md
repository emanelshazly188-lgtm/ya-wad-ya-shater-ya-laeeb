# يا واد يا شاطر يا لعيب (Ya Wad Ya Shater Ya Laeeb)
### منصة تعليمية ذكية وشخصية مدعومة بالذكاء الاصطناعي — المرحلة 1 + نواة الـ MVP

> **الميزة الجوهرية:** المدرس يرفع الدرس مرة واحدة (صورة سبورة، ورقة مكتوبة، PDF أو ملف نصي)، والمنصة تحوّله بعد مراجعته إلى **كشكول ذكي مكتوب بخط اليد قابل للتخصيص** و**اختبار تفاعلي** داخل عالم تعليمي خاص بكل طالب، مع شخصية مرافقة متحركة وصوت تعليمي مجاني.

---

## نظرة سريعة على البنية التقنية
| الطبقة | التقنية المستخدمة | ملاحظات |
|---|---|---|
| **Frontend** | React + TypeScript + Vite + PWA | واجهة عربية RTL افتراضية + إنجليزية LTR، متجاوبة لـ Windows وAndroid وiOS |
| **Backend** | Node.js 26 + Express + Multer | مصادقة `scrypt` + JWT، صلاحيات أدوار RBAC، حفظ ملفات آمن |
| **Database** | SQLite (`node:sqlite` WAL) + PostgreSQL Schema | بيانات دائمة محليًا دون إعداد + `database/schema.postgres.sql` جاهز للإنتاج |
| **AI Services** | طبقة موحدة (`ai_services/`) | تدعم Ollama المحلي المجاني، Gemini، OpenAI، ووضع التطوير المحلي الشفاف |
| **Voice (TTS)** | Web Speech API (مجاني افتراضيًا) | قراءة عربية وإنجليزية مع تحكم بالسرعة والكتم وبديل نصي كامل |

---

## هيكل المشروع
```text
ya-wad-ya-shater-ya-laeeb/
├── docs/              # الوثائق المعمارية الـ 8 + ملف PROGRESS.md
├── database/          # schema.sqlite.sql و schema.postgres.sql
├── ai_services/       # محول مزودي AI، مستخرج OCR، محرك الكشكول والأسئلة
├── backend/           # خادم Express + المسارات + الاختبارات التلقائية
├── frontend/          # تطبيق React + TypeScript + نظام العوالم والكشكول
├── assets/            # تراخيص الأصول والخطوط
└── .env.example       # مثال المتغيرات البيئية (بدون أي مفاتيح حقيقية)
```

---

## التشغيل المحلي السريع (Windows / macOS / Linux)

### 1. تثبيت الاعتماديات
```bash
npm run install:all
```
*(في Windows PowerShell إذا كانت سياسة السكربتات مقيّدة استخدم `npm.cmd run install:all`.)*

### 2. إعداد البيئة (اختياري — يعمل فورًا بدون إعداد)
انسخ `.env.example` إلى `.env` إذا أردت تخصيص المنفذ أو ربط مزود AI خارجي.

### 3. تشغيل الخادم والواجهة
في نافذتين (أو شغّل البناء الإنتاجي من الخادم مباشرة):
```bash
# وضع التطوير
npm run dev:backend
npm run dev:frontend

# أو البناء والتشغيل الموحّد على http://localhost:4000
npm run build
npm run start
```

### 4. تشغيل الاختبارات التلقائية (معايير القبول الـ 20)
```bash
npm test
```

---

## الحسابات التجريبية الجاهزة (للتطوير فقط — مميّزة بوضوح)
يتم إنشاء حسابات تجريبية واقعية تلقائيًا عند أول تشغيل لتجربة كل الأدوار فورًا:

| الدور | البريد الإلكتروني | كلمة المرور | ملاحظات |
|---|---|---|---|
| **مدرس** | `teacher@demo.ywysyl.edu` | `Demo1234!` | لديه فصل جاهز بكود `MATH7A` ودرس منشور |
| **طالب** | `student@demo.ywysyl.edu` | `Demo1234!` | منضم لفصل الرياضيات + كود ربط ولي الأمر `LINK-ADAM-01` |
| **ولي أمر** | `parent@demo.ywysyl.edu` | `Demo1234!` | مرتبط تلقائيًا بحساب الطالب التجريبي |
| **مشرف** | `admin@demo.ywysyl.edu` | `Admin1234!` | يصل إلى لوحة «إعدادات الذكاء الاصطناعي» |

---

## إعداد مزودي الذكاء الاصطناعي (AI Providers)
1. سجّل الدخول بحساب **المشرف** (`admin@demo.ywysyl.edu`).
2. افتح صفحة **إعدادات الذكاء الاصطناعي**.
3. اختر بين:
   - **Development Mock**: يعمل فورًا دون مفتاح ويوضح ذلك بشارة صريحة.
   - **Ollama (محلي مجاني)**: شغّل `ollama serve` ثم اضغط **اختبار الاتصال**.
   - **Gemini API / OpenAI API**: أدخل المفتاح واضغط **حفظ واختبار الاتصال** (المفتاح يُشفَّر على الخادم ولا يُرسَل للواجهة أبدًا).

---

## تعليمات التوزيع على المنصات (Windows / Android / iOS / Web)
- **Web / PWA (جاهز الآن)**: انشر مجلد `frontend/dist` أو قدّمه عبر الخادم `backend/src/server.mjs`؛ يدعم التثبيت الفوري كتطبيق على Windows (Edge/Chrome) وAndroid (Chrome) وiOS (Safari → Add to Home Screen).
- **Android / iOS Native (مرحلة لاحقة)**: يمكن تغليف الواجهة بـ Capacitor أو بناء عميل Flutter مرتبط بنفس نقاط الـ REST API الموثّقة في `docs/02-system-architecture.md`.

---

## الوثائق الكاملة
- [01 — وثيقة متطلبات المنتج (PRD)](docs/01-prd.md)
- [02 — البنية المعمارية](docs/02-system-architecture.md)
- [03 — تصميم قاعدة البيانات](docs/03-database-design.md)
- [04 — خريطة الشاشات والتنقل](docs/04-screen-navigation-map.md)
- [05 — خارطة التنفيذ المرحلية](docs/05-implementation-roadmap.md)
- [06 — قائمة الاعتماديات](docs/06-dependencies.md)
- [07 — الخدمات الخارجية](docs/07-external-services.md)
- [08 — فئات التكاليف التقديرية](docs/08-cost-estimates.md)
- [تقرير حالة المشروع والقيود المعروفة](docs/PROGRESS.md)
