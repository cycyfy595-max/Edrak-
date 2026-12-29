import React, { useRef, useState } from 'react';
import {
  Library,
  Plus,
  Star,
  Search,
  Trash2,
  MessageSquare,
  Calculator,
  Languages,
  Sparkles,
  Loader2,
  Volume2,
  Image as ImageIcon,
  Upload,
  Copy,
  Check,
  Square,
  BookmarkPlus,
  AlertCircle,
} from 'lucide-react';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { api, fileToBase64 } from '../lib/api';
import type { Course, Language, LibraryCategory, LibraryItem } from '../types/edrak';

interface LibraryPageProps {
  language: Language;
  courses: Course[];
  items: LibraryItem[];
  onCreate: (data: Omit<LibraryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdate: (id: string, patch: Partial<LibraryItem>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSendToAthar: (prompt: string, fileText?: string, fileName?: string) => void;
}

export function LibraryPage({ language, courses, items, onCreate, onUpdate, onDelete, onSendToAthar }: LibraryPageProps) {
  const isAr = language === 'ar';
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<'all' | 'favorites' | LibraryCategory>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LibraryCategory>('summary');
  const [folder, setFolder] = useState(isAr ? 'عام' : 'General');
  const [courseId, setCourseId] = useState('');
  const [contentPreview, setContentPreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const filtered = items.filter((item) => {
    const matchCat = cat === 'all' ? true : cat === 'favorites' ? item.favorite : item.category === cat;
    const q = search.trim().toLowerCase();
    const matchSearch = !q || item.title.toLowerCase().includes(q) || (item.contentPreview || '').toLowerCase().includes(q) || (item.folder || '').toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError('');
    try {
      const course = courses.find((c) => c.id === courseId);
      await onCreate({
        title: title.trim(),
        category,
        folder: folder.trim() || 'عام',
        courseId: course?.id || '',
        courseTitle: course?.title || '',
        favorite: false,
        contentPreview: contentPreview.trim(),
      });
      setTitle('');
      setContentPreview('');
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const isText = file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name);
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
      await onCreate({
        title: file.name.replace(/\.[^.]+$/, ''),
        category: file.type === 'application/pdf' ? 'pdf' : 'note',
        folder: isAr ? 'ملفات مرفوعة' : 'Uploaded',
        courseId: courseId || '',
        courseTitle: courses.find((c) => c.id === courseId)?.title || '',
        favorite: false,
        contentPreview: (res.extractedText || textContent || res.summary).slice(0, 6000),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{isAr ? 'مكتبة المعرفة الذكية' : 'Smart Knowledge Library'}</h1>
          <p className="text-xs text-slate-400 mt-1">{isAr ? 'ارفع ملفات PDF والمحاضرات وابحث بداخلها وأرسلها مباشرة إلى أثَر.' : 'Upload, search inside documents, and send references to ATHAR.'}</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="px-4 py-2.5 rounded-xl text-xs font-bold bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-300 inline-flex items-center gap-1.5 cursor-pointer">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {isAr ? 'رفع ملف PDF / نص' : 'Upload File'}
            <input type="file" accept=".pdf,.txt,.md,.csv,image/*" onChange={handleFileImport} className="hidden" />
          </label>
          <button type="button" onClick={() => setShowAdd(!showAdd)} className="edrak-btn-primary px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer">
            <Plus className="w-4 h-4" />
            {isAr ? 'إضافة مرجع' : 'Add Item'}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleAdd} className="edrak-glass rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isAr ? 'عنوان الكتاب أو الملف' : 'Title'} className="md:col-span-2 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm outline-none" />
          <select value={category} onChange={(e) => setCategory(e.target.value as LibraryCategory)} className="bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none">
            <option value="book">{isAr ? 'كتاب' : 'Book'}</option>
            <option value="pdf">PDF</option>
            <option value="lecture">{isAr ? 'محاضرة' : 'Lecture'}</option>
            <option value="summary">{isAr ? 'ملخص' : 'Summary'}</option>
            <option value="research">{isAr ? 'بحث' : 'Research'}</option>
            <option value="note">{isAr ? 'ملاحظة' : 'Note'}</option>
          </select>
          <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder={isAr ? 'المجلد' : 'Folder'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
          <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none">
            <option value="">{isAr ? 'ربط بمادة (اختياري)' : 'Link course'}</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          <textarea rows={3} value={contentPreview} onChange={(e) => setContentPreview(e.target.value)} placeholder={isAr ? 'الصق نص المحتوى أو ملخص المرجع للبحث داخله...' : 'Paste content preview for in-document search...'} className="md:col-span-3 bg-black/40 border border-white/10 rounded-xl p-3 text-xs outline-none" />
          <div className="md:col-span-4 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl text-xs bg-white/5 cursor-pointer">{isAr ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" className="edrak-btn-primary px-5 py-2 rounded-xl text-xs font-bold cursor-pointer">{isAr ? 'حفظ' : 'Save'}</button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={isAr ? 'ابحث في العناوين وداخل المحتوى...' : 'Search titles and content...'} className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 ps-10 pe-4 text-sm outline-none" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {(['all', 'favorites', 'book', 'pdf', 'summary', 'research', 'note'] as const).map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${cat === c ? 'bg-[#14f1c6]/20 text-[#14f1c6]' : 'bg-white/5 text-slate-400'}`}>
              {c === 'all' ? (isAr ? 'الكل' : 'All') : c === 'favorites' ? (isAr ? 'المفضلة' : 'Favorites') : c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="edrak-glass rounded-2xl p-10 text-center text-slate-400 text-sm">
          <Library className="w-10 h-10 mx-auto mb-2 text-cyan-400 opacity-60" />
          {isAr ? 'مكتبتك جاهزة لإضافة أول مرجع.' : 'No matching items in your library.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <div key={item.id} className="edrak-glass edrak-glass-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-cyan-400">{item.category} · {item.folder || 'عام'}</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => onUpdate(item.id, { favorite: !item.favorite })} className="p-1 cursor-pointer">
                      <Star className={`w-4 h-4 ${item.favorite ? 'fill-amber-400 text-amber-400' : 'text-slate-500'}`} />
                    </button>
                    <button type="button" onClick={() => onDelete(item.id)} className="p-1 text-slate-500 hover:text-red-400 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="font-bold text-sm">{item.title}</h3>
                {item.courseTitle && <div className="text-[11px] text-[#5eead4]">{item.courseTitle}</div>}
                {item.contentPreview && <p className="text-xs text-slate-400 line-clamp-3">{item.contentPreview}</p>}
              </div>
              <button
                type="button"
                onClick={() => onSendToAthar(isAr ? `اشرح لي المرجع "${item.title}" واستخرج أهم نقاطه.` : `Explain "${item.title}" and key takeaways.`, item.contentPreview || item.title, item.title)}
                className="w-full py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-semibold text-[#5eead4] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                {isAr ? 'فتح في عرض PDF مع أثَر' : 'Open in ATHAR PDF Chat'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---- Smart Tools Hub ----
const SMART_TOOLS_LIST = [
  { id: 'summarize', ar: 'تلخيص ذكي', en: 'Summarizer' },
  { id: 'translate', ar: 'الترجمة الأكاديمية', en: 'Translator' },
  { id: 'mindmap', ar: 'خرائط ذهنية', en: 'Mind Maps' },
  { id: 'flashcards', ar: 'بطاقات تعليمية', en: 'Flashcards' },
  { id: 'questions', ar: 'مولد أسئلة', en: 'Question Generator' },
  { id: 'slides', ar: 'عروض تقديمية', en: 'Slide Outliner' },
  { id: 'research', ar: 'مساعد البحث العلمي', en: 'Research Assistant' },
  { id: 'glossary', ar: 'قاموس المصطلحات', en: 'Glossary' },
  { id: 'tables', ar: 'استخراج الجداول', en: 'Table Extractor' },
  { id: 'references', ar: 'تنظيم المراجع APA', en: 'References (APA)' },
  { id: 'languageCoach', ar: 'مدرب اللغات والتصحيح', en: 'Language Coach' },
  { id: 'ocr', ar: 'تحويل الصور إلى نص', en: 'Image to Text (OCR)' },
  { id: 'calculator', ar: 'الآلة الحاسبة العلمية', en: 'Scientific Calculator' },
];

export function SmartToolsPage({
  language,
  facultyName,
  onSaveToLibrary,
  onSendToAthar,
}: {
  language: Language;
  facultyName?: string;
  onSaveToLibrary?: (item: { title: string; content: string; category: string }) => Promise<void>;
  onSendToAthar?: (prompt: string, fileText?: string, fileName?: string) => void;
}) {
  const isAr = language === 'ar';
  const [active, setActive] = useState('summarize');
  const [input, setInput] = useState('');
  const [targetLang, setTargetLang] = useState('en');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [calcExpr, setCalcExpr] = useState('');
  const [calcRes, setCalcRes] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setSpeaking(false);
  };

  const runTool = async (b64 = '', mime = '') => {
    if (active !== 'ocr' && !input.trim()) {
      setError(isAr ? 'اكتب أو الصق النص أولًا قبل تشغيل الأداة.' : 'Please enter or paste text first.');
      return;
    }
    setBusy(true);
    setError('');
    setOutput('');
    stopAudio();
    try {
      const res = await api.tools({
        tool: active,
        input,
        targetLang,
        base64Image: b64,
        mimeType: mime,
        language,
        facultyName,
      });
      setOutput(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOcrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const b64 = await fileToBase64(file);
    void runTool(b64, file.type || 'image/png');
    e.target.value = '';
  };

  const playOutput = async () => {
    if (!output) return;
    if (speaking) {
      stopAudio();
      return;
    }
    setError('');
    setSpeaking(true);
    try {
      const res = await api.tts({ text: output.replace(/[#*`]/g, '').slice(0, 1400), language });
      const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setSpeaking(false);
      audio.onerror = () => setSpeaking(false);
      await audio.play();
    } catch (err) {
      setSpeaking(false);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const copyOutput = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const saveOutput = async () => {
    if (!output || !onSaveToLibrary) return;
    const toolLabel = SMART_TOOLS_LIST.find((t) => t.id === active)?.[isAr ? 'ar' : 'en'] || active;
    try {
      await onSaveToLibrary({
        title: `${toolLabel}: ${(input || output).slice(0, 40)}`,
        content: output,
        category: toolLabel,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const evalSafeMath = (raw: string): number => {
    const src = raw.replace(/\s+/g, '').replace(/π/g, 'pi').toLowerCase();
    if (!src || src.length > 200) throw new Error('Invalid');
    let i = 0;

    const parseNumber = (): number => {
      const start = i;
      while (i < src.length && /[0-9.]/.test(src[i])) i++;
      if (start === i) throw new Error('Expected number');
      const n = Number(src.slice(start, i));
      if (!Number.isFinite(n)) throw new Error('Invalid number');
      return n;
    };

    const parsePrimary = (): number => {
      if (src[i] === '(') {
        i++;
        const v = parseAddSub();
        if (src[i] !== ')') throw new Error('Missing )');
        i++;
        return v;
      }
      if (src[i] === '+') { i++; return parsePrimary(); }
      if (src[i] === '-') { i++; return -parsePrimary(); }
      if (/[a-z]/.test(src[i] || '')) {
        const start = i;
        while (i < src.length && /[a-z]/.test(src[i])) i++;
        const ident = src.slice(start, i);
        if (ident === 'pi') return Math.PI;
        if (ident === 'e') return Math.E;
        if (src[i] !== '(') throw new Error('Expected (');
        i++;
        const arg = parseAddSub();
        if (src[i] !== ')') throw new Error('Missing )');
        i++;
        if (ident === 'sin') return Math.sin(arg);
        if (ident === 'cos') return Math.cos(arg);
        if (ident === 'tan') return Math.tan(arg);
        if (ident === 'sqrt') return Math.sqrt(arg);
        if (ident === 'log') return Math.log10(arg);
        throw new Error('Unknown function');
      }
      return parseNumber();
    };

    const parsePow = (): number => {
      const base = parsePrimary();
      if (src[i] === '^') {
        i++;
        return Math.pow(base, parsePow());
      }
      return base;
    };

    const parseMulDiv = (): number => {
      let left = parsePow();
      while (src[i] === '*' || src[i] === '/') {
        const op = src[i++];
        const right = parsePow();
        left = op === '*' ? left * right : left / right;
      }
      return left;
    };

    const parseAddSub = (): number => {
      let left = parseMulDiv();
      while (src[i] === '+' || src[i] === '-') {
        const op = src[i++];
        const right = parseMulDiv();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const result = parseAddSub();
    if (i !== src.length || !Number.isFinite(result)) throw new Error('Invalid');
    return result;
  };

  const evalCalc = () => {
    try {
      const val = evalSafeMath(calcExpr);
      setCalcRes(String(Number(val.toPrecision(12))));
    } catch {
      setCalcRes(isAr ? 'تعبير غير صالح' : 'Invalid expression');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{isAr ? 'الأدوات الذكية' : 'Smart Study Tools'}</h1>
        <p className="text-xs text-slate-400 mt-1">{isAr ? 'مجموعة متكاملة من الأدوات الدراسية المدعومة بالذكاء الاصطناعي.' : 'Complete toolkit for summarizing, translating, OCR, flashcards and more.'}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SMART_TOOLS_LIST.map((tl) => (
          <button
            key={tl.id}
            type="button"
            onClick={() => { setActive(tl.id); setOutput(''); setError(''); stopAudio(); }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition ${
              active === tl.id ? 'bg-emerald-500/20 border-[#14f1c6]/50 text-[#5eead4]' : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            {isAr ? tl.ar : tl.en}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {active === 'calculator' ? (
        <div className="edrak-glass rounded-2xl p-6 max-w-md space-y-4">
          <div className="flex items-center gap-2 font-bold text-sm text-[#5eead4]">
            <Calculator className="w-4 h-4" />
            {isAr ? 'الآلة الحاسبة العلمية' : 'Scientific Calculator'}
          </div>
          <input value={calcExpr} onChange={(e) => setCalcExpr(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && evalCalc()} placeholder="e.g. sqrt(144) + sin(pi/2)*5" className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 font-mono text-sm outline-none" dir="ltr" />
          <div className="grid grid-cols-4 gap-2">
            {['7','8','9','/','4','5','6','*','1','2','3','-','0','.','^','+','sin(','cos(','sqrt(','pi'].map((btn) => (
              <button key={btn} type="button" onClick={() => setCalcExpr((p) => p + btn)} className="py-2.5 rounded-xl bg-white/5 hover:bg-white/10 font-mono text-xs cursor-pointer">{btn}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={evalCalc} className="edrak-btn-primary flex-1 py-2.5 rounded-xl font-bold text-sm cursor-pointer">=</button>
            <button type="button" onClick={() => { setCalcExpr(''); setCalcRes(''); }} className="px-4 rounded-xl bg-white/10 text-xs cursor-pointer">C</button>
          </div>
          {calcRes && <div className="p-3 rounded-xl bg-emerald-500/10 border border-[#14f1c6]/30 font-mono text-lg text-[#14f1c6] text-center tabular-nums">{calcRes}</div>}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            {active === 'translate' && (
              <div className="flex items-center gap-2 text-xs">
                <Languages className="w-4 h-4 text-[#14f1c6]" />
                <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)} className="bg-black/60 border border-white/10 rounded-lg px-3 py-1.5 outline-none">
                  <option value="en">English</option>
                  <option value="ar">العربية</option>
                  <option value="fr">Français</option>
                </select>
              </div>
            )}

            {active === 'ocr' && (
              <label className="flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-[#14f1c6]/40 bg-emerald-500/5 hover:bg-emerald-500/10 cursor-pointer gap-2 text-xs text-[#5eead4]">
                <ImageIcon className="w-7 h-7" />
                {isAr ? 'اختر صورة كتاب أو محاضرة لاستخراج النص' : 'Upload an image to extract text'}
                <input type="file" accept="image/*" onChange={handleOcrUpload} className="hidden" />
              </label>
            )}

            <textarea
              rows={9}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isAr ? 'اكتب أو الصق المحتوى هنا...' : 'Enter or paste text here...'}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3.5 text-sm outline-none"
            />
            <button type="button" onClick={() => runTool()} disabled={busy} className="edrak-btn-primary px-6 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {busy ? (isAr ? 'جارٍ المعالجة...' : 'Running...') : (isAr ? 'تشغيل الأداة' : 'Run Tool')}
            </button>
          </div>

          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-[#5eead4]">{isAr ? 'النتيجة' : 'Output'}</h3>
              {output && (
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={copyOutput} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs cursor-pointer" title={isAr ? 'نسخ' : 'Copy'}>
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button type="button" onClick={playOutput} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs cursor-pointer">
                    {speaking ? <Square className="w-3 h-3 fill-current text-amber-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{speaking ? (isAr ? 'إيقاف' : 'Stop') : (isAr ? 'استماع' : 'Speak')}</span>
                  </button>
                  {onSaveToLibrary && (
                    <button type="button" onClick={saveOutput} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-xs text-[#5eead4] cursor-pointer">
                      {saved ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                      <span>{saved ? (isAr ? 'حُفظ' : 'Saved') : (isAr ? 'حفظ' : 'Save')}</span>
                    </button>
                  )}
                  {onSendToAthar && (
                    <button
                      type="button"
                      onClick={() => onSendToAthar(isAr ? 'ناقش معي هذه النتيجة وبسّطها أكثر.' : 'Discuss and simplify this result.', output, active)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-xs text-cyan-300 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{isAr ? 'أثَر' : 'ATHAR'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="min-h-[240px] max-h-[500px] overflow-y-auto text-sm text-slate-200 leading-relaxed">
              {output ? (
                <MarkdownRenderer text={output} />
              ) : (
                <span className="text-slate-400">{isAr ? 'ستظهر نتيجة الأداة الذكية هنا.' : 'Result will appear here.'}</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
