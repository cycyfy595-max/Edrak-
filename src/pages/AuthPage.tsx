import React, { useState } from 'react';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { Mail, Lock, User, Globe, Building2, ArrowLeft, Eye, EyeOff, CheckCircle2, AlertCircle } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { EDRAKLogo, ATHARLogo } from '../components/BrandLogos';
import { EDUCATION_STAGES } from '../data/facultiesCatalog';
import type { Language } from '../types/edrak';

interface AuthPageProps {
  language: Language;
  onToggleLanguage: () => void;
  onAuthComplete: (extra?: {
    displayName?: string;
    country?: string;
    institution?: string;
    stage?: string;
    language?: Language;
  }) => void;
}

export function AuthPage({ language, onToggleLanguage, onAuthComplete }: AuthPageProps) {
  const [tab, setTab] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [country, setCountry] = useState('مصر');
  const [institution, setInstitution] = useState('');
  const [stage, setStage] = useState('university');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isAr = language === 'ar';

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onAuthComplete({ language });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        msg.includes('popup-closed')
          ? isAr ? 'تم إغلاق نافذة تسجيل الدخول.' : 'Sign-in popup was closed.'
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (tab === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onAuthComplete({ language });
      } else if (tab === 'signup') {
        if (!displayName.trim()) {
          throw new Error(isAr ? 'يُرجى إدخال الاسم الكامل.' : 'Please enter your full name.');
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        onAuthComplete({
          displayName: displayName.trim(),
          country: country.trim(),
          institution: institution.trim(),
          stage,
          language,
        });
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice(
          isAr
            ? 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.'
            : 'Password reset email sent. Check your inbox.'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setError(
          isAr
            ? 'تسجيل الدخول بالبريد الإلكتروني غير مفعّل بعد في Firebase Console. يمكنك الدخول فورًا عبر Google Sign-In، أو تفعيل خيار Email/Password من Firebase Auth.'
            : 'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In now, or enable Email/Password under Firebase Authentication.'
        );
      } else if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
        setError(isAr ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' : 'Invalid email or password.');
      } else if (msg.includes('email-already-in-use')) {
        setError(isAr ? 'هذا البريد الإلكتروني مسجل بالفعل.' : 'This email is already registered.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#04090d] text-white relative overflow-hidden">
      {/* Subtle ambient glows */}
      <div className="pointer-events-none absolute -top-24 right-1/4 w-[520px] h-[520px] rounded-full bg-emerald-500/10 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-0 left-0 w-[440px] h-[440px] rounded-full bg-violet-600/12 blur-[130px]" />

      {/* Hero / Identity Side */}
      <div className="lg:w-[52%] p-8 lg:p-14 flex flex-col justify-between relative z-10 border-b lg:border-b-0 lg:border-l border-emerald-500/10">
        <div className="flex items-center justify-between gap-4">
          <EDRAKLogo />
          <button
            onClick={onToggleLanguage}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 transition cursor-pointer"
          >
            {isAr ? 'English' : 'العربية'}
          </button>
        </div>

        <div className="my-10 lg:my-0 space-y-8 max-w-xl">
          <div className="flex items-center gap-5">
            <ATHARLogo size={82} state="speaking" />
            <div>
              <p className="text-sm text-[#5eead4] font-semibold">
                {isAr ? 'أثَر | ATHAR' : 'ATHAR Smart Tutor'}
              </p>
              <h1 className="text-3xl lg:text-5xl font-extrabold leading-tight tracking-tight mt-1">
                {isAr ? 'مدرسك الذكي الشخصي في كل تخصص' : 'Your Personal Smart Tutor in Every Major'}
              </h1>
            </div>
          </div>

          <p className="text-slate-300 text-base lg:text-lg leading-relaxed">
            {isAr
              ? 'منصة تعليمية شاملة تتكيف مع كليتك وقسمك ومقرراتك: محادثة صوتية مباشرة ثنائية الاتجاه، سبورة تفاعلية ترسم أثناء الشرح، تحليل الكتب والمحاضرات، واختبارات ذكية مع تتبع دقيق لتقدمك.'
              : 'A complete educational platform tailored to your faculty and courses: real-time bidirectional live voice tutoring, synchronized interactive whiteboard, document analysis, and adaptive exams.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {[
              { title: isAr ? 'محادثة صوتية حية' : 'Live Voice Tutor', sub: isAr ? 'تحدث وقاطع أثَر لحظيًا' : 'Speak & interrupt live' },
              { title: isAr ? 'سبورة متزامنة' : 'Synced Whiteboard', sub: isAr ? 'رسم وشرح خطوة بخطوة' : 'Live step-by-step visuals' },
              { title: isAr ? '22+ كلية وتخصص' : '22+ Faculties', sub: isAr ? 'أدوات مخصصة لكل مسار' : 'Tailored tools per major' },
            ].map((item) => (
              <div key={item.title} className="edrak-glass rounded-xl p-4">
                <div className="text-sm font-bold text-[#5eead4]">{item.title}</div>
                <div className="text-xs text-slate-400 mt-1">{item.sub}</div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          {isAr ? 'مع إدراك ... مستقبلك يبدأ من هنا' : 'With EDRAK ... your future starts here'}
        </p>
      </div>

      {/* Form Side */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 relative z-10">
        <div className="edrak-glass w-full max-w-md rounded-2xl p-7 lg:p-9 space-y-6">
          <div className="text-center space-y-1">
            <h2 className="text-2xl font-bold text-white">
              {tab === 'login'
                ? isAr ? 'تسجيل الدخول' : 'Welcome Back'
                : tab === 'signup'
                  ? isAr ? 'إنشاء حساب طالب جديد' : 'Create Student Account'
                  : isAr ? 'استعادة كلمة المرور' : 'Reset Password'}
            </h2>
            <p className="text-xs text-slate-400">
              {isAr ? 'حساب مستقل وآمن يحفظ موادك وذاكرة أثَر الخاصة بك' : 'Secure private account storing your courses and ATHAR memory'}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/40 border border-white/10">
            <button
              type="button"
              onClick={() => { setTab('login'); setError(''); setNotice(''); }}
              className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                tab === 'login' ? 'bg-emerald-500/20 text-[#5eead4] border border-emerald-400/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              {isAr ? 'دخول' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => { setTab('signup'); setError(''); setNotice(''); }}
              className={`py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                tab === 'signup' ? 'bg-emerald-500/20 text-[#5eead4] border border-emerald-400/30' : 'text-slate-400 hover:text-white'
              }`}
            >
              {isAr ? 'حساب جديد' : 'Sign Up'}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-400/30 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{notice}</span>
            </div>
          )}

          {/* Google Sign-In */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-white text-slate-900 font-semibold text-sm flex items-center justify-center gap-2.5 hover:bg-slate-100 transition cursor-pointer disabled:opacity-60"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {isAr ? 'المتابعة باستخدام Google' : 'Continue with Google'}
          </button>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <div className="h-px flex-1 bg-white/10" />
            <span>{isAr ? 'أو بالبريد الإلكتروني' : 'Or with email'}</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {tab === 'signup' && (
              <>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={isAr ? 'الاسم الكامل' : 'Full name'}
                    className="w-full bg-black/40 border border-white/10 focus:border-[#14f1c6]/60 rounded-xl py-3 ps-10 pe-4 text-sm text-white outline-none transition"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <Globe className="w-4 h-4 text-slate-400 absolute top-3.5 start-3" />
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder={isAr ? 'الدولة' : 'Country'}
                      className="w-full bg-black/40 border border-white/10 focus:border-[#14f1c6]/60 rounded-xl py-3 ps-9 pe-3 text-sm text-white outline-none transition"
                    />
                  </div>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="w-full bg-black/60 border border-white/10 focus:border-[#14f1c6]/60 rounded-xl py-3 px-3 text-sm text-white outline-none transition"
                  >
                    {EDUCATION_STAGES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isAr ? s.ar : s.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder={isAr ? 'الجامعة أو المدرسة (اختياري)' : 'University / School (optional)'}
                    className="w-full bg-black/40 border border-white/10 focus:border-[#14f1c6]/60 rounded-xl py-3 ps-10 pe-4 text-sm text-white outline-none transition"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isAr ? 'البريد الإلكتروني' : 'Email address'}
                className="w-full bg-black/40 border border-white/10 focus:border-[#14f1c6]/60 rounded-xl py-3 ps-10 pe-4 text-sm text-white outline-none transition"
              />
            </div>

            {tab !== 'reset' && (
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isAr ? 'كلمة المرور' : 'Password'}
                  className="w-full bg-black/40 border border-white/10 focus:border-[#14f1c6]/60 rounded-xl py-3 ps-10 pe-10 text-sm text-white outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute top-3.5 end-3 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}

            {tab === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => { setTab('reset'); setError(''); setNotice(''); }}
                  className="text-xs text-[#5eead4] hover:underline cursor-pointer"
                >
                  {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="edrak-btn-primary w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {loading
                ? isAr ? 'جارٍ التنفيذ...' : 'Processing...'
                : tab === 'login'
                  ? isAr ? 'دخول إلى إدراك' : 'Sign in to EDRAK'
                  : tab === 'signup'
                    ? isAr ? 'إنشاء الحساب والمتابعة' : 'Create Account'
                    : isAr ? 'إرسال رابط الاستعادة' : 'Send Reset Link'}
              {!loading && <ArrowLeft className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />}
            </button>

            {tab === 'reset' && (
              <button
                type="button"
                onClick={() => setTab('login')}
                className="w-full text-center text-xs text-slate-400 hover:text-white py-1 cursor-pointer"
              >
                {isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
