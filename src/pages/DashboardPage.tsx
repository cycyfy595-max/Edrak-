import React from 'react';
import {
  BookOpen,
  FileText,
  ClipboardCheck,
  Calendar,
  NotebookPen,
  BarChart3,
  Mic,
  PenTool,
  Sparkles,
  Award,
  Users,
  Library,
  Scale,
  Code2,
  Stethoscope,
  Music2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Zap,
  GraduationCap,
} from 'lucide-react';
import { ATHARLogo } from '../components/BrandLogos';
import { getT } from '../lib/i18n';
import type {
  Course,
  CustomDashboardCard,
  Faculty,
  Language,
  Lecture,
  PageId,
  QuizRecord,
  StudyTask,
  UserProfile,
} from '../types/edrak';

interface DashboardPageProps {
  language: Language;
  profile: UserProfile;
  faculty?: Faculty;
  courses: Course[];
  lectures: Lecture[];
  quizzes: QuizRecord[];
  tasks: StudyTask[];
  heroTitle?: string;
  heroSubtitle?: string;
  heroCta?: string;
  textOverrides?: Record<string, string>;
  customDashboardCards?: CustomDashboardCard[];
  showQuickAccess?: boolean;
  showFaculties?: boolean;
  showTasks?: boolean;
  onNavigate: (page: PageId, ctx?: { facultyId?: string; prompt?: string }) => void;
  onToggleTask: (task: StudyTask) => void;
}

export function DashboardPage({
  language,
  profile,
  faculty,
  courses,
  lectures,
  quizzes,
  tasks,
  heroTitle,
  heroSubtitle,
  heroCta,
  textOverrides,
  customDashboardCards = [],
  showQuickAccess = true,
  showFaculties = true,
  showTasks = true,
  onNavigate,
  onToggleTask,
}: DashboardPageProps) {
  const t = getT(language, textOverrides);
  const isAr = language === 'ar';
  const Arrow = isAr ? ArrowLeft : ArrowRight;

  const todayTasks = tasks.slice(0, 4);
  const completedToday = todayTasks.filter((tk) => tk.completed).length;
  const dailyPct = todayTasks.length > 0 ? Math.round((completedToday / todayTasks.length) * 100) : 0;

  const completedLectures = lectures.filter((l) => l.completed).length;
  const completedQuizzes = quizzes.filter((q) => q.status === 'completed').length;
  const avgProgress =
    courses.length > 0
      ? Math.round(courses.reduce((acc, c) => acc + (c.progress || 0), 0) / courses.length)
      : 0;

  const quickAccess: Array<{ page: PageId; label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = [
    { page: 'courses', label: t.nav.courses, icon: BookOpen, color: 'text-[#14f1c6]' },
    { page: 'lectures', label: t.nav.lectures, icon: FileText, color: 'text-emerald-400' },
    { page: 'quizzes', label: t.nav.quizzes, icon: ClipboardCheck, color: 'text-cyan-400' },
    { page: 'planner', label: t.nav.planner, icon: Calendar, color: 'text-teal-300' },
    { page: 'tools', label: isAr ? 'دفتر ملاحظاتي' : 'Smart Tools', icon: NotebookPen, color: 'text-emerald-300' },
    { page: 'achievements', label: isAr ? 'تقدمي' : 'Progress', icon: BarChart3, color: 'text-violet-400' },
  ];

  const featuredFaculties = [
    {
      id: 'music-education',
      title: isAr ? 'الموسيقى والتربية الموسيقية' : 'Music Education',
      sub: isAr ? 'لوحة بيانو وتحليل مقامات' : 'Piano & Maqam analysis',
      icon: Music2,
      border: 'border-sky-400/35 hover:border-sky-300/70',
      glow: 'from-sky-500/20 via-transparent to-transparent',
      iconColor: 'text-sky-400',
    },
    {
      id: 'law',
      title: isAr ? 'الحقوق' : 'Law',
      sub: isAr ? 'تحليل نصوص وقضايا افتراضية' : 'Texts & case analysis',
      icon: Scale,
      border: 'border-amber-400/35 hover:border-amber-300/70',
      glow: 'from-amber-500/20 via-transparent to-transparent',
      iconColor: 'text-amber-400',
    },
    {
      id: 'computer-science',
      title: isAr ? 'الحاسبات والبرمجة' : 'Computers & Coding',
      sub: isAr ? 'محرر أكواد وتمارين عملية' : 'Code lab & algorithms',
      icon: Code2,
      border: 'border-violet-400/35 hover:border-violet-300/70',
      glow: 'from-violet-500/22 via-transparent to-transparent',
      iconColor: 'text-violet-400',
    },
    {
      id: 'medicine',
      title: isAr ? 'الطب والعلوم' : 'Medicine & Science',
      sub: isAr ? 'شرح تفاعلي ورسومات علمية' : 'Interactive anatomy & science',
      icon: Stethoscope,
      border: 'border-cyan-400/35 hover:border-cyan-300/70',
      glow: 'from-cyan-500/20 via-transparent to-transparent',
      iconColor: 'text-cyan-400',
    },
  ];

  const todayFormatted = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const ringRadius = 34;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (avgProgress / 100) * ringCirc;

  return (
    <div className="space-y-5">
      {/* Main 12-col grid matching EDRAK Reference Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Main Column (9 cols) */}
        <div className="xl:col-span-9 space-y-5">
          {/* Welcome Banner */}
          <section className="edrak-banner relative rounded-2xl p-6 lg:p-8 overflow-hidden">
            {/* Subtle luminous curves */}
            <svg
              className="pointer-events-none absolute inset-0 w-full h-full opacity-40"
              viewBox="0 0 900 260"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M-20 220 C 200 100, 420 260, 920 60" stroke="#14f1c6" strokeWidth="1.5" fill="none" strokeOpacity="0.45" />
              <path d="M-20 180 C 260 60, 520 240, 920 120" stroke="#8b5cf6" strokeWidth="1.2" fill="none" strokeOpacity="0.4" />
            </svg>

            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
              {/* Books & Graduation Cap decorative vector */}
              <div className="hidden sm:flex items-center justify-center shrink-0">
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-[#14f1c6]/15 blur-2xl" />
                  <GraduationCap className="w-20 h-20 text-[#5eead4] drop-shadow-[0_0_18px_rgba(20,241,198,0.5)]" strokeWidth={1.35} />
                </div>
              </div>

              {/* Center Welcome Headline */}
              <div className="text-center flex-1 space-y-2">
                <h1 className="text-3xl lg:text-4xl font-extrabold text-white tracking-tight text-balance">
                  {heroTitle || t.welcomeTitle}
                </h1>
                <p className="text-sm lg:text-base text-slate-200/90">
                  {profile.facultyName
                    ? `${heroSubtitle || t.welcomeSub} · ${profile.facultyName}${profile.department ? ` — ${profile.department}` : ''}`
                    : heroSubtitle || t.welcomeSub}
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={() => onNavigate('athar')}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-black/45 hover:bg-emerald-500/25 border border-[#14f1c6]/60 text-white text-sm font-semibold transition cursor-pointer"
                  >
                    {heroCta || t.startJourney}
                    <Arrow className="w-4 h-4 text-[#14f1c6]" />
                  </button>
                  <button
                    onClick={() => onNavigate('onboarding')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-slate-200 transition cursor-pointer"
                  >
                    {isAr ? 'تخصيص مسارك' : 'Edit Track'}
                  </button>
                </div>
              </div>

              {/* ATHAR Emblem inside Hero */}
              <button
                onClick={() => onNavigate('voice')}
                className="flex flex-col items-center group cursor-pointer shrink-0"
                title={isAr ? 'افتح المحادثة الصوتية مع أثَر' : 'Open Live Voice with ATHAR'}
              >
                <ATHARLogo size={96} state="speaking" showLabel />
                <span className="text-[11px] text-slate-300 mt-1 group-hover:text-[#5eead4] transition">
                  {t.atharSub}
                </span>
              </button>
            </div>
          </section>

          {/* Quick Access Strip */}
          {showQuickAccess && (
          <section className="edrak-glass rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                <Zap className="w-4 h-4 text-amber-400" />
                {t.quickAccess}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {courses.length} {isAr ? 'مواد' : 'courses'} · {lectures.length} {isAr ? 'محاضرات' : 'lectures'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {quickAccess.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.page}
                    onClick={() => onNavigate(item.page)}
                    className="edrak-glass-hover group rounded-xl p-4 bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/8 flex flex-col items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <Icon className={`w-6 h-6 ${item.color} transition-transform group-hover:scale-110`} />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
          )}

          {/* Owner Custom Dashboard Cards */}
          {customDashboardCards.filter((c) => c.enabled).length > 0 && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {customDashboardCards
                .filter((c) => c.enabled)
                .map((c) => (
                  <div key={c.id} className="edrak-glass rounded-2xl p-5 border border-amber-400/25 space-y-2">
                    <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      {isAr ? c.titleAr : c.titleEn || c.titleAr}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{c.body}</p>
                    {c.url && /^https?:\/\//i.test(c.url) && (
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5eead4] hover:underline pt-1"
                      >
                        <span>{c.ctaLabel || (isAr ? 'فتح الرابط' : 'Open Link')}</span>
                        <Arrow className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
            </section>
          )}

          {/* Faculty-Specialized Tools */}
          {showFaculties && (
          <section className="edrak-glass rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                <GraduationCap className="w-4 h-4 text-[#14f1c6]" />
                {t.facultyTools}
              </h2>
              <button
                onClick={() => onNavigate('specializations')}
                className="text-xs font-semibold text-emerald-600 dark:text-[#5eead4] hover:underline flex items-center gap-1 cursor-pointer"
              >
                {isAr ? 'عرض جميع الكليات' : 'All faculties'}
                <Arrow className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {featuredFaculties.map((card) => {
                const Icon = card.icon;
                const isUserFac = faculty?.id === card.id;
                return (
                  <button
                    key={card.id}
                    onClick={() => onNavigate('specializations', { facultyId: card.id })}
                    className={`edrak-glass-hover relative rounded-xl p-4 text-start border bg-gradient-to-br ${card.glow} bg-slate-100/80 dark:bg-[#07131c]/90 ${card.border} ${
                      isUserFac ? 'ring-1 ring-[#14f1c6]/50' : ''
                    } flex flex-col justify-between min-h-[124px] cursor-pointer`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {card.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {card.sub}
                        </p>
                      </div>
                      <Icon className={`w-6 h-6 shrink-0 ${card.iconColor}`} />
                    </div>
                    <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-[#5eead4]">
                      <span>{t.enter}</span>
                      <Arrow className="w-3.5 h-3.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
          )}
        </div>

        {/* Side Column (3 cols): Daily Center + Talk with ATHAR */}
        <div className="xl:col-span-3 flex flex-col gap-5">
          {/* Daily Center */}
          {showTasks && (
          <section className="edrak-glass rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{t.dailyCenter}</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{todayFormatted}</p>
              </div>
              <Calendar className="w-5 h-5 text-[#14f1c6]" />
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-5 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  {isAr ? 'لا توجد مهام لليوم بعد.' : 'No tasks scheduled for today yet.'}
                </p>
                <button
                  onClick={() => onNavigate('planner')}
                  className="text-xs font-semibold text-emerald-600 dark:text-[#5eead4] hover:underline cursor-pointer"
                >
                  {isAr ? 'أضف مهمة الآن' : 'Add a task'}
                </button>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {todayTasks.map((tk) => (
                  <li key={tk.id}>
                    <button
                      onClick={() => onToggleTask(tk)}
                      className="w-full flex items-center justify-between gap-2 text-start p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition cursor-pointer"
                    >
                      <span className={`text-xs truncate ${tk.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'}`}>
                        {tk.title}
                      </span>
                      {tk.completed ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#14f1c6]" />
                      ) : (
                        <Circle className="w-4 h-4 shrink-0 text-slate-400" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-white/10">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">{t.todayDone}</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">{dailyPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[#14f1c6] transition-all duration-300"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>
          </section>
          )}

          {/* Talk with ATHAR Mini Hub */}
          <section className="edrak-glass rounded-2xl p-5 flex-1 flex flex-col items-center justify-between text-center gap-4 border-emerald-400/25">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">{t.talkWithAthar}</span>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-[#14f1c6]">
                {isAr ? 'مباشر' : 'Live'}
              </span>
            </div>

            <ATHARLogo size={88} state="speaking" />

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-[200px]">
              {t.askAnything}
            </p>

            <button
              onClick={() => onNavigate('voice')}
              className="edrak-btn-primary w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              {t.startTalking}
            </button>

            <div className="grid grid-cols-3 gap-2 w-full pt-2 border-t border-slate-200 dark:border-white/10">
              <button
                onClick={() => onNavigate('whiteboard')}
                className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <PenTool className="w-4 h-4 text-[#14f1c6]" />
                <span className="leading-tight">{t.whiteboardExplain}</span>
              </button>
              <button
                onClick={() => onNavigate('tools')}
                className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span className="leading-tight">{t.instantSummary}</span>
              </button>
              <button
                onClick={() => onNavigate('quizzes')}
                className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-[10px] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4 text-cyan-400" />
                <span className="leading-tight">{t.testUnderstanding}</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom 3-Column Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Educational Achievements */}
        <section className="edrak-glass rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="space-y-3 flex-1">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{t.achievements}</h2>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">{completedLectures}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{isAr ? 'دروس' : 'Lessons'}</div>
              </div>
              <div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">{completedQuizzes}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{isAr ? 'اختبارات' : 'Quizzes'}</div>
              </div>
              <div>
                <div className="text-lg font-extrabold text-amber-400 tabular-nums">{avgProgress}%</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{isAr ? 'التقدم' : 'Progress'}</div>
              </div>
            </div>
            <button
              onClick={() => onNavigate('achievements')}
              className="text-xs font-semibold text-emerald-600 dark:text-[#5eead4] hover:underline flex items-center gap-1 cursor-pointer"
            >
              {isAr ? 'عرض التقارير' : 'View reports'}
              <Arrow className="w-3.5 h-3.5" />
            </button>
          </div>
          <svg width="86" height="86" viewBox="0 0 86 86" className="shrink-0" aria-label={`${avgProgress}% progress`}>
            <circle cx="43" cy="43" r={ringRadius} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="7" />
            <circle
              cx="43"
              cy="43"
              r={ringRadius}
              fill="none"
              stroke="#14f1c6"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 43 43)"
            />
            <text x="43" y="47" textAnchor="middle" className="fill-slate-900 dark:fill-white text-sm font-bold tabular-nums">
              {avgProgress}%
            </text>
          </svg>
        </section>

        {/* Knowledge Library */}
        <section className="edrak-glass rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Library className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{t.knowledgeLibrary}</h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isAr
                ? 'مقالات، ملخصات، كتب، وملفات PDF مرتبطة بمقرراتك وأثَر.'
                : 'Books, PDFs, summaries and research linked to your courses and ATHAR.'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('library')}
            className="self-start inline-flex items-center gap-2 px-5 py-2 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 border border-[#14f1c6]/40 text-xs font-semibold text-emerald-700 dark:text-[#5eead4] transition cursor-pointer"
          >
            {t.browseLibrary}
            <Arrow className="w-3.5 h-3.5" />
          </button>
        </section>

        {/* EDRAK Community */}
        <section className="edrak-glass rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-violet-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{t.communityTitle}</h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isAr
                ? 'تواصل مع زملائك، أنشئ مجموعات مذاكرة، وشارك الملخصات والأسئلة.'
                : 'Connect with peers, join study groups, and share summaries and Q&A.'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('community')}
            className="self-start inline-flex items-center gap-2 px-5 py-2 rounded-full bg-violet-500/10 hover:bg-violet-500/20 border border-violet-400/40 text-xs font-semibold text-violet-700 dark:text-violet-300 transition cursor-pointer"
          >
            {t.joinNow}
            <Arrow className="w-3.5 h-3.5" />
          </button>
        </section>
      </div>
    </div>
  );
}
