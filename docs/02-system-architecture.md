# 02 — System Architecture
## البنية المعمارية لمنصة «يا واد يا شاطر يا لعيب»

### 1. نظرة معمارية عامة (High-Level Architecture)
تم اختيار معمارية **Full-Stack Web / Progressive Web App (PWA)** مبنية على **React + TypeScript + Vite** للواجهة و**Node.js 26 + Express + SQLite (`node:sqlite`)** للخادم، مع توافق كامل في مخطط قاعدة البيانات مع **PostgreSQL** (`database/schema.postgres.sql`) لتسهيل التوسع السحابي لاحقًا، وتوافق مع التغليف لتطبيقات الهواتف وسطح المكتب (PWA / Capacitor / Electron) أو ربط عميل Flutter بنفس الـ REST API لاحقًا.

```mermaid
flowchart TB
    subgraph Client["Frontend (React + TypeScript + PWA — RTL/LTR)"]
        UI["Screens & Learning Worlds"]
        Comp["Animated SVG Companion + Web Speech TTS"]
        NB["Smart Notebook Renderer & Print-to-PDF"]
        API["Typed API Client"]
    end

    subgraph Server["Backend API (Node.js 26 + Express)"]
        Auth["Auth Middleware (scrypt + HMAC-SHA256 JWT)"]
        Routes["REST Routes: Auth, Profiles, Classrooms, Materials, Notebooks, Quizzes, Admin AI"]
        Storage["Local / Cloud File Storage"]
    end

    subgraph AI["Modular AI Services Layer (ai_services/)"]
        Router["AI Provider Router & Fallback"]
        Mock["Honest Development Mock Provider"]
        Ollama["Local Ollama Adapter (Free)"]
        Gemini["Google Gemini Adapter"]
        OpenAI["OpenAI-Compatible Adapter"]
        OCR["Document & OCR Extractor"]
        NBE["Smart Notebook & Quiz Generator"]
    end

    subgraph DB["Relational Database"]
        SQLite["SQLite (WAL Mode — Dev/Local)"]
        PG["PostgreSQL Schema (Production Ready)"]
    end

    Client -->|"HTTPS / JSON + Multipart"| Server
    Routes --> Auth
    Routes --> Storage
    Routes --> AI
    Routes --> SQLite
    Router --> Mock
    Router --> Ollama
    Router --> Gemini
    Router --> OpenAI
    SQLite -.->|"Identical Relational Model"| PG
```

### 2. المبادئ المعمارية والأمنية
1. **فصل المسؤوليات (Separation of Concerns)**:
   - `frontend/`: واجهات المستخدم، نظام التصميم، إدارة الحالة (`AuthContext`, `ThemeContext`, `CompanionContext`)، ومحرّر الكشكول.
   - `backend/`: التحكم في الصلاحيات (RBAC)، معالجة الملفات، منطق الأعمال، وقواعد التسجيل والتصحيح.
   - `ai_services/`: طبقة معزولة تمامًا لمزودي الذكاء الاصطناعي والـ OCR؛ يمكن تبديل المزود دون تعديل سطر واحد في الواجهة.
   - `database/`: مخططات SQL صريحة لكل من SQLite وPostgreSQL.
2. **الأمان وحماية الأطفال**:
   - تشفير كلمات المرور بخوارزمية `crypto.scrypt` مع ملح عشوائي (Salt) فريد لكل مستخدم.
   - مفاتيح الـ AI تُخزَّن مشفرة بـ AES-256-GCM داخل الخادم ولا تُرسَل أبدًا في استجابات الـ API للواجهة (يُعرض فقط مؤشر `hasKey: true` وآخر 4 أحرف مقنّعة للمشرف).
   - حماية الوصول حسب الدور والفصل (`RBAC + Classroom Membership Guard`): الطالب لا يفتح دروس فصل لم ينضم إليه، والمدرس لا يعدل فصول غيره.
   - لا تُرسل بيانات شخصية أو صور أطفال لمزودي AI خارجيين افتراضيًا.
3. **الشفافية في وضع التطوير (Honest Development Mode)**:
   - عند عدم ضبط مفتاح API أو Ollama، تعمل المنصة بوضع `development_mock` حقيقي البنية (يستخرج النص الفعلي من الملفات النصية وPDF، ويُنشئ صفحات كشكول وأسئلة مهيكلة من النص المستخرج) مع شارة واضحة تخبر المدرس والمشرف أن النتيجة مولّدة بوضع التطوير المحلي وليس عبر نموذج سحابي.

### 3. توافق المنصات وملاحظات البناء (Platform Notes)
- **Windows / macOS / Linux**: يعمل مباشرة عبر المتصفح الحديث ويمكن تثبيته كتطبيق سطح مكتب (PWA Install) من Edge/Chrome.
- **Android / iOS**: واجهة متجاوبة بالكامل (Mobile-First Cards + RTL) مع `manifest.webmanifest` للتثبيت على الشاشة الرئيسية.
- **القيود الموثّقة الحالية**:
  - قراءة النصوص من صور السبورة (Image OCR) تتطلب في الإنتاج توصيل مزود Vision AI (مثل Gemini أو Ollama Vision `llava`/`qwen2.5vl`) أو محرك Tesseract محلي؛ في وضع التطوير المحلي بدون مزود رؤية خارجي، يقرأ النظام النصوص المضمّنة في ملفات TXT/MD/PDF، وعند رفع صورة يُظهر للمدرس مسودة مراجعة مع علامة `uncertain_span` ليراجعها أو يدخل النص الصحيح بأمان دون اختلاق.
  - النسخ الأصلية المتقدمة لمتاجر Android/iOS (APK/IPA) أو Flutter تحتاج لاحقًا تثبيت Flutter SDK أو Capacitor والربط مع نفس الـ Backend API دون إعادة بناء الخادم.
