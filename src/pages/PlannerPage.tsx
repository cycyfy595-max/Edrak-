import React, { useState } from 'react';
import { Calendar, Plus, CheckCircle2, Circle, Trash2, Sparkles, Loader2, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';
import type { Course, Language, StudyTask } from '../types/edrak';

interface PlannerPageProps {
  language: Language;
  courses: Course[];
  tasks: StudyTask[];
  weakTopics?: string[];
  onCreate: (data: Omit<StudyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdate: (id: string, patch: Partial<StudyTask>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function PlannerPage({
  language,
  courses,
  tasks,
  weakTopics = [],
  onCreate,
  onUpdate,
  onDelete,
}: PlannerPageProps) {
  const isAr = language === 'ar';
  const [view, setView] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [courseFilter, setCourseFilter] = useState('all');
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [kind, setKind] = useState<StudyTask['kind']>('study');
  const [priority, setPriority] = useState<StudyTask['priority']>('medium');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeLabel, setTimeLabel] = useState('16:00');
  const [hoursPerDay, setHoursPerDay] = useState(3);
  const [examDates, setExamDates] = useState('');
  const [aiAdvice, setAiAdvice] = useState('');
  const [planning, setPlanning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError('');
    try {
      const course = courses.find((c) => c.id === courseId);
      await onCreate({
        title: title.trim(),
        courseId: course?.id || '',
        courseTitle: course?.title || '',
        kind,
        priority,
        dueDate,
        timeLabel,
        durationMin: 60,
        completed: false,
      });
      setTitle('');
      setNotice(isAr ? 'تمت إضافة المهمة.' : 'Task added.');
      window.setTimeout(() => setNotice(''), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const suggestPlan = async () => {
    setPlanning(true);
    setError('');
    setNotice('');
    try {
      const res = await api.studyPlan({
        courses: courses.map((c) => ({ title: c.title, progress: c.progress })),
        examDates,
        hoursPerDay,
        weakTopics,
        language,
      });
      setAiAdvice(res.advice || '');
      const base = new Date();
      let added = 0;
      for (const tk of res.tasks || []) {
        const d = new Date(base);
        d.setDate(d.getDate() + (tk.dayOffset || 0));
        await onCreate({
          title: tk.title,
          courseTitle: tk.courseTitle || '',
          kind: tk.kind || 'study',
          priority: tk.priority || 'medium',
          dueDate: d.toISOString().slice(0, 10),
          timeLabel: tk.timeLabel || '18:00',
          durationMin: tk.durationMin || 45,
          completed: false,
        });
        added++;
      }
      setNotice(isAr ? `تم إنشاء خطة ذكية وإضافة ${added} مهمة إلى جدولك!` : `Added ${added} AI-planned tasks to your schedule!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPlanning(false);
    }
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().slice(0, 10);

  const filtered = tasks.filter((t) => {
    if (courseFilter !== 'all' && t.courseTitle !== courseFilter) return false;
    if (view === 'daily') return t.dueDate === todayStr;
    if (view === 'weekly') {
      const d = new Date(`${t.dueDate}T00:00:00`);
      const diffDays = (d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
      return diffDays >= -1 && diffDays <= 7;
    }
    const d = new Date(`${t.dueDate}T00:00:00`);
    const diffDays = (d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays >= -7 && diffDays <= 31;
  });

  const doneCount = filtered.filter((t) => t.completed).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{isAr ? 'خطة مذاكرتي' : 'Study Planner'}</h1>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {doneCount} / {filtered.length} {isAr ? 'مهام مكتملة' : 'tasks completed'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {courses.length > 0 && (
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-xl px-3 py-1.5 text-xs outline-none"
            >
              <option value="all">{isAr ? 'كل المواد' : 'All Courses'}</option>
              {courses.map((c) => <option key={c.id} value={c.title}>{c.title}</option>)}
            </select>
          )}
          <div className="flex gap-1 p-1 rounded-xl bg-black/30 border border-white/10">
            {(['daily', 'weekly', 'monthly'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  view === v ? 'bg-emerald-500/20 text-[#5eead4]' : 'text-slate-400'
                }`}
              >
                {v === 'daily' ? (isAr ? 'يومي' : 'Daily') : v === 'weekly' ? (isAr ? 'أسبوعي' : 'Weekly') : (isAr ? 'شهري' : 'Monthly')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-[#5eead4]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Add Task + AI Planner Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form onSubmit={handleAdd} className="lg:col-span-7 edrak-glass rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isAr ? 'اسم المهمة أو المراجعة...' : 'Task title...'} className="sm:col-span-2 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none">
            <option value="">{isAr ? 'بدون مادة' : 'No course'}</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <select value={kind} onChange={(e) => setKind(e.target.value as StudyTask['kind'])} className="bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none">
            <option value="study">{isAr ? 'مذاكرة' : 'Study'}</option>
            <option value="lecture">{isAr ? 'محاضرة' : 'Lecture'}</option>
            <option value="review">{isAr ? 'مراجعة' : 'Review'}</option>
            <option value="exam">{isAr ? 'امتحان' : 'Exam'}</option>
            <option value="assignment">{isAr ? 'واجب' : 'Assignment'}</option>
          </select>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
          <div className="flex gap-2">
            <input type="time" value={timeLabel} onChange={(e) => setTimeLabel(e.target.value)} className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
            <select value={priority} onChange={(e) => setPriority(e.target.value as StudyTask['priority'])} className="bg-black/60 border border-white/10 rounded-xl px-2 py-2 text-xs outline-none">
              <option value="low">{isAr ? 'منخفضة' : 'Low'}</option>
              <option value="medium">{isAr ? 'متوسطة' : 'Med'}</option>
              <option value="high">{isAr ? 'عالية' : 'High'}</option>
            </select>
          </div>
          <button type="submit" className="sm:col-span-2 edrak-btn-primary py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" />
            {isAr ? 'إضافة المهمة إلى الجدول' : 'Add to Schedule'}
          </button>
        </form>

        <div className="lg:col-span-5 edrak-glass rounded-2xl p-5 space-y-3 border-violet-400/25">
          <div className="flex items-center gap-2 font-bold text-sm text-violet-300">
            <Sparkles className="w-4 h-4" />
            {isAr ? 'اقتراح خطة بالذكاء الاصطناعي' : 'AI Study Plan Suggestion'}
          </div>
          <input value={examDates} onChange={(e) => setExamDates(e.target.value)} placeholder={isAr ? 'مواعيد امتحاناتك (مثال: 15 يناير)' : 'Exam dates (e.g. Jan 15)'} className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>{isAr ? 'الساعات المتاحة يوميًا:' : 'Hours/day:'} {hoursPerDay}h</span>
            <input type="range" min={1} max={10} value={hoursPerDay} onChange={(e) => setHoursPerDay(Number(e.target.value))} className="w-32 accent-[#14f1c6]" />
          </div>
          <button type="button" onClick={suggestPlan} disabled={planning} className="w-full py-2.5 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-xs font-bold text-violet-200 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
            {planning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {planning ? (isAr ? 'جارٍ التخطيط...' : 'Planning...') : (isAr ? 'اقترح خطة مذاكرة الآن' : 'Generate Study Plan')}
          </button>
          {aiAdvice && <p className="text-xs text-slate-300 leading-relaxed">{aiAdvice}</p>}
        </div>
      </div>

      {/* Tasks List */}
      <div className="edrak-glass rounded-2xl p-5 space-y-3">
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400 flex flex-col items-center gap-2">
            <Calendar className="w-8 h-8 opacity-50" />
            {isAr ? 'لا توجد مهام في هذا العرض.' : 'No tasks in this view.'}
          </div>
        ) : (
          <ul className="divide-y divide-white/5">
            {filtered.map((t) => (
              <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                <button type="button" onClick={() => onUpdate(t.id, { completed: !t.completed })} className="flex items-center gap-3 text-start flex-1 cursor-pointer">
                  {t.completed ? <CheckCircle2 className="w-5 h-5 text-[#14f1c6] shrink-0" /> : <Circle className="w-5 h-5 text-slate-500 shrink-0" />}
                  <div>
                    <div className={`text-sm font-semibold ${t.completed ? 'line-through text-slate-500' : ''}`}>{t.title}</div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {t.dueDate} · {t.timeLabel || '--:--'} {t.courseTitle ? `· ${t.courseTitle}` : ''} · {t.priority}
                    </div>
                  </div>
                </button>
                <button type="button" onClick={() => onDelete(t.id)} className="text-slate-500 hover:text-red-400 p-1.5 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
