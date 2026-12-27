import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  BookOpenCheck,
  Users,
  Sparkles,
  ShieldCheck,
  NotebookPen,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import { BrandLogo } from '../components/BrandLogo';
import { CompanionSvg } from '../components/CompanionWidget';

export function SplashWelcomePage() {
  const { user } = useAuth();
  const { triggerReaction } = useCompanion();
  const navigate = useNavigate();

  useEffect(() => {
    triggerReaction('welcome', 'أهلًا بيك في يا واد يا شاطر يا لعيب! تحب تدخل من أنهي باب؟');
  }, [triggerReaction]);

  useEffect(() => {
    if (user) {
      if (user.role === 'teacher') navigate('/teacher');
      else if (user.role === 'parent') navigate('/parent');
      else if (user.role === 'admin') navigate('/admin/ai');
      else navigate('/student');
    }
  }, [user, navigate]);

  const doors = [
    {
      role: 'student',
      image: '/assets/characters/student-boy.jpg',
      secondaryImage: '/assets/characters/student-girl.jpg',
      title: 'أنا طالب',
      subtitle: 'ادخل عالمك التعليمي، اختار شخصيتك الأنمي، وذاكر من كشكولك الذكي بخط اليد.',
      badge: '4 عوالم تعليمية · 9 ثيمات',
      icon: <GraduationCap size={22} color="#F5B82E" />,
    },
    {
      role: 'teacher',
      image: '/assets/characters/teacher-hero.jpg',
      title: 'أنا مدرس',
      subtitle: 'أنشئ فصولك، ارفع صورة السبورة أو الملف، وولّد كشكولًا واختبارات لطلابك بدقائق.',
      badge: 'مراجعة OCR · اعتماد قبل النشر',
      icon: <BookOpenCheck size={22} color="#2997FF" />,
    },
    {
      role: 'parent',
      image: '/assets/characters/parent-hero.jpg',
      title: 'أنا ولي أمر',
      subtitle: 'اربط حسابك بحساب ابنك أو بنتك وتابع التقدم الدراسي والمهارات بوضوح وأمان.',
      badge: 'تقارير إيجابية وضوابط حماية',
      icon: <Users size={22} color="#22C55E" />,
    },
  ];

  return (
    <main className="app-container" style={{ paddingTop: '1.75rem', paddingBottom: '5.5rem' }}>
      {/* Animated Hero Splash Banner with Egyptian Anime Cast & Floating Mascots */}
      <section
        className="card card-gold"
        style={{
          textAlign: 'center',
          padding: '2.1rem 1.5rem',
          background:
            'radial-gradient(circle at top center, rgba(41,151,255,0.24), transparent 58%), linear-gradient(155deg, #132248 0%, #0B1530 100%)',
          marginBottom: '1.75rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <img
            src="/assets/characters/student-boy.jpg"
            alt="طالب أنمي"
            style={{
              width: 78,
              height: 78,
              borderRadius: 22,
              objectFit: 'cover',
              border: '2.5px solid #2997FF',
              boxShadow: '0 10px 24px rgba(0,0,0,0.4)',
            }}
          />
          <BrandLogo size={64} />
          <CompanionSvg type="robot" state="welcome" size={84} floating />
          <img
            src="/assets/characters/companion-racecar.jpg"
            alt="العربية الذكية المرافقة"
            style={{
              width: 78,
              height: 78,
              borderRadius: 22,
              objectFit: 'cover',
              border: '2.5px solid #F5B82E',
              boxShadow: '0 10px 24px rgba(0,0,0,0.4)',
            }}
          />
          <img
            src="/assets/characters/student-girl.jpg"
            alt="طالبة أنمي"
            style={{
              width: 78,
              height: 78,
              borderRadius: 22,
              objectFit: 'cover',
              border: '2.5px solid #2997FF',
              boxShadow: '0 10px 24px rgba(0,0,0,0.4)',
            }}
          />
        </div>

        <span className="badge badge-gold" style={{ marginBottom: 12 }}>
          <Sparkles size={14} />
          منصة تعليمية مصرية ذكية وشخصية — AI-Powered Learning Universe
        </span>

        <h1 style={{ fontSize: 'clamp(1.75rem, 3.6vw, 2.7rem)', margin: '0.4rem 0 0.7rem', fontWeight: 900 }}>
          يا واد يا شاطر يا لعيب
        </h1>

        <p
          style={{
            fontSize: '1.18rem',
            fontWeight: 700,
            color: 'var(--gold-400)',
            margin: '0 auto 0.65rem',
            maxWidth: 680,
          }}
        >
          «أهلًا بيك في يا واد يا شاطر يا لعيب! تحب تدخل من أنهي باب؟»
        </p>

        <p style={{ color: 'var(--text-secondary)', maxWidth: 660, margin: '0 auto', lineHeight: 1.7 }}>
          المدرس يرفع الدرس مرة واحدة، والمنصة تحوّله بعد مراجعته إلى كشكول ذكي مكتوب بخط اليد وتجربة تعليمية
          شخصية لكل طالب حسب عمره واهتماماته ومستواه.
        </p>
      </section>

      {/* Three Animated Doors with Anime Portraits */}
      <section aria-label="اختيار نوع المستخدم" style={{ marginBottom: '2rem' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '1rem', fontSize: '1.3rem' }}>
          أنت طالب ولا مدرس ولا ولي أمر؟
        </h2>
        <div className="grid-3">
          {doors.map((door) => (
            <button
              key={door.role}
              type="button"
              className="door-card"
              onClick={() => navigate(`/auth?role=${door.role}&mode=register`)}
              style={{ color: 'var(--text-primary)' }}
            >
              {door.secondaryImage ? (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: 12 }}>
                  <img
                    src={door.image}
                    alt={door.title}
                    style={{
                      width: 96,
                      height: 96,
                      borderRadius: 24,
                      objectFit: 'cover',
                      border: '3px solid #F5B82E',
                      boxShadow: '0 10px 24px rgba(0,0,0,0.4)',
                      marginInlineEnd: -14,
                      zIndex: 2,
                    }}
                  />
                  <img
                    src={door.secondaryImage}
                    alt="طالبة أنمي"
                    style={{
                      width: 96,
                      height: 96,
                      borderRadius: 24,
                      objectFit: 'cover',
                      border: '3px solid #2997FF',
                      boxShadow: '0 10px 24px rgba(0,0,0,0.4)',
                    }}
                  />
                </div>
              ) : (
                <img src={door.image} alt={door.title} className="door-character-art" />
              )}

              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                {door.icon}
                <span style={{ fontSize: '1.35rem', fontWeight: 900 }}>{door.title}</span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.93rem', lineHeight: 1.65, minHeight: 66 }}>
                {door.subtitle}
              </p>
              <span className="badge badge-gold">{door.badge}</span>
              <div
                style={{
                  marginTop: 14,
                  fontWeight: 800,
                  color: 'var(--accent-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                افتح الباب وابدأ الآن
                <ArrowLeft size={16} />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="grid-3" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <NotebookPen size={24} color="#F5B82E" />
          <h3 style={{ margin: '0.5rem 0 0.35rem' }}>كشكول ذكي بخط اليد</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0, lineHeight: 1.6 }}>
            نسخة مطابقة لمحتوى المدرس ونسخة تعليمية مبسّطة، مع اختيار نوع الورق، لون القلم، الخط العربي والإنجليزي،
            وتصدير PDF للطباعة.
          </p>
        </div>
        <div className="card">
          <Sparkles size={24} color="#2997FF" />
          <h3 style={{ margin: '0.5rem 0 0.35rem' }}>عوالم وشخصيات بلا قيود</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0, lineHeight: 1.6 }}>
            4 عوالم حسب المرحلة العمرية و9 ثيمات حرة الاختيار مع شخصيات أنمي وتشيبي أصلية ورفيق متحرك وصوت تعليمي
            مجاني.
          </p>
        </div>
        <div className="card">
          <ShieldCheck size={24} color="#22C55E" />
          <h3 style={{ margin: '0.5rem 0 0.35rem' }}>مجاني أولًا وآمن للأطفال</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0, lineHeight: 1.6 }}>
            لا يُطلب من الطلاب أي API Key، مع دعم Ollama المحلي وGemini وOpenAI من لوحة المشرف فقط، وحسابات خاصة محمية.
          </p>
        </div>
      </section>

      <div style={{ textAlign: 'center', display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/auth?mode=login')}>
          لديك حساب بالفعل؟ سجّل الدخول أو جرّب الحسابات التجريبية
        </button>
      </div>
    </main>
  );
}
