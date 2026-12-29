import React, { useState } from 'react';
import { Award, Sparkles, Loader2, CheckCircle2, AlertTriangle, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { api } from '../lib/api';
import type { AtharMemory, Course, Language, Lecture, QuizRecord, StudyTask } from '../types/edrak';

interface AchievementsPageProps {
  language: Language;
  courses: Course[];
  lectures: Lecture[];
  quizzes: QuizRecord[];
  tasks: StudyTask[];
  memory: AtharMemory | null;
  facultyName?: string;
}

export function AchievementsPage({
  language,
  courses,
  lectures,
  quizzes,
  tasks,
  memory,
  facultyName,
}: AchievementsPageProps) {
  const isAr = language === 'ar';
  const [report, setReport] = useState<{
    headline: string;
    learnedSummary: string;
    mastered: string[];
    needsReview: string[];
    improvedSkills: string[];
    nextStep: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const completedLessons = lectures.filter((l) => l.completed).length;
  const completedQuizzes = quizzes.filter((q) => q.status === 'completed');
  const avgQuizScore = completedQuizzes.length
    ? Math.round(
        completedQuizzes.reduce((acc, q) => acc + ((q.totalPoints ? (q.score || 0) / q.totalPoints : 0) * 100), 0) /
          completedQuizzes.length
      )
    : 0;
  const doneTasks = tasks.filter((t) => t.completed).length;
  const studyHours = memory?.studyHoursTotal || Number((completedLessons * 0.75 + doneTasks * 0.5).toFixed(1));

  const chartData = courses.slice(0, 8).map((c) => ({
    name: c.title.slice(0, 14),
    progress: c.progress || 0,
  }));

  const generateReport = async () => {
    setLoading(true);
    try {
      const res = await api.report({
        stats: { completedLessons, quizzesCount: completedQuizzes.length, avgQuizScore, doneTasks, studyHours },
        courses: courses.map((c) => ({ title: c.title, progress: c.progress })),
        weakTopics: memory?.weakTopics || [],
        language,
        facultyName,
      });
      setReport(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{isAr ? 'إنجازاتي والتقارير الذكية' : 'Achievements & Reports'}</h1>
          <p className="text-xs text-slate-400 mt-1">{isAr ? 'تابع ساعات التعلم، نتائج الاختبارات، وتقرير أثَر الدوري.' : 'Track study hours, quiz results, and ATHAR periodic report.'}</p>
        </div>
        <button onClick={generateReport} disabled={loading} className="edrak-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {isAr ? 'إنشاء تقرير أثَر الذكي' : 'Generate ATHAR Report'}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: isAr ? 'الدروس المكتملة' : 'Completed Lessons', val: completedLessons, color: 'text-[#14f1c6]' },
          { label: isAr ? 'الاختبارات المنجزة' : 'Quizzes Taken', val: completedQuizzes.length, color: 'text-cyan-400' },
          { label: isAr ? 'متوسط الاختبارات' : 'Avg Quiz Score', val: `${avgQuizScore}%`, color: 'text-amber-400' },
          { label: isAr ? 'ساعات التعلم' : 'Study Hours', val: `${studyHours}h`, color: 'text-violet-400' },
        ].map((k) => (
          <div key={k.label} className="edrak-glass rounded-2xl p-5 space-y-1">
            <div className="text-xs text-slate-400">{k.label}</div>
            <div className={`text-3xl font-extrabold tabular-nums ${k.color}`}>{k.val}</div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="edrak-glass rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-sm flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#14f1c6]" />
          {isAr ? 'مستوى التقدم حسب المادة' : 'Progress by Course'}
        </h2>
        {chartData.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">{isAr ? 'أضف موادًا لعرض رسم التقدم البياني.' : 'Add courses to see progress chart.'}</p>
        ) : (
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#07131c', border: '1px solid rgba(20,241,198,0.3)', borderRadius: 12 }} />
                <Bar dataKey="progress" fill="#14f1c6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* AI Periodic Report */}
      {report && (
        <div className="edrak-glass rounded-2xl p-6 space-y-4 border-emerald-400/35">
          <div className="flex items-center gap-2 text-amber-300 font-bold">
            <Award className="w-5 h-5" />
            <span>{report.headline || (isAr ? 'تقرير أثَر التعليمي' : 'ATHAR Report')}</span>
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">{report.learnedSummary}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/20 space-y-2">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />{isAr ? 'ما أتقنته' : 'Mastered'}</div>
              <ul className="text-xs text-slate-200 space-y-1">{report.mastered.map((m, i) => <li key={i}>• {m}</li>)}</ul>
            </div>
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/20 space-y-2">
              <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" />{isAr ? 'يحتاج مراجعة' : 'Needs Review'}</div>
              <ul className="text-xs text-slate-200 space-y-1">{report.needsReview.map((m, i) => <li key={i}>• {m}</li>)}</ul>
            </div>
            <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-400/20 space-y-2">
              <div className="text-xs font-bold text-cyan-300">{isAr ? 'الخطوة القادمة' : 'Next Step'}</div>
              <p className="text-xs text-slate-200 leading-relaxed">{report.nextStep}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
