import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardCheck,
  Sparkles,
  Loader2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Clock,
  Upload,
  FileText,
  BookOpen,
  BookmarkPlus,
  Copy,
  Check,
  Printer,
  MessageSquare,
  Flame,
  Layers,
  ListChecks,
  GraduationCap,
} from 'lucide-react';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { api, fileToBase64 } from '../lib/api';
import type {
  Course,
  Language,
  LibraryCategory,
  LibraryItem,
  QuizAnswer,
  QuizQuestion,
  QuizQuestionType,
  QuizRecord,
} from '../types/edrak';

type HubMode = 'quiz' | 'exam' | 'summary' | 'exam-night' | 'qa-bank' | 'flashcards';

interface QuizzesPageProps {
  language: Language;
  courses: Course[];
  quizzes: QuizRecord[];
  savedBooks?: LibraryItem[];
  facultyName?: string;
  onCreate: (data: Omit<QuizRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  onUpdate: (id: string, patch: Partial<QuizRecord>) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onSaveToLibrary?: (item: {
    title: string;
    content: string;
    category: string;
    kind?: LibraryCategory;
    fileName?: string;
    mimeType?: string;
    fileSizeLabel?: string;
  }) => Promise<void>;
  onSendToAthar?: (prompt: string, fileText?: string, fileName?: string) => void;
}

const HUB_MODES: Array<{
  id: HubMode;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'summary', ar: 'تلخيص شامل', en: 'Full Summary', descAr: 'شرح مرتب + الحتت المهمة', descEn: 'Structured summary & highlights', icon: FileText },
  { id: 'exam-night', ar: 'ليلة الامتحان', en: 'Exam Night', descAr: 'قوانين، مقارنات، توقعات', descEn: 'Cheat sheet & predictions', icon: Flame },
  { id: 'quiz', ar: 'اختبار قصير', en: 'Quick Quiz', descAr: 'أسئلة تدريبية بتصحيح فوري', descEn: 'Practice quiz with grading', icon: ClipboardCheck },
  { id: 'exam', ar: 'امتحان شامل', en: 'Full Exam', descAr: 'امتحان رسمي بمؤقت وتقييم', descEn: 'Timed formal exam', icon: GraduationCap },
  { id: 'qa-bank', ar: 'بنك أسئلة وإجابات', en: 'Q&A Bank', descAr: 'أسئلة متنوعة بإجاباتها النموذجية', descEn: 'Questions with model answers', icon: ListChecks },
  { id: 'flashcards', ar: 'بطاقات مراجعة', en: 'Flashcards', descAr: 'بطاقات حفظ تفاعلية سريعة', descEn: 'Flip cards for recall', icon: Layers },
];

const Q_TYPES: Array<{ id: QuizQuestionType; ar: string; en: string }> = [
  { id: 'mcq', ar: 'اختيار من متعدد', en: 'MCQ' },
  { id: 'tf', ar: 'صح وخطأ', en: 'True/False' },
  { id: 'fill', ar: 'أكمل', en: 'Fill blank' },
  { id: 'short', ar: 'سؤال قصير', en: 'Short answer' },
  { id: 'essay', ar: 'مقالي', en: 'Essay' },
  { id: 'math', ar: 'مسألة حسابية', en: 'Math' },
  { id: 'practical', ar: 'سؤال عملي', en: 'Practical' },
  { id: 'oral', ar: 'شفهي', en: 'Oral' },
];

export function QuizzesPage({
  language,
  courses,
  quizzes,
  savedBooks = [],
  facultyName,
  onCreate,
  onUpdate,
  onDelete,
  onSaveToLibrary,
  onSendToAthar,
}: QuizzesPageProps) {
  const isAr = language === 'ar';
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [hubMode, setHubMode] = useState<HubMode>('summary');
  const [activeQuiz, setActiveQuiz] = useState<QuizRecord | null>(null);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});

  const [topic, setTopic] = useState('');
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [count, setCount] = useState(6);
  const [durationMin, setDurationMin] = useState(20);
  const [selectedTypes, setSelectedTypes] = useState<QuizQuestionType[]>(['mcq', 'tf', 'short']);

  // Uploaded file / image / saved book
  const [sourceText, setSourceText] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileMime, setFileMime] = useState('');
  const [fileBase64, setFileBase64] = useState('');
  const [showSavedBooks, setShowSavedBooks] = useState(false);

  // Summary / Exam-night / Q&A / Flashcards result
  const [hubResult, setHubResult] = useState<{
    mode: HubMode;
    title: string;
    markdown: string;
    highlights: string[];
    flashcards: Array<{ front: string; back: string }>;
  } | null>(null);
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [savedToast, setSavedToast] = useState('');

  const [generating, setGenerating] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeQuiz || activeQuiz.mode !== 'formal' || activeQuiz.status === 'completed') {
      setRemainingSec(null);
      return;
    }
    setRemainingSec(Math.max(60, (activeQuiz.durationMin || 20) * 60));
    const iv = window.setInterval(() => {
      setRemainingSec((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => window.clearInterval(iv);
  }, [activeQuiz?.id, activeQuiz?.mode, activeQuiz?.status, activeQuiz?.durationMin]);

  const toggleType = (id: QuizQuestionType) => {
    setSelectedTypes((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError(isAr ? 'الحد الأقصى لحجم الملف 15 ميجابايت.' : 'Max file size is 15MB.');
      return;
    }
    setError('');
    try {
      const isText = file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name);
      setFileName(file.name);
      setFileMime(file.type || 'text/plain');
      if (!topic.trim()) setTopic(file.name.replace(/\.[^.]+$/, ''));
      if (isText) {
        const txt = await file.text();
        setSourceText(txt.slice(0, 18000));
        setFileBase64('');
      } else {
        const b64 = await fileToBase64(file);
        setFileBase64(b64);
      }
      setSavedToast(isAr ? `تم إرفاق "${file.name}" بنجاح — اختر النوع واضغط إنشاء!` : `Attached "${file.name}"!`);
      window.setTimeout(() => setSavedToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      e.target.value = '';
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() && !sourceText.trim() && !fileBase64) {
      setError(isAr ? 'اكتب عنوان الموضوع أو ارفع ملفًا / صورة أولًا.' : 'Enter a topic or upload a file/image first.');
      return;
    }
    setGenerating(true);
    setError('');
    setHubResult(null);
    setFlippedCards({});

    try {
      const course = courses.find((c) => c.id === courseId);
      const effectiveTopic = topic.trim() || fileName.replace(/\.[^.]+$/, '') || (isAr ? 'مراجعة الدرس' : 'Lesson Review');

      if (hubMode === 'quiz' || hubMode === 'exam') {
        let contextForQuiz = sourceText;
        if (!contextForQuiz && fileBase64) {
          const parsed = await api.analyzeFile({
            fileName: fileName || 'document',
            mimeType: fileMime || 'application/pdf',
            base64Data: fileBase64,
            task: 'summary',
            language,
            facultyName,
          });
          contextForQuiz = `${parsed.summary}\n${(parsed.keyPoints || []).join('\n')}\n${parsed.extractedText || ''}`;
          setSourceText(contextForQuiz.slice(0, 18000));
        }
        const effectiveCount = hubMode === 'exam' ? Math.max(count, 10) : count;
        const res = await api.quizGenerate({
          topic: effectiveTopic,
          courseTitle: course?.title || effectiveTopic,
          sourceText: contextForQuiz,
          difficulty: hubMode === 'exam' ? (difficulty === 'easy' ? 'medium' : difficulty) : difficulty,
          count: effectiveCount,
          types: selectedTypes,
          language,
          facultyName,
        });
        const qs = (res.questions || []).map((q, i) => ({
          ...q,
          id: q.id || `q_${i + 1}`,
          type: (q.type as QuizQuestionType) || 'mcq',
          points: Number(q.points) || 2,
        })) as QuizQuestion[];
        const total = qs.reduce((s, q) => s + q.points, 0);
        const newQuizData: Omit<QuizRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
          title: res.title || effectiveTopic,
          courseId: course?.id || 'general',
          courseTitle: course?.title || effectiveTopic,
          mode: hubMode === 'exam' ? 'formal' : 'practice',
          difficulty,
          durationMin,
          questions: qs,
          answers: [],
          score: 0,
          totalPoints: total,
          status: 'in_progress',
        };
        const id = await onCreate(newQuizData);
        setActiveQuiz({ ...newQuizData, id, ownerId: 'me' });
        setDraftAnswers({});
      } else {
        const res = await api.examHub({
          mode: hubMode,
          topic: effectiveTopic,
          fileName,
          mimeType: fileMime || 'text/plain',
          base64Data: fileBase64,
          sourceText,
          language,
          facultyName,
        });
        setHubResult({
          mode: hubMode,
          title: res.title || effectiveTopic,
          markdown: res.markdown || '',
          highlights: res.highlights || [],
          flashcards: res.flashcards || [],
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveHubResult = async () => {
    if (!hubResult || !onSaveToLibrary) return;
    try {
      const content = [
        hubResult.highlights.length ? `### ${isAr ? 'الحتت المهمة للامتحان' : 'Key Exam Highlights'}\n${hubResult.highlights.map((h) => `- ${h}`).join('\n')}` : '',
        hubResult.markdown,
        hubResult.flashcards.length ? hubResult.flashcards.map((c, i) => `**${i + 1}. ${c.front}**\n${c.back}`).join('\n\n') : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      await onSaveToLibrary({
        title: hubResult.title,
        content: content.slice(0, 18000),
        category: hubResult.mode === 'exam-night' ? (isAr ? 'ليلة الامتحان' : 'Exam Night') : (isAr ? 'ملخصات ومراجعات' : 'Summaries'),
        kind: 'summary',
        fileName: fileName || undefined,
      });
      setSavedToast(isAr ? 'تم الحفظ في مكتبة المعرفة بنجاح!' : 'Saved to Knowledge Library!');
      window.setTimeout(() => setSavedToast(''), 2600);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const submitQuiz = async () => {
    if (!activeQuiz) return;
    setGrading(true);
    setError('');
    try {
      const graded: QuizAnswer[] = [];
      let score = 0;
      for (const q of activeQuiz.questions) {
        const studentAns = (draftAnswers[q.id] || '').trim();
        if (q.type === 'mcq' || q.type === 'tf') {
          const ok = studentAns.toLowerCase() === q.correctAnswer.trim().toLowerCase();
          const pts = ok ? q.points : 0;
          score += pts;
          graded.push({ questionId: q.id, answer: studentAns, isCorrect: ok, awardedPoints: pts });
        } else if (studentAns) {
          const aiGrade = await api.gradeEssay({
            question: q.question,
            expectedAnswer: q.correctAnswer,
            studentAnswer: studentAns,
            maxPoints: q.points,
            language,
          });
          const pts = Math.min(q.points, Math.max(0, Number(aiGrade.score) || 0));
          score += pts;
          graded.push({
            questionId: q.id,
            answer: studentAns,
            isCorrect: pts >= q.points * 0.6,
            awardedPoints: pts,
            aiFeedback: aiGrade.feedback,
            rubric: aiGrade.rubric,
          });
        } else {
          graded.push({ questionId: q.id, answer: '', isCorrect: false, awardedPoints: 0 });
        }
      }
      const patch: Partial<QuizRecord> = {
        answers: graded,
        score,
        totalPoints: activeQuiz.questions.reduce((s, q) => s + q.points, 0),
        status: 'completed',
      };
      await onUpdate(activeQuiz.id, patch);
      setActiveQuiz({ ...activeQuiz, ...patch });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGrading(false);
    }
  };

  if (activeQuiz) {
    const done = activeQuiz.status === 'completed';
    const pct = activeQuiz.totalPoints ? Math.round(((activeQuiz.score || 0) / activeQuiz.totalPoints) * 100) : 0;

    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <button onClick={() => setActiveQuiz(null)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5eead4] hover:underline cursor-pointer">
          {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          {isAr ? 'العودة إلى الملخصات والاختبارات' : 'Back to Summaries & Exams'}
        </button>

        <div className="edrak-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#14f1c6]">
              {activeQuiz.mode === 'practice' ? (isAr ? 'اختبار قصير تدريبي' : 'Practice Quiz') : (isAr ? 'امتحان شامل رسمي' : 'Formal Exam')} · {activeQuiz.difficulty}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold mt-1">{activeQuiz.title}</h1>
          </div>
          {done ? (
            <div className="text-center">
              <div className="text-3xl font-extrabold text-[#14f1c6] tabular-nums">{pct}%</div>
              <div className="text-xs text-slate-400 tabular-nums">{activeQuiz.score} / {activeQuiz.totalPoints}</div>
            </div>
          ) : remainingSec !== null ? (
            <div className={`px-3.5 py-2 rounded-xl border text-sm font-mono font-bold flex items-center gap-2 tabular-nums ${
              remainingSec < 60 ? 'bg-red-500/20 border-red-400/50 text-red-300 animate-pulse' : 'bg-white/5 border-white/15 text-[#5eead4]'
            }`}>
              <Clock className="w-4 h-4" />
              {Math.floor(remainingSec / 60)}:{String(remainingSec % 60).padStart(2, '0')}
            </div>
          ) : null}
        </div>

        {error && <div className="text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-xl p-3">{error}</div>}

        <div className="space-y-4">
          {activeQuiz.questions.map((q, idx) => {
            const ansObj = activeQuiz.answers.find((a) => a.questionId === q.id);
            const currentVal = done ? (ansObj?.answer || '') : (draftAnswers[q.id] || '');
            return (
              <div key={q.id} className="edrak-glass rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex justify-between gap-3">
                  <h3 className="font-bold text-sm leading-relaxed">{idx + 1}. {q.question}</h3>
                  <span className="text-xs text-slate-400 shrink-0 tabular-nums">{q.points} {isAr ? 'نقاط' : 'pts'}</span>
                </div>
                {q.options && q.options.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={done}
                        onClick={() => setDraftAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`p-3 rounded-xl border text-start text-sm transition cursor-pointer ${
                          currentVal === opt ? 'bg-emerald-500/20 border-[#14f1c6] text-white' : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <textarea
                    rows={3}
                    disabled={done}
                    value={currentVal}
                    onChange={(e) => setDraftAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder={isAr ? 'اكتب إجابتك هنا...' : 'Type your answer...'}
                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none"
                  />
                )}
                {done && (
                  <div className={`p-3 rounded-xl text-xs space-y-1 border ${ansObj?.isCorrect ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200' : 'bg-red-500/10 border-red-400/30 text-red-200'}`}>
                    <div className="flex items-center gap-1.5 font-bold">
                      {ansObj?.isCorrect ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                      <span>{isAr ? 'الإجابة النموذجية:' : 'Correct answer:'} {q.correctAnswer}</span>
                    </div>
                    <p className="text-slate-200">{q.explanation}</p>
                    {ansObj?.aiFeedback && <p className="text-cyan-200">{isAr ? 'تقييم أثَر:' : 'AI feedback:'} {ansObj.aiFeedback}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!done ? (
          <button
            onClick={submitQuiz}
            disabled={grading}
            className="edrak-btn-primary w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {grading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardCheck className="w-4 h-4" />}
            {grading ? (isAr ? 'جارٍ التصحيح بالذكاء الاصطناعي...' : 'Grading...') : (isAr ? 'إنهاء وتصحيح الاختبار' : 'Submit & Grade')}
          </button>
        ) : (
          <button
            onClick={() => { setActiveQuiz(null); setTopic(activeQuiz.title); }}
            className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {isAr ? 'إنشاء اختبار جديد' : 'Create Another Quiz'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.csv,.json,image/*" onChange={handleFileAttach} className="hidden" />

      <div>
        <h1 className="text-2xl font-bold">{isAr ? 'الملخصات والاختبارات' : 'Summaries & Exams'}</h1>
        <p className="text-xs text-slate-400 mt-1">
          {isAr
            ? 'مكان واحد لكل شيء: ارفع ملفك أو صورتك واختر تلخيص شامل، ليلة الامتحان، اختبار قصير، امتحان شامل، بنك أسئلة، أو بطاقات مراجعة.'
            : 'One unified hub: upload a file or image and generate summaries, exam-night cheat sheets, quizzes, full exams, Q&A banks, or flashcards.'}
        </p>
      </div>

      {/* Mode Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {HUB_MODES.map((m) => {
          const Icon = m.icon;
          const active = hubMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setHubMode(m.id)}
              className={`p-3 rounded-2xl border text-start transition cursor-pointer space-y-1.5 ${
                active
                  ? 'bg-emerald-500/15 border-[#14f1c6] text-white shadow-[0_0_24px_-10px_rgba(20,241,198,0.5)]'
                  : 'edrak-glass border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#14f1c6]' : 'text-slate-400'}`} />
              <div className="text-xs font-bold">{isAr ? m.ar : m.en}</div>
              <div className="text-[10px] text-slate-400 leading-snug">{isAr ? m.descAr : m.descEn}</div>
            </button>
          );
        })}
      </div>

      {/* Unified Upload & Generator Form */}
      <form onSubmit={handleGenerate} className="edrak-glass rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#5eead4]">
            <Sparkles className="w-4 h-4" />
            <span>{isAr ? HUB_MODES.find((m) => m.id === hubMode)?.ar : HUB_MODES.find((m) => m.id === hubMode)?.en}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-[#14f1c6]/40 text-[#5eead4] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {isAr ? 'رفع ملف / كتاب / صورة' : 'Upload File / Image'}
            </button>
            <button
              type="button"
              onClick={() => setShowSavedBooks((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              {isAr ? `كتبي (${savedBooks.length})` : `Saved (${savedBooks.length})`}
            </button>
          </div>
        </div>

        {showSavedBooks && (
          <div className="p-3 rounded-xl bg-black/40 border border-white/10 max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
            {savedBooks.length === 0 ? (
              <p className="text-xs text-slate-400 col-span-full text-center py-3">
                {isAr ? 'لا توجد كتب محفوظة بعد.' : 'No saved books yet.'}
              </p>
            ) : (
              savedBooks.map((bk) => (
                <button
                  key={bk.id}
                  type="button"
                  onClick={() => {
                    setFileName(bk.title);
                    setTopic(bk.title.replace(/\.[^.]+$/, ''));
                    setSourceText(bk.contentPreview || bk.title);
                    setFileBase64('');
                    setShowSavedBooks(false);
                  }}
                  className="text-start p-2.5 rounded-lg bg-white/5 hover:bg-teal-500/15 border border-white/10 text-xs truncate cursor-pointer"
                >
                  {bk.title}
                </button>
              ))
            )}
          </div>
        )}

        {fileName && (
          <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-[#14f1c6]/30 text-xs text-[#5eead4] flex items-center justify-between gap-2">
            <span className="truncate flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              {fileName}
            </span>
            <button
              type="button"
              onClick={() => { setFileName(''); setFileBase64(''); setFileMime(''); }}
              className="text-slate-300 hover:text-red-400 cursor-pointer shrink-0"
            >
              {isAr ? 'إزالة' : 'Remove'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={isAr ? 'عنوان الدرس أو الفصل (مثال: الباب الثالث - الكهرباء)' : 'Lesson or chapter title'}
            className="md:col-span-2 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[#14f1c6]/50"
          />
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="bg-black/60 border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none">
            <option value="">{isAr ? 'عام / بدون مادة' : 'General'}</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>

        {(hubMode === 'quiz' || hubMode === 'exam') && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')} className="bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none">
                <option value="easy">{isAr ? 'سهل' : 'Easy'}</option>
                <option value="medium">{isAr ? 'متوسط' : 'Medium'}</option>
                <option value="hard">{isAr ? 'متقدم' : 'Hard'}</option>
              </select>
              <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Number(e.target.value))} placeholder={isAr ? 'عدد الأسئلة' : 'Count'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none tabular-nums" />
              <input type="number" min={5} max={180} value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))} placeholder={isAr ? 'الوقت (دقائق)' : 'Minutes'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none tabular-nums" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Q_TYPES.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => toggleType(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    selectedTypes.includes(t.id) ? 'bg-emerald-500/20 border-[#14f1c6]/40 text-[#5eead4]' : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {isAr ? t.ar : t.en}
                </button>
              ))}
            </div>
          </>
        )}

        <textarea
          rows={3}
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder={isAr ? 'اختياري: الصق نص المحاضرة أو الكتاب هنا لتوليد التلخيص أو الاختبار منه...' : 'Optional: Paste lecture/book text here...'}
          className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs outline-none focus:border-[#14f1c6]/50"
        />

        {savedToast && (
          <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/30 rounded-xl p-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedToast}</span>
          </div>
        )}
        {error && <div className="text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-xl p-3">{error}</div>}

        <button type="submit" disabled={generating} className="edrak-btn-primary px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50">
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {generating ? (isAr ? 'جارٍ الإنشاء...' : 'Generating...') : (isAr ? 'إنشاء الآن' : 'Generate Now')}
        </button>
      </form>

      {/* Summary / Exam-Night / Q&A Bank / Flashcards Result */}
      {hubResult && (
        <div className="edrak-glass rounded-2xl p-5 space-y-4 border border-[#14f1c6]/30">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h2 className="text-lg font-bold text-[#5eead4]">{hubResult.title}</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(hubResult.markdown);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1600);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {isAr ? 'نسخ' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                {isAr ? 'طباعة / PDF' : 'Print'}
              </button>
              {onSaveToLibrary && (
                <button
                  type="button"
                  onClick={handleSaveHubResult}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  {isAr ? 'حفظ في المكتبة' : 'Save'}
                </button>
              )}
              {onSendToAthar && (
                <button
                  type="button"
                  onClick={() => onSendToAthar(`${isAr ? 'اشرح لي هذا الملخص بالتفصيل:' : 'Explain this summary:'}\n${hubResult.markdown.slice(0, 2000)}`, sourceText, fileName)}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {isAr ? 'اشرحه مع أثَر' : 'Ask ATHAR'}
                </button>
              )}
            </div>
          </div>

          {hubResult.highlights.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 space-y-2">
              <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Flame className="w-4 h-4" />
                {isAr ? 'الحتت المهمة جدًا للامتحان' : 'Must-Know Exam Highlights'}
              </div>
              <ul className="space-y-1 text-xs text-amber-100 list-disc list-inside">
                {hubResult.highlights.map((h, i) => <li key={i}>{h}</li>)}
              </ul>
            </div>
          )}

          {hubResult.flashcards.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {hubResult.flashcards.map((card, i) => {
                const flipped = Boolean(flippedCards[i]);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setFlippedCards((prev) => ({ ...prev, [i]: !prev[i] }))}
                    className={`min-h-[120px] p-4 rounded-2xl border text-start transition cursor-pointer flex flex-col justify-between ${
                      flipped ? 'bg-emerald-500/15 border-[#14f1c6]' : 'bg-white/[0.04] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                      {flipped ? (isAr ? 'الإجابة' : 'Answer') : (isAr ? `بطاقة ${i + 1} — اضغط لكشف الإجابة` : `Card ${i + 1} — Tap to flip`)}
                    </div>
                    <div className="text-sm font-semibold leading-relaxed mt-2">
                      {flipped ? card.back : card.front}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {hubResult.markdown && <MarkdownRenderer text={hubResult.markdown} />}
        </div>
      )}

      {/* Previous Quizzes / Exams */}
      {quizzes.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-300">{isAr ? 'سجل الاختبارات والامتحانات السابقة' : 'Saved Quizzes & Exams'}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {quizzes.map((qz) => {
              const pct = qz.totalPoints ? Math.round(((qz.score || 0) / qz.totalPoints) * 100) : 0;
              return (
                <div
                  key={qz.id}
                  onClick={() => { setActiveQuiz(qz); setDraftAnswers({}); }}
                  className="edrak-glass edrak-glass-hover rounded-2xl p-5 text-start space-y-2 cursor-pointer"
                >
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-[#14f1c6]">{qz.mode === 'practice' ? (isAr ? 'اختبار قصير' : 'Quiz') : (isAr ? 'امتحان شامل' : 'Exam')}</span>
                    <div className="flex items-center gap-2">
                      <span className={qz.status === 'completed' ? 'text-emerald-400' : 'text-amber-400'}>
                        {qz.status === 'completed' ? `${pct}%` : (isAr ? 'قيد الحل' : 'Active')}
                      </span>
                      {onDelete && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onDelete(qz.id);
                          }}
                          className="text-slate-500 hover:text-red-400 p-0.5 cursor-pointer"
                          title={isAr ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <h3 className="font-bold text-sm">{qz.title}</h3>
                  <p className="text-xs text-slate-400 tabular-nums">{qz.questions.length} {isAr ? 'أسئلة' : 'questions'} · {qz.difficulty}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
