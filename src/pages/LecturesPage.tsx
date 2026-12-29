import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Sparkles,
  MessageSquare,
  Bookmark,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Mic,
  Save,
  Upload,
  AlertCircle,
  ListChecks,
  HelpCircle,
} from 'lucide-react';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { api, fileToBase64 } from '../lib/api';
import type { Course, Language, Lecture } from '../types/edrak';

interface LecturesPageProps {
  language: Language;
  courses: Course[];
  lectures: Lecture[];
  onCreate: (data: Omit<Lecture, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdate: (id: string, patch: Partial<Lecture>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSendToAthar: (prompt: string, fileText?: string, fileName?: string) => void;
}

export function LecturesPage({
  language,
  courses,
  lectures,
  onCreate,
  onUpdate,
  onDelete,
  onSendToAthar,
}: LecturesPageProps) {
  const isAr = language === 'ar';
  const [filterCourse, setFilterCourse] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState(courses[0]?.id || 'general');
  const [mediaType, setMediaType] = useState<'video' | 'audio' | 'pdf' | 'text'>('text');
  const [notes, setNotes] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSavedMsg, setNotesSavedMsg] = useState('');
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [bookmarkSec, setBookmarkSec] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saveTimerRef = useRef<number | null>(null);

  const selected = lectures.find((l) => l.id === selectedId) || null;
  const filtered = filterCourse === 'all' ? lectures : lectures.filter((l) => l.courseId === filterCourse);

  useEffect(() => {
    setDraftNotes(selected?.notes || '');
    setNotesSavedMsg('');
    setError('');
  }, [selected?.id]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const persistNotes = async (lecId: string, text: string) => {
    setSavingNotes(true);
    setError('');
    try {
      await onUpdate(lecId, { notes: text });
      setNotesSavedMsg(isAr ? 'تم حفظ الملاحظات' : 'Notes saved');
      window.setTimeout(() => setNotesSavedMsg(''), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDraftNotesChange = (lecId: string, value: string) => {
    setDraftNotes(value);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistNotes(lecId, value);
    }, 900);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError('');
    try {
      const course = courses.find((c) => c.id === courseId);
      await onCreate({
        courseId: course?.id || 'general',
        courseTitle: course?.title || (isAr ? 'عام' : 'General'),
        title: title.trim(),
        mediaType,
        completed: false,
        notes: notes.trim(),
        durationMin: 45,
        lastPositionSec: 0,
        bookmarks: [],
      });
      setTitle('');
      setNotes('');
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTranscribeFile = async (lec: Lecture, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const b64 = await fileToBase64(file);
      const res = await api.transcribe({ base64Audio: b64, mimeType: file.type || 'audio/mp3', language });
      await onUpdate(lec.id, { transcript: res.transcript });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleUploadDoc = async (lec: Lecture, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const isText = file.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(file.name);
      const textContent = isText ? await file.text() : '';
      const base64Data = !isText ? await fileToBase64(file) : '';
      const res = await api.analyzeFile({
        fileName: file.name,
        mimeType: file.type || 'text/plain',
        base64Data,
        textContent,
        task: 'summary',
        language,
      });
      const extracted = res.extractedText || textContent || res.summary;
      await onUpdate(lec.id, {
        transcript: extracted,
        summary: `${res.summary}\n\n${res.keyPoints?.length ? res.keyPoints.map((p) => `- ${p}`).join('\n') : ''}`,
        mediaType: file.type === 'application/pdf' ? 'pdf' : 'text',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const runAiAction = async (lec: Lecture, tool: 'summarize' | 'questions' | 'mindmap') => {
    const source = (draftNotes || lec.transcript || lec.notes || lec.title).trim();
    if (!source) {
      setError(isAr ? 'أضف ملاحظات أو ارفع ملفًا أولًا.' : 'Add notes or upload a file first.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.tools({ tool, input: source, language });
      await onUpdate(lec.id, { summary: res.result });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const addBookmark = async (lec: Lecture) => {
    if (!bookmarkLabel.trim()) return;
    try {
      const next = [...(lec.bookmarks || []), { id: `bm_${Date.now()}`, timeSec: bookmarkSec, label: bookmarkLabel.trim() }];
      await onUpdate(lec.id, { bookmarks: next });
      setBookmarkLabel('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  if (selected) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-[#5eead4] hover:underline cursor-pointer"
        >
          {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          {isAr ? 'العودة للمحاضرات' : 'Back to lectures'}
        </button>

        <div className="edrak-glass rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#14f1c6]">{selected.courseTitle} · {selected.mediaType}</div>
            <h1 className="text-2xl font-bold mt-1">{selected.title}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onUpdate(selected.id, { completed: !selected.completed })}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-emerald-400/40 bg-emerald-500/10 text-[#5eead4] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {selected.completed ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
              {selected.completed ? (isAr ? 'مكتملة' : 'Completed') : (isAr ? 'تحديد كمكتملة' : 'Mark Complete')}
            </button>
            <button
              type="button"
              onClick={() => runAiAction(selected, 'summarize')}
              disabled={busy}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-violet-500/15 border border-violet-400/40 text-violet-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isAr ? 'ملخص ذكي' : 'AI Summary'}
            </button>
            <button
              type="button"
              onClick={() => runAiAction(selected, 'questions')}
              disabled={busy}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/15 border border-amber-400/40 text-amber-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <HelpCircle className="w-4 h-4" />
              {isAr ? 'أسئلة مراجعة' : 'Quiz Questions'}
            </button>
            <button
              type="button"
              onClick={() => runAiAction(selected, 'mindmap')}
              disabled={busy}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-500/15 border border-sky-400/40 text-sky-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ListChecks className="w-4 h-4" />
              {isAr ? 'خريطة ذهنية' : 'Mind Map'}
            </button>
            <label className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-teal-500/15 border border-teal-400/40 text-teal-300 inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" />
              {isAr ? 'رفع PDF / نص' : 'Upload Doc'}
              <input type="file" accept=".pdf,.txt,.md,.csv,image/*" onChange={(e) => handleUploadDoc(selected, e)} className="hidden" />
            </label>
            <label className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 inline-flex items-center gap-1.5 cursor-pointer">
              <Mic className="w-4 h-4" />
              {isAr ? 'تفريغ صوت' : 'Transcribe'}
              <input type="file" accept="audio/*" onChange={(e) => handleTranscribeFile(selected, e)} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() =>
                onSendToAthar(
                  isAr ? `اشرح لي محاضرة "${selected.title}" مع أمثلة وأسئلة فهم.` : `Explain lecture "${selected.title}" with examples.`,
                  selected.transcript || draftNotes || selected.summary || selected.title,
                  selected.title
                )
              }
              className="edrak-btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              {isAr ? 'افتح مع أثَر' : 'Open in ATHAR'}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-xl p-3">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">{isAr ? 'ملاحظات المحاضرة' : 'Lecture Notes'}</h2>
              <div className="flex items-center gap-2">
                {notesSavedMsg && <span className="text-[11px] text-emerald-400">{notesSavedMsg}</span>}
                <button
                  type="button"
                  disabled={savingNotes}
                  onClick={() => persistNotes(selected.id, draftNotes)}
                  className="px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-bold text-[#5eead4] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {savingNotes ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                  {isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </div>
            <textarea
              rows={9}
              value={draftNotes}
              onChange={(e) => handleDraftNotesChange(selected.id, e.target.value)}
              placeholder={isAr ? 'سجّل ملاحظاتك هنا (يُحفظ تلقائيًا بعد التوقف عن الكتابة)...' : 'Write your notes (auto-saves smoothly)...'}
              className="w-full bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-sm outline-none"
            />
          </div>

          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <Bookmark className="w-4 h-4 text-amber-400" />
              {isAr ? 'علامات زمنية' : 'Timestamp Bookmarks'}
            </h2>
            <div className="flex gap-2">
              <input type="number" min={0} value={bookmarkSec} onChange={(e) => setBookmarkSec(Number(e.target.value))} placeholder="ثانية" className="w-20 bg-black/40 border border-white/10 rounded-xl px-2 py-2 text-xs outline-none tabular-nums" />
              <input value={bookmarkLabel} onChange={(e) => setBookmarkLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addBookmark(selected)} placeholder={isAr ? 'وصف النقطة الزمنية...' : 'Bookmark note...'} className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
              <button type="button" onClick={() => addBookmark(selected)} className="edrak-btn-primary px-3 rounded-xl cursor-pointer"><Plus className="w-4 h-4" /></button>
            </div>
            <ul className="space-y-2">
              {(selected.bookmarks || []).map((bm) => (
                <li key={bm.id} className="p-2.5 rounded-lg bg-white/[0.03] flex justify-between text-xs">
                  <span>{bm.label}</span>
                  <span className="font-mono text-[#14f1c6] tabular-nums">
                    {Math.floor(bm.timeSec / 60)}:{String(bm.timeSec % 60).padStart(2, '0')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {(selected.summary || selected.transcript) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {selected.summary && (
              <div className="edrak-glass rounded-2xl p-5 space-y-2">
                <h2 className="font-bold text-sm text-[#5eead4]">{isAr ? 'المخرج الذكي (ملخص / أسئلة / خريطة)' : 'AI Output'}</h2>
                <MarkdownRenderer text={selected.summary} />
              </div>
            )}
            {selected.transcript && (
              <div className="edrak-glass rounded-2xl p-5 space-y-2">
                <h2 className="font-bold text-sm text-cyan-300">{isAr ? 'محتوى المحاضرة / التفريغ النصي' : 'Content / Transcript'}</h2>
                <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto">{selected.transcript}</p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{isAr ? 'محاضراتي' : 'My Lectures'}</h1>
          <p className="text-xs text-slate-400 mt-1">{isAr ? 'ارفع محاضراتك، فرّغ الصوت لنص، وأنشئ ملخصات وأسئلة وخرائط ذهنية.' : 'Organize lectures, transcribe audio, and summarize with AI.'}</p>
        </div>
        <button type="button" onClick={() => setShowAdd(!showAdd)} className="edrak-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer">
          <Plus className="w-4 h-4" />
          {isAr ? 'محاضرة جديدة' : 'New Lecture'}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-xl p-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleAdd} className="edrak-glass rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isAr ? 'عنوان المحاضرة' : 'Lecture title'} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="bg-black/60 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none">
            <option value="general">{isAr ? 'عام' : 'General'}</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <select value={mediaType} onChange={(e) => setMediaType(e.target.value as 'video' | 'audio' | 'pdf' | 'text')} className="bg-black/60 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none">
            <option value="text">{isAr ? 'نص / ملاحظات' : 'Text / Notes'}</option>
            <option value="pdf">PDF</option>
            <option value="audio">{isAr ? 'تسجيل صوتي' : 'Audio'}</option>
            <option value="video">{isAr ? 'فيديو' : 'Video'}</option>
          </select>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={isAr ? 'محتوى مبدئي أو ملاحظات المحاضرة...' : 'Initial notes...'} className="md:col-span-3 bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
          <div className="md:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl text-xs bg-white/5 cursor-pointer">{isAr ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="edrak-btn-primary px-5 py-2 rounded-xl text-xs font-bold cursor-pointer">{isAr ? 'حفظ' : 'Save'}</button>
          </div>
        </form>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button type="button" onClick={() => setFilterCourse('all')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${filterCourse === 'all' ? 'bg-[#14f1c6]/20 text-[#14f1c6]' : 'bg-white/5 text-slate-400'}`}>
          {isAr ? 'الكل' : 'All'}
        </button>
        {courses.map((c) => (
          <button key={c.id} type="button" onClick={() => setFilterCourse(c.id)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${filterCourse === c.id ? 'bg-[#14f1c6]/20 text-[#14f1c6]' : 'bg-white/5 text-slate-400'}`}>
            {c.title}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="edrak-glass rounded-2xl p-10 text-center space-y-2">
          <FileText className="w-10 h-10 text-emerald-400 mx-auto opacity-60" />
          <p className="text-sm text-slate-400">{isAr ? 'لا توجد محاضرات مسجلة بعد.' : 'No lectures yet.'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((lec) => (
            <div key={lec.id} className="edrak-glass edrak-glass-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex justify-between items-start gap-2">
                  <span className="text-[11px] text-[#14f1c6]">{lec.courseTitle} · {lec.mediaType}</span>
                  <button type="button" onClick={() => onDelete(lec.id)} className="text-slate-500 hover:text-red-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                <h3 className="text-base font-bold mt-1">{lec.title}</h3>
                {lec.notes && <p className="text-xs text-slate-400 mt-1 line-clamp-2">{lec.notes}</p>}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <span className={`text-[11px] font-semibold ${lec.completed ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {lec.completed ? (isAr ? 'مكتملة' : 'Done') : (isAr ? 'قيد الدراسة' : 'In Progress')}
                </span>
                <button type="button" onClick={() => setSelectedId(lec.id)} className="text-xs font-semibold text-[#5eead4] hover:underline cursor-pointer">
                  {isAr ? 'عرض المحاضرة' : 'Open'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
