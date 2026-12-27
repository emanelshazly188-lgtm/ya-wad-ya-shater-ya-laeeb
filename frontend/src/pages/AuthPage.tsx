import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, LogIn, UserPlus, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import type { AuthPayload, UserRole } from '../types';

export function AuthPage() {
  const [params] = useSearchParams();
  const initialMode = (params.get('mode') as 'login' | 'register' | 'recovery') || 'login';
  const initialRole = (params.get('role') as UserRole) || 'student';

  const [mode, setMode] = useState<'login' | 'register' | 'recovery'>(initialMode);
  const [role, setRole] = useState<'student' | 'teacher' | 'parent'>(
    initialRole === 'teacher' || initialRole === 'parent' ? initialRole : 'student'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devCodeHint, setDevCodeHint] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const { applyAuthPayload } = useAuth();
  const { triggerReaction } = useCompanion();
  const navigate = useNavigate();

  function routeAfterAuth(payload: AuthPayload) {
    const u = payload.user;
    if (u.role === 'admin') return navigate('/admin/ai');
    if (!u.onboarding_completed) {
      if (u.role === 'teacher') return navigate('/onboarding/teacher');
      if (u.role === 'parent') return navigate('/onboarding/parent');
      return navigate('/onboarding/student');
    }
    if (u.role === 'teacher') return navigate('/teacher');
    if (u.role === 'parent') return navigate('/parent');
    return navigate('/student');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'register') {
        const data = await apiRequest<AuthPayload>('/api/auth/register', {
          method: 'POST',
          body: { full_name: fullName, email, password, role, preferred_language: 'ar' },
        });
        applyAuthPayload(data);
        triggerReaction('celebration', `أهلًا بيك يا ${data.user.full_name}! يلا نضبط عالمك التعليمي في ثواني.`);
        routeAfterAuth(data);
      } else if (mode === 'login') {
        const data = await apiRequest<AuthPayload>('/api/auth/login', {
          method: 'POST',
          body: { email, password },
        });
        applyAuthPayload(data);
        triggerReaction('welcome', `مرحبًا بعودتك يا ${data.user.full_name}! جاهزين نكمل؟`);
        routeAfterAuth(data);
      } else if (mode === 'recovery') {
        if (!recoveryToken) {
          const res = await apiRequest<{ message: string; dev_recovery_code?: string }>('/api/auth/recovery/request', {
            method: 'POST',
            body: { email },
          });
          setInfo(res.message);
          if (res.dev_recovery_code) setDevCodeHint(res.dev_recovery_code);
        } else {
          const res = await apiRequest<{ message: string }>('/api/auth/recovery/reset', {
            method: 'POST',
            body: { email, token: recoveryToken, new_password: newPassword },
          });
          setInfo(res.message);
          setMode('login');
          setRecoveryToken('');
          setNewPassword('');
        }
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء المحاولة.');
    } finally {
      setBusy(false);
    }
  }

  async function quickDemoLogin(demoEmail: string, demoPass: string) {
    setError('');
    setBusy(true);
    try {
      const data = await apiRequest<AuthPayload>('/api/auth/login', {
        method: 'POST',
        body: { email: demoEmail, password: demoPass },
      });
      applyAuthPayload(data);
      triggerReaction('welcome', `دخلت بالحساب التجريبي (${data.user.full_name}). استكشف المنصة براحتك!`);
      routeAfterAuth(data);
    } catch (err: any) {
      setError(err.message || 'تعذر تسجيل الدخول بالحساب التجريبي.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-container" style={{ maxWidth: 920, paddingBottom: '4rem' }}>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="card card-gold">
          <div style={{ display: 'flex', gap: 8, marginBottom: '1.2rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setMode('login'); setError(''); setInfo(''); }}
            >
              <LogIn size={15} />
              تسجيل الدخول
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setMode('register'); setError(''); setInfo(''); }}
            >
              <UserPlus size={15} />
              حساب جديد
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'recovery' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setMode('recovery'); setError(''); setInfo(''); }}
            >
              <KeyRound size={15} />
              استعادة الحساب
            </button>
          </div>

          {error && (
            <div className="badge badge-danger" style={{ display: 'block', padding: '0.65rem 0.9rem', borderRadius: 10, marginBottom: 12 }}>
              {error}
            </div>
          )}
          {info && (
            <div className="badge badge-green" style={{ display: 'block', padding: '0.65rem 0.9rem', borderRadius: 10, marginBottom: 12 }}>
              {info}
              {devCodeHint && (
                <div style={{ marginTop: 6, fontWeight: 900 }}>
                  رمز الاستعادة (وضع التطوير): <code dir="ltr">{devCodeHint}</code>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'register' && (
              <>
                <div>
                  <label className="label">اختر نوع حسابك</label>
                  <div className="grid-3">
                    {[
                      { id: 'student', label: '🎓 طالب' },
                      { id: 'teacher', label: '👨‍🏫 مدرس' },
                      { id: 'parent', label: '👨‍👩‍👧 ولي أمر' },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={`btn btn-sm ${role === r.id ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setRole(r.id as 'student' | 'teacher' | 'parent')}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="full-name">الاسم الكامل</label>
                  <input
                    id="full-name"
                    className="input"
                    required
                    placeholder="مثال: آدم طارق أو أ. سارة محمد"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              </>
            )}

            <div>
              <label className="label" htmlFor="email-input">البريد الإلكتروني</label>
              <input
                id="email-input"
                type="email"
                dir="ltr"
                className="input"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {mode !== 'recovery' ? (
              <div>
                <label className="label" htmlFor="password-input">كلمة المرور</label>
                <input
                  id="password-input"
                  type="password"
                  dir="ltr"
                  className="input"
                  required
                  minLength={6}
                  placeholder="6 أحرف على الأقل"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="label">رمز الاستعادة (اتركه فارغًا لطلب رمز جديد أولًا)</label>
                  <input
                    className="input"
                    dir="ltr"
                    placeholder="مثال: A1B2C3D4"
                    value={recoveryToken}
                    onChange={(e) => setRecoveryToken(e.target.value)}
                  />
                </div>
                {recoveryToken && (
                  <div>
                    <label className="label">كلمة المرور الجديدة</label>
                    <input
                      type="password"
                      dir="ltr"
                      className="input"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}

            <button className="btn btn-primary btn-lg" disabled={busy} type="submit">
              {busy
                ? 'جاري المعالجة...'
                : mode === 'register'
                  ? 'إنشاء الحساب والبدء الآن'
                  : mode === 'login'
                    ? 'تسجيل الدخول'
                    : recoveryToken
                      ? 'تحديث كلمة المرور'
                      : 'طلب رمز استعادة'}
            </button>
          </form>
        </section>

        {/* Clearly Distinguished Demo Accounts Card */}
        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="#F5B82E" />
              حسابات تجريبية جاهزة للتجربة الفورية
            </h3>
            <span className="badge badge-warn">بيانات تطوير</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.6, marginTop: 0 }}>
            هذه الحسابات مخصّصة لتجربة المنصة بسرعة دون الحاجة لإنشاء حساب، وهي مفصولة تمامًا عن أي حساب حقيقي تسجّله
            بنفسك:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ justifyContent: 'space-between' }}
              disabled={busy}
              onClick={() => quickDemoLogin('teacher@demo.ywysyl.edu', 'Demo1234!')}
            >
              <span>👨‍🏫 دخول كـ مدرس (أ. كريم — فصل MATH7A)</span>
              <span className="badge">تجريبي</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              style={{ justifyContent: 'space-between' }}
              disabled={busy}
              onClick={() => quickDemoLogin('student@demo.ywysyl.edu', 'Demo1234!')}
            >
              <span>🎓 دخول كـ طالب (آدم — عالم الأبطال)</span>
              <span className="badge badge-gold">تجريبي</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              style={{ justifyContent: 'space-between' }}
              disabled={busy}
              onClick={() => quickDemoLogin('parent@demo.ywysyl.edu', 'Demo1234!')}
            >
              <span>👨‍👩‍👧 دخول كـ ولي أمر (مرتبط بآدم)</span>
              <span className="badge badge-green">تجريبي</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              style={{ justifyContent: 'space-between' }}
              disabled={busy}
              onClick={() => quickDemoLogin('admin@demo.ywysyl.edu', 'Admin1234!')}
            >
              <span>⚙️ دخول كـ مشرف (إعدادات الذكاء الاصطناعي)</span>
              <span className="badge badge-warn">Admin</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
