import { Link, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Settings,
  Sun,
  Moon,
  Languages,
  Sparkles,
  Focus,
  Cpu,
  UserCircle2,
  Home,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo } from './BrandLogo';
import type { StudentProfile } from '../types';

export function NavigationShell() {
  const { user, profile, logout } = useAuth();
  const { lang, setLang, colorMode, setColorMode, focusMode, setFocusMode } = useTheme();
  const navigate = useNavigate();

  const homePath =
    user?.role === 'teacher'
      ? '/teacher'
      : user?.role === 'parent'
        ? '/parent'
        : user?.role === 'admin'
          ? '/admin/ai'
          : '/student';

  const roleLabels: Record<string, string> = {
    student: lang === 'ar' ? 'طالب' : 'Student',
    teacher: lang === 'ar' ? 'مدرس' : 'Teacher',
    parent: lang === 'ar' ? 'ولي أمر' : 'Parent',
    admin: lang === 'ar' ? 'مشرف' : 'Admin',
  };

  const studentProfile = user?.role === 'student' ? (profile as StudentProfile | null) : null;

  return (
    <header className="nav-bar no-print">
      <div className="nav-inner">
        <Link to={user ? homePath : '/'} style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'inherit' }}>
          <BrandLogo size={40} />
          <div>
            <div style={{ fontWeight: 900, fontSize: '1.05rem', color: 'var(--accent-primary)', lineHeight: 1.15 }}>
              {lang === 'ar' ? 'يا واد يا شاطر يا لعيب' : 'Ya Wad Ya Shater Ya Laeeb'}
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              {lang === 'ar' ? 'المنصة التعليمية الذكية والشخصية' : 'AI Personalized Learning Platform'}
            </div>
          </div>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {user && (
            <>
              <Link to={homePath} className="btn btn-ghost btn-sm">
                <Home size={15} />
                {lang === 'ar' ? 'الرئيسية' : 'Home'}
              </Link>

              {user.role === 'student' && (
                <>
                  <Link to="/student/avatar" className="btn btn-ghost btn-sm">
                    <Sparkles size={15} />
                    {lang === 'ar' ? 'الأفاتار والرفيق' : 'Avatar'}
                  </Link>
                  <button
                    className={`btn btn-sm ${focusMode ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setFocusMode(!focusMode)}
                    title="وضع التركيز — يقلل التشتت أثناء المذاكرة"
                  >
                    <Focus size={15} />
                    {lang === 'ar' ? (focusMode ? 'إنهاء التركيز' : 'وضع التركيز') : 'Focus'}
                  </button>
                  {studentProfile && (
                    <span className="badge badge-gold">
                      <Star size={13} fill="currentColor" />
                      {studentProfile.xp} XP · {lang === 'ar' ? `مستوى ${studentProfile.level}` : `Lv.${studentProfile.level}`}
                    </span>
                  )}
                </>
              )}

              {user.role === 'admin' && (
                <Link to="/admin/ai" className="btn btn-primary btn-sm">
                  <Cpu size={15} />
                  {lang === 'ar' ? 'إعدادات الذكاء الاصطناعي' : 'AI Settings'}
                </Link>
              )}

              <Link to="/settings" className="btn btn-ghost btn-sm" title="الإعدادات وإمكانية الوصول">
                <Settings size={15} />
              </Link>
            </>
          )}

          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            title="تبديل اللغة (العربية RTL / English LTR)"
          >
            <Languages size={15} />
            {lang === 'ar' ? 'EN' : 'عربي'}
          </button>

          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setColorMode(colorMode === 'dark' ? 'light' : 'dark')}
            title="تبديل الوضع الليلي / النهاري"
          >
            {colorMode === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {user && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="badge">
                <UserCircle2 size={14} />
                {user.full_name.replace(/\s*\((حساب تجريبي|ولي أمر تجريبي|تجريبي)\)\s*/g, '')} ({roleLabels[user.role]})
              </span>
              {user.is_demo && <span className="badge badge-warn">حساب تجريبي</span>}
              <button
                className="btn btn-danger btn-sm"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
              >
                <LogOut size={15} />
                {lang === 'ar' ? 'خروج' : 'Sign Out'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
