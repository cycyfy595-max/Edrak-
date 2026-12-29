import React, { useRef, useState } from 'react';
import {
  X,
  Zap,
  Save,
  Loader2,
  CheckCircle2,
  Trash2,
  Upload,
  Copy,
  Check,
  Printer,
  BookmarkPlus,
  MessageSquare,
  FileText,
  Eye,
} from 'lucide-react';
import { api, fileToBase64 } from '../lib/api';
import { MarkdownRenderer } from './MarkdownRenderer';
import type { Language, SavedTool } from '../types/edrak';

interface SmartBuilderModalProps {
  open: boolean;
  language: Language;
  facultyName?: string;
  savedTools: SavedTool[];
  onClose: () => void;
  onSave: (tool: { title: string; kind: string; prompt: string; content: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSaveToLibrary?: (item: { title: string; content: string; category: string }) => Promise<void>;
  onOpenInAthar?: (prompt: string) => void;
}

const KINDS = [
  { id: 'exam-night', ar: 'تلخيص ليلة الامتحان', en: 'Exam Night Sheet' },
  { id: 'quiz', ar: 'امتحان / أسئلة مخصصة', en: 'Custom Quiz' },
  { id: 'review', ar: 'دفتر مراجعة شامل', en: 'Review Notebook' },
  { id: 'schedule', ar: 'جدول مذاكرة ذكي', en: 'Study Schedule' },
  { id: 'flashcards', ar: 'بطاقات حفظ سريعة', en: 'Flashcards' },
  { id: 'chapter', ar: 'فصل تعليمي مشروح', en: 'Lesson Chapter' },
  { id: 'slides', ar: 'عرض تقديمي (شرائح)', en: 'Slide Deck' },
  { id: 'mindmap', ar: 'خريطة ذهنية نصية', en: 'Mind Map' },
  { id: 'glossary', ar: 'قاموس مصطلحات', en: 'Glossary' },
  { id: 'research', ar: 'هيكل بحث علمي', en: 'Research Plan' },
];

export function SmartBuilderModal({
  open,
  language,
  facultyName,
  savedTools,
  onClose,
  onSave,
  onDelete,
  onSaveToLibrary,
  onOpenInAthar,
}: SmartBuilderModalProps) {
  const isAr = language === 'ar';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [kind, setKind] = useState('exam-night');
  const [prompt, setPrompt] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileMime, setFileMime] = useState('');
  const [fileBase64, setFileBase64] = useState('');
  const [sourceText, setSourceText] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewSaved, setPreviewSaved] = useState<SavedTool | null>(null);
  const [draft, setDraft] = useState<{ title: string; summary: string; sections: Array<{ heading: string; body: string }> } | null>(null);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      setFileName(file.name);
      setFileMime(file.type || 'text/plain');
      const isText = file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name);
      if (isText) {
        setSourceText((await file.text()).slice(0, 14000));
        setFileBase64('');
      } else {
        setFileBase64(await fileToBase64(file));
      }
      if (!prompt.trim()) {
        setPrompt(isAr ? `اصنع ${KINDS.find((k) => k.id === kind)?.ar || 'ملخصًا'} احترافيًا من الملف المرفق` : `Create a structured artifact from the attached file`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      e.target.value = '';
    }
  };

  const generate = async () => {
    if (!prompt.trim() && !sourceText && !fileBase64) return;
    setLoading(true);
    setError('');
    setSavedNotice(false);
    setPreviewSaved(null);
    try {
      const res = await api.smartBuilder({
        prompt: prompt.trim() || fileName,
        kind,
        sourceText,
        base64Data: fileBase64,
        mimeType: fileMime,
        facultyName,
        language,
      });
      setDraft({ title: res.title, summary: res.summary, sections: res.sections || [] });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const buildFullText = () =>
    draft ? `# ${draft.title}\n\n${draft.summary}\n\n${draft.sections.map((s) => `## ${s.heading}\n${s.body}`).join('\n\n')}` : '';

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const content = buildFullText();
      await onSave({ title: draft.title, kind, prompt, content });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    const txt = draft ? buildFullText() : previewSaved?.content || '';
    if (!txt) return;
    await navigator.clipboard.writeText(txt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleSendToLibrary = async () => {
    if (!onSaveToLibrary) return;
    const title = draft?.title || previewSaved?.title;
    const content = draft ? buildFullText() : previewSaved?.content;
    if (!title || !content) return;
    await onSaveToLibrary({ title, content, category: isAr ? 'صانعك الذكي' : 'Smart Builder' });
    setSavedNotice(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.csv,.json,image/*" onChange={handleAttachFile} className="hidden" />
      <div className="edrak-glass w-full max-w-4xl max-h-[92dvh] rounded-2xl overflow-hidden flex flex-col bg-[#07121a] text-white border border-white/15">
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base sm:text-lg font-bold">{isAr ? 'صانعك الذكي' : 'Smart Builder'}</h2>
              <p className="text-[10px] text-slate-400">{isAr ? 'أنشئ ملخصات، امتحانات، خرائط ذهنية، عروض تقديمية وأبحاث من فكرة أو ملف أو صورة' : 'Build cheat sheets, exams, mind maps, slides & more'}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Templates */}
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKind(k.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold border cursor-pointer transition ${
                  kind === k.id ? 'bg-amber-400/20 border-amber-400/50 text-amber-300' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {isAr ? k.ar : k.en}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={isAr ? 'اكتب طلبك بالتفصيل أو ارفع ملفًا/صورة بالأسفل...' : 'Describe what to build or attach a file/image below...'}
              className="w-full bg-black/40 border border-white/10 focus:border-[#14f1c6]/60 rounded-xl p-3 text-sm text-white outline-none"
            />
            {fileName && (
              <div className="px-3 py-1.5 rounded-lg bg-teal-500/15 border border-teal-400/30 text-xs text-[#5eead4] flex items-center justify-between gap-2">
                <span className="truncate flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />{fileName}</span>
                <button type="button" onClick={() => { setFileName(''); setFileBase64(''); setSourceText(''); }} className="text-slate-300 hover:text-red-400 cursor-pointer">{isAr ? 'إزالة' : 'Remove'}</button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={generate}
                disabled={loading || (!prompt.trim() && !fileBase64 && !sourceText)}
                className="edrak-btn-primary px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                {loading ? (isAr ? 'جارٍ الإنشاء...' : 'Generating...') : (isAr ? 'إنشاء الآن' : 'Build Now')}
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#14f1c6]" />
                {isAr ? 'إرفاق PDF / صورة / نص' : 'Attach File / Image'}
              </button>
            </div>
          </div>

          {error && <div className="text-xs text-red-300 bg-red-500/10 border border-red-400/30 rounded-xl p-3">{error}</div>}

          {draft && (
            <div className="rounded-xl bg-white/[0.03] border border-[#14f1c6]/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="flex-1 min-w-[200px] bg-transparent font-bold text-base text-[#5eead4] outline-none"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={handleCopy} className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs inline-flex items-center gap-1 cursor-pointer">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {isAr ? 'نسخ' : 'Copy'}
                  </button>
                  <button type="button" onClick={() => window.print()} className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs inline-flex items-center gap-1 cursor-pointer">
                    <Printer className="w-3.5 h-3.5" />
                    {isAr ? 'طباعة' : 'Print'}
                  </button>
                  {onSaveToLibrary && (
                    <button type="button" onClick={handleSendToLibrary} className="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      {isAr ? 'للمكتبة' : 'Library'}
                    </button>
                  )}
                  {onOpenInAthar && (
                    <button type="button" onClick={() => { onOpenInAthar(`${isAr ? 'اشرح لي هذا المحتوى أكثر:' : 'Explain this further:'}\n${buildFullText().slice(0, 2000)}`); onClose(); }} className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {isAr ? 'افتح مع أثَر' : 'ATHAR'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-300 cursor-pointer"
                  >
                    {savedNotice ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                    {savedNotice ? (isAr ? 'تم الحفظ' : 'Saved') : (isAr ? 'حفظ' : 'Save')}
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-300">{draft.summary}</p>
              <div className="space-y-2.5">
                {draft.sections.map((sec, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-black/30 border border-white/5 space-y-1">
                    <input
                      value={sec.heading}
                      onChange={(e) => {
                        const copy = [...draft.sections];
                        copy[idx] = { ...copy[idx], heading: e.target.value };
                        setDraft({ ...draft, sections: copy });
                      }}
                      className="w-full bg-transparent font-bold text-xs text-amber-300 outline-none"
                    />
                    <textarea
                      rows={3}
                      value={sec.body}
                      onChange={(e) => {
                        const copy = [...draft.sections];
                        copy[idx] = { ...copy[idx], body: e.target.value };
                        setDraft({ ...draft, sections: copy });
                      }}
                      className="w-full bg-transparent text-xs text-slate-200 leading-relaxed outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {previewSaved && !draft && (
            <div className="rounded-xl bg-white/[0.03] border border-violet-400/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-violet-300">{previewSaved.title}</h3>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={handleCopy} className="px-2.5 py-1 rounded-lg bg-white/5 text-xs cursor-pointer inline-flex items-center gap-1"><Copy className="w-3.5 h-3.5" />{isAr ? 'نسخ' : 'Copy'}</button>
                  <button type="button" onClick={() => setPreviewSaved(null)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
                </div>
              </div>
              <MarkdownRenderer text={previewSaved.content} />
            </div>
          )}

          {savedTools.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-white/10">
              <h3 className="text-xs font-bold text-slate-400">{isAr ? 'أدواتك ومحتواك المحفوظ' : 'Saved Artifacts'}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {savedTools.map((st) => (
                  <div key={st.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => { setDraft(null); setPreviewSaved(st); }}
                      className="flex-1 text-start truncate cursor-pointer flex items-center gap-2"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#5eead4] shrink-0" />
                      <div className="truncate">
                        <div className="text-xs font-bold truncate">{st.title}</div>
                        <div className="text-[11px] text-slate-400">{st.kind}</div>
                      </div>
                    </button>
                    <button type="button" onClick={() => onDelete(st.id)} className="text-slate-500 hover:text-red-400 p-1 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
