# 03 — Database Relationship Design
## تصميم قاعدة البيانات والعلاقات (ERD)

تستخدم المنصة **20 جدولًا علائقيًا مترابطًا** منفّذة فعليًا في `database/schema.sqlite.sql` ومتطابقة في البنية مع `database/schema.postgres.sql` للترحيل المباشر إلى PostgreSQL أو Supabase.

```mermaid
erDiagram
    users ||--o| student_profiles : "has student profile"
    users ||--o| teacher_profiles : "has teacher profile"
    users ||--o| parent_profiles : "has parent profile"
    users ||--o{ password_recovery_tokens : "requests recovery"
    users ||--o{ guardian_child_links : "parent links child"
    users ||--o{ classrooms : "teacher creates"
    classrooms ||--o{ classroom_memberships : "enrolls"
    users ||--o{ classroom_memberships : "student joins"
    classrooms ||--o{ lessons : "contains"
    lessons ||--o{ uploaded_materials : "source files"
    lessons ||--o{ student_notebooks : "personalized notebooks"
    users ||--o{ notebook_templates : "saves templates"
    lessons ||--o{ quizzes : "has quizzes"
    quizzes ||--o{ quiz_questions : "contains"
    quizzes ||--o{ quiz_submissions : "student attempts"
    lessons ||--o{ student_progress : "tracks mastery"
    users ||--o{ user_achievements : "earns"
    achievements ||--o{ user_achievements : "awarded to"
    users ||--o{ xp_history : "logs xp"
    users ||--o{ notifications : "receives"
    users ||--o{ consent_records : "audits consent"
```

### ملخص المجموعات الجدولية
1. **الهوية والحسابات**: `users`, `password_recovery_tokens`, `student_profiles`, `teacher_profiles`, `parent_profiles`, `guardian_child_links`, `consent_records`.
2. **الفصول والدروس والمواد**: `classrooms`, `classroom_memberships`, `lessons`, `uploaded_materials`.
3. **الكشكول الذكي**: `student_notebooks` (يحفظ وضع الكشكول، الخط، لون القلم، التظليل، الورق، الملصقات، الملاحظات الشخصية، ترتيب الصفحات لكل طالب ولكل درس) + `notebook_templates`.
4. **الاختبارات والتقدم والتحفيز**: `quizzes`, `quiz_questions`, `quiz_submissions`, `student_progress`, `achievements`, `user_achievements`, `xp_history`, `notifications`.
5. **إدارة الذكاء الاصطناعي المركزية**: `ai_provider_settings` (المزود، المفتاح المشفّر، الحد اليومي، نتيجة آخر اختبار) + `ai_request_logs` (سجل طلبات خالٍ من البيانات الحساسة).

### استمرارية البيانات (Persistence Guarantee)
كل التعديلات — بما فيها اختيار العالم والثيم والأفاتار، الكشكول المخصص، إجابات الاختبارات، نقاط الخبرة، ونتائج الطلاب في لوحة المدرس — تُحفظ فورًا في SQLite بوضع `WAL` مع تفعيل قيود المفاتيح الخارجية `PRAGMA foreign_keys = ON`.
