import React, { useState } from 'react';
import {
  BookOpen,
  Plus,
  Trash2,
  Edit3,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Circle,
  MessageSquare,
  FileText,
  User,
} from 'lucide-react';
import type { Course, CourseChapter, Language, Lecture } from '../types/edrak';

interface CoursesPageProps {
  language: Language;
  courses: Course[];
  lectures: Lecture[];
  onCreate: (data: Omit<Course, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdate: (id: string, patch: Partial<Course>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAskAthar: (prompt: string) => void;
}

export function CoursesPage({
  language,
  courses,
  lectures,
  onCreate,
  onUpdate,
  onDelete,
  onAskAthar,
}: CoursesPageProps) {
  const isAr = language === 'ar';
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [instructor, setInstructor] = useState('');
  const [description, setDescription] = useState('');
  const [syllabus, setSyllabus] = useState('');
  const [newChapter, setNewChapter] = useState('');
  const [newRef, setNewRef] = useState('');

  const selected = courses.find((c) => c.id === selectedId) || null;

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setCode('');
    setInstructor('');
    setDescription('');
    setSyllabus('');
    setShowForm(true);
  };

  const openEdit = (c: Course) => {
    setEditingId(c.id);
    setTitle(c.title);
    setCode(c.code || '');
    setInstructor(c.instructor || '');
    setDescription(c.description || '');
    setSyllabus(c.syllabus || '');
    setShowForm(true);
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingId) {
      await onUpdate(editingId, {
        title: title.trim(),
        code: code.trim(),
        instructor: instructor.trim(),
        description: description.trim(),
        syllabus: syllabus.trim(),
      });
    } else {
      await onCreate({
        title: title.trim(),
        code: code.trim(),
        instructor: instructor.trim(),
        description: description.trim(),
        syllabus: syllabus.trim(),
        lecturesCount: 0,
        progress: 0,
        chapters: [],
        references: [],
      });
    }
    setShowForm(false);
  };

  const toggleChapter = async (c: Course, chId: string) => {
    const next = (c.chapters || []).map((ch) => (ch.id === chId ? { ...ch, completed: !ch.completed } : ch));
    const doneCount = next.filter((x) => x.completed).length;
    const progress = next.length > 0 ? Math.round((doneCount / next.length) * 100) : c.progress;
    await onUpdate(c.id, { chapters: next, progress });
  };

  const addChapter = async (c: Course) => {
    if (!newChapter.trim()) return;
    const ch: CourseChapter = { id: `ch_${Date.now()}`, title: newChapter.trim(), completed: false };
    const next = [...(c.chapters || []), ch];
    const doneCount = next.filter((x) => x.completed).length;
    await onUpdate(c.id, { chapters: next, progress: Math.round((doneCount / next.length) * 100) });
    setNewChapter('');
  };

  const addRef = async (c: Course) => {
    if (!newRef.trim()) return;
    await onUpdate(c.id, { references: [...(c.references || []), newRef.trim()] });
    setNewRef('');
  };

  if (selected) {
    const courseLectures = lectures.filter((l) => l.courseId === selected.id);
    return (
      <div className="space-y-5">
        <button
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-[#5eead4] hover:underline cursor-pointer"
        >
          {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          {isAr ? 'العودة إلى موادي' : 'Back to courses'}
        </button>

        <div className="edrak-glass rounded-2xl p-6 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs text-[#14f1c6] font-mono">{selected.code || (isAr ? 'مقرر دراسي' : 'Course')}</div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{selected.title}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{selected.description || (isAr ? 'لا يوجد وصف مضاف بعد.' : 'No description yet.')}</p>
            {selected.instructor && (
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                {selected.instructor}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onAskAthar(isAr ? `اشرح لي مقرر "${selected.title}" وابدأ بخريطة الوحدات الأساسية.` : `Explain the course "${selected.title}" and outline its key modules.`)}
              className="edrak-btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              {isAr ? 'اشرح مع أثَر' : 'Study with ATHAR'}
            </button>
            <button
              onClick={() => openEdit(selected)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-slate-200 dark:border-white/10 cursor-pointer"
            >
              {isAr ? 'تعديل' : 'Edit'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Chapters */}
          <div className="edrak-glass rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">{isAr ? 'الفصول والوحدات' : 'Chapters & Units'}</h2>
              <span className="text-xs font-bold text-[#14f1c6] tabular-nums">{selected.progress}%</span>
            </div>
            <div className="flex gap-2">
              <input
                value={newChapter}
                onChange={(e) => setNewChapter(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addChapter(selected)}
                placeholder={isAr ? 'أضف وحدة أو فصلًا جديدًا...' : 'Add a chapter...'}
                className="flex-1 bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs outline-none"
              />
              <button onClick={() => addChapter(selected)} className="edrak-btn-primary px-3 rounded-xl cursor-pointer">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2">
              {(selected.chapters || []).length === 0 ? (
                <li className="text-xs text-slate-400 py-3">{isAr ? 'لم تضف وحدات بعد.' : 'No chapters added yet.'}</li>
              ) : (
                (selected.chapters || []).map((ch) => (
                  <li key={ch.id}>
                    <button
                      onClick={() => toggleChapter(selected, ch.id)}
                      className="w-full flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-white/5 text-start cursor-pointer"
                    >
                      {ch.completed ? <CheckCircle2 className="w-4 h-4 text-[#14f1c6]" /> : <Circle className="w-4 h-4 text-slate-400" />}
                      <span className={`text-sm ${ch.completed ? 'line-through text-slate-400' : ''}`}>{ch.title}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          {/* References & Lectures */}
          <div className="space-y-5">
            <div className="edrak-glass rounded-2xl p-5 space-y-3">
              <h2 className="font-bold text-base">{isAr ? 'الكتب والمراجع' : 'References & Books'}</h2>
              <div className="flex gap-2">
                <input
                  value={newRef}
                  onChange={(e) => setNewRef(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addRef(selected)}
                  placeholder={isAr ? 'اسم كتاب أو مرجع...' : 'Book or reference title...'}
                  className="flex-1 bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs outline-none"
                />
                <button onClick={() => addRef(selected)} className="edrak-btn-primary px-3 rounded-xl cursor-pointer">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {(selected.references || []).map((r, idx) => (
                  <li key={idx} className="p-2 rounded-lg bg-white/[0.03]">{r}</li>
                ))}
              </ul>
            </div>

            <div className="edrak-glass rounded-2xl p-5 space-y-3">
              <h2 className="font-bold text-base flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" />
                {isAr ? `المحاضرات المرتبطة (${courseLectures.length})` : `Linked Lectures (${courseLectures.length})`}
              </h2>
              {courseLectures.length === 0 ? (
                <p className="text-xs text-slate-400">{isAr ? 'أضف محاضرات من قسم محاضراتي.' : 'Add lectures from My Lectures.'}</p>
              ) : (
                <ul className="space-y-2">
                  {courseLectures.map((l) => (
                    <li key={l.id} className="p-2.5 rounded-lg bg-white/[0.03] text-xs flex justify-between">
                      <span>{l.title}</span>
                      <span className="text-[#14f1c6]">{l.completed ? (isAr ? 'مكتملة' : 'Done') : (isAr ? 'قيد الدراسة' : 'Active')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {selected.syllabus && (
          <div className="edrak-glass rounded-2xl p-5 space-y-2">
            <h2 className="font-bold text-base">{isAr ? 'توصيف المقرر' : 'Course Syllabus'}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{selected.syllabus}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{isAr ? 'موادي الدراسية' : 'My Courses'}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr ? 'أضف مقرراتك ونظم الفصول والمراجع واربطها بأثَر.' : 'Manage your courses, syllabus, chapters and references.'}
          </p>
        </div>
        <button onClick={openNew} className="edrak-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer">
          <Plus className="w-4 h-4" />
          {isAr ? 'إضافة مادة' : 'Add Course'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={submitForm} className="edrak-glass rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isAr ? 'اسم المادة' : 'Course title'} className="bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={isAr ? 'رمز المقرر (اختياري)' : 'Course code (optional)'} className="bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
          <input value={instructor} onChange={(e) => setInstructor(e.target.value)} placeholder={isAr ? 'اسم الدكتور / المدرس' : 'Instructor name'} className="bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={isAr ? 'وصف مختصر' : 'Short description'} className="bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
          <textarea rows={2} value={syllabus} onChange={(e) => setSyllabus(e.target.value)} placeholder={isAr ? 'توصيف المقرر أو المحاور الرئيسية...' : 'Course syllabus...'} className="md:col-span-2 bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
          <div className="md:col-span-2 flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl text-xs bg-white/5 hover:bg-white/10 cursor-pointer">
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button type="submit" className="edrak-btn-primary px-5 py-2 rounded-xl text-xs font-bold cursor-pointer">
              {editingId ? (isAr ? 'حفظ التعديل' : 'Save Changes') : (isAr ? 'إضافة المادة' : 'Save Course')}
            </button>
          </div>
        </form>
      )}

      {courses.length === 0 ? (
        <div className="edrak-glass rounded-2xl p-10 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-[#14f1c6] mx-auto opacity-70" />
          <p className="text-sm text-slate-400">{isAr ? 'لم تقم بإضافة مواد بعد.' : 'You have not added any courses yet.'}</p>
          <button onClick={openNew} className="edrak-btn-primary px-5 py-2 rounded-xl text-xs font-bold cursor-pointer">
            {isAr ? 'أضف أول مادة' : 'Add your first course'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((c) => (
            <div key={c.id} className="edrak-glass edrak-glass-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <button onClick={() => setSelectedId(c.id)} className="text-start flex-1 cursor-pointer">
                    <div className="text-[11px] font-mono text-[#14f1c6]">{c.code || 'EDRAK'}</div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5 hover:text-[#14f1c6] transition">
                      {c.title}
                    </h3>
                  </button>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer" aria-label="Edit">
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => onDelete(c.id)} className="p-1.5 rounded-lg hover:bg-red-500/15 text-slate-400 hover:text-red-400 cursor-pointer" aria-label="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {c.instructor && <div className="text-xs text-slate-500 dark:text-slate-400">{c.instructor}</div>}
                {c.description && <p className="text-xs text-slate-500 dark:text-slate-300 line-clamp-2">{c.description}</p>}
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">{isAr ? 'نسبة الإنجاز' : 'Progress'}</span>
                  <span className="font-bold text-[#14f1c6] tabular-nums">{c.progress}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[#14f1c6]" style={{ width: `${c.progress}%` }} />
                </div>
                <button
                  onClick={() => setSelectedId(c.id)}
                  className="w-full py-2 mt-1 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-[#5eead4] cursor-pointer"
                >
                  {isAr ? 'فتح صفحة المادة' : 'Open Course'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
