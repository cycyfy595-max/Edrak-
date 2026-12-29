import React, { useState } from 'react';
import {
  Music2,
  Code2,
  Stethoscope,
  Scale,
  Compass,
  BookOpen,
  Play,
  Sparkles,
  Loader2,
  Upload,
  MessageSquare,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { api, fileToBase64 } from '../lib/api';
import type { Faculty, Language } from '../types/edrak';

interface SpecializationsPageProps {
  language: Language;
  faculties: Faculty[];
  initialFacultyId?: string;
  onSelectAsMyFaculty: (fac: Faculty) => Promise<void>;
  onAskAthar: (prompt: string) => void;
}

const MAQAMAT: Array<{ nameAr: string; nameEn: string; notes: string; freqs: number[]; info: string }> = [
  { nameAr: 'الراست', nameEn: 'Rast', notes: 'C - D - E½♭ - F - G - A - B½♭ - C', freqs: [261.63, 293.66, 320.24, 349.23, 392.0, 440.0, 479.82, 523.25], info: 'أم المقامات العربية — يتسم بالوقار والبهجة المتزنة.' },
  { nameAr: 'البياتي', nameEn: 'Bayati', notes: 'D - E½♭ - F - G - A - B♭ - C - D', freqs: [293.66, 320.24, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33], info: 'مقام شجي دافئ، أشهر مقامات الغناء الشرقي.' },
  { nameAr: 'الحجاز', nameEn: 'Hijaz', notes: 'D - E♭ - F# - G - A - B♭ - C - D', freqs: [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33], info: 'يمتاز بمسافة الثانية الزائدة بين E♭ و F#.' },
  { nameAr: 'النهاوند', nameEn: 'Nahawand', notes: 'C - D - E♭ - F - G - A♭ - B - C', freqs: [261.63, 293.66, 311.13, 349.23, 392.0, 415.3, 493.88, 523.25], info: 'قريب من السلم الصغير الهارموني، عاطفي ومعبر.' },
  { nameAr: 'الصبا', nameEn: 'Saba', notes: 'D - E½♭ - F - G♭ - A - B♭ - C - D', freqs: [293.66, 320.24, 349.23, 369.99, 440.0, 466.16, 523.25, 587.33], info: 'مقام عميق الشجن وتُعد الدرجة الرابعة المنخفضة علامته الفارقة.' },
  { nameAr: 'الكرد', nameEn: 'Kurd', notes: 'D - E♭ - F - G - A - B♭ - C - D', freqs: [293.66, 311.13, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33], info: 'ناعم وعصري ويكثر استخدامه في الأغاني الحديثة.' },
  { nameAr: 'العجم', nameEn: 'Ajam', notes: 'C - D - E - F - G - A - B - C', freqs: [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25], info: 'يقابل السلم الكبير الغربي (Major Scale).' },
  { nameAr: 'السيكاه', nameEn: 'Sikah', notes: 'E½♭ - F - G - A - B½♭ - C - D - E½♭', freqs: [320.24, 349.23, 392.0, 440.0, 479.82, 523.25, 587.33, 640.48], info: 'يرتكز على نغمة ربع تون مميزة ويمنح إحساسًا طربيًا أصيلًا.' },
];

const PIANO_KEYS = [
  { note: 'C4', label: 'Do', freq: 261.63, black: false },
  { note: 'C#4', label: '', freq: 277.18, black: true },
  { note: 'D4', label: 'Re', freq: 293.66, black: false },
  { note: 'D#4', label: '', freq: 311.13, black: true },
  { note: 'E4', label: 'Mi', freq: 329.63, black: false },
  { note: 'F4', label: 'Fa', freq: 349.23, black: false },
  { note: 'F#4', label: '', freq: 369.99, black: true },
  { note: 'G4', label: 'Sol', freq: 392.0, black: false },
  { note: 'G#4', label: '', freq: 415.3, black: true },
  { note: 'A4', label: 'La', freq: 440.0, black: false },
  { note: 'A#4', label: '', freq: 466.16, black: true },
  { note: 'B4', label: 'Si', freq: 493.88, black: false },
  { note: 'C5', label: 'Do', freq: 523.25, black: false },
];

function playTone(freq: number, duration = 0.55) {
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration + 0.02);
  setTimeout(() => ctx.close().catch(() => {}), (duration + 0.15) * 1000);
}

export function SpecializationsPage({
  language,
  faculties,
  initialFacultyId,
  onSelectAsMyFaculty,
  onAskAthar,
}: SpecializationsPageProps) {
  const isAr = language === 'ar';
  const [selectedId, setSelectedId] = useState<string | null>(initialFacultyId || null);
  const selected = faculties.find((f) => f.id === selectedId) || null;

  // Music Studio state
  const [musicOut, setMusicOut] = useState('');
  const [musicBusy, setMusicBusy] = useState(false);

  // CS Code Lab state
  const [codeLang, setCodeLang] = useState('javascript');
  const [code, setCode] = useState(`// Try a simple interactive HTML/JS or algorithm snippet\nfunction fibonacci(n) {\n  if (n <= 1) return n;\n  return fibonacci(n - 1) + fibonacci(n - 2);\n}\nconsole.log(fibonacci(7));`);
  const [codeOut, setCodeOut] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);

  const playMaqam = (freqs: number[]) => {
    freqs.forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.42), idx * 360);
    });
  };

  const handleMusicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMusicBusy(true);
    setMusicOut('');
    try {
      const b64 = await fileToBase64(file);
      const res = await api.musicAnalyze({
        base64Data: b64,
        mimeType: file.type || 'image/png',
        language,
      });
      setMusicOut(res.analysis);
    } catch (err) {
      setMusicOut(err instanceof Error ? err.message : String(err));
    } finally {
      setMusicBusy(false);
      e.target.value = '';
    }
  };

  const runCodeAssist = async (task: string) => {
    setCodeBusy(true);
    setCodeOut('');
    try {
      const res = await api.codeAssist({ code, lang: codeLang, task, language });
      setCodeOut(res.result);
    } catch (err) {
      setCodeOut(err instanceof Error ? err.message : String(err));
    } finally {
      setCodeBusy(false);
    }
  };

  const getIcon = (key: string) => {
    if (key === 'music') return Music2;
    if (key === 'code') return Code2;
    if (key === 'stethoscope') return Stethoscope;
    if (key === 'scale') return Scale;
    if (key === 'compass') return Compass;
    return BookOpen;
  };

  if (selected) {
    const Icon = getIcon(selected.iconKey);
    const isMusic = selected.id === 'music-education' || /موسيق|music/i.test(selected.nameAr + selected.nameEn);
    const isCS = selected.id === 'computer-science' || /حاسب|computer/i.test(selected.nameAr + selected.nameEn);
    const isMed = selected.id === 'medicine' || /طب|صيدل|medicine/i.test(selected.nameAr + selected.nameEn);

    return (
      <div className="space-y-5">
        <button onClick={() => setSelectedId(null)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5eead4] hover:underline cursor-pointer">
          {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          {isAr ? 'العودة لمركز التخصصات' : 'Back to Specializations'}
        </button>

        <div className="edrak-glass rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-[#14f1c6]/30 text-[#14f1c6]">
              <Icon className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{isAr ? selected.nameAr : selected.nameEn}</h1>
              <p className="text-sm text-slate-300 mt-1">{isAr ? selected.descriptionAr : selected.descriptionEn}</p>
            </div>
          </div>
          <button
            onClick={() => onSelectAsMyFaculty(selected)}
            className="edrak-btn-primary px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
          >
            {isAr ? 'اعتماد هذا التخصص لحسابي' : 'Set as My Faculty'}
          </button>
        </div>

        {isMed && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {isAr
                ? 'تنبيه تعليمي: جميع الشروحات والحالات الافتراضية داخل إدراك مخصصة للدراسة الأكاديمية فقط ولا تمثل تشخيصًا طبيًا شخصيًا أو بديلًا عن المختصين.'
                : 'Educational disclaimer: All content and virtual cases are strictly for academic learning, not personal medical diagnosis.'}
            </span>
          </div>
        )}

        {/* Specialized Music Studio */}
        {isMusic && (
          <div className="space-y-5">
            <div className="edrak-glass rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-base text-sky-300">{isAr ? 'لوحة البيانو التفاعلية' : 'Interactive Piano'}</h2>
                <label className="px-4 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/40 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {isAr ? 'تحليل نوتة موسيقية (صورة/صوت)' : 'Analyze Sheet / Audio'}
                  <input type="file" accept="image/*,audio/*" onChange={handleMusicUpload} className="hidden" />
                </label>
              </div>

              <div className="relative flex overflow-x-auto pb-2 select-none" dir="ltr">
                <div className="flex gap-1 mx-auto">
                  {PIANO_KEYS.filter((k) => !k.black).map((k) => (
                    <button
                      key={k.note}
                      type="button"
                      onClick={() => playTone(k.freq, 0.7)}
                      className="w-12 h-36 rounded-b-xl bg-white hover:bg-emerald-100 active:bg-[#14f1c6] text-slate-900 border border-slate-300 flex flex-col justify-end items-center pb-2 font-bold text-xs shadow-md transition cursor-pointer"
                    >
                      <span>{k.label}</span>
                      <span className="text-[10px] text-slate-500">{k.note}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 justify-center">
                {PIANO_KEYS.filter((k) => k.black).map((k) => (
                  <button
                    key={k.note}
                    type="button"
                    onClick={() => playTone(k.freq, 0.6)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-sky-900 border border-sky-400/40 text-xs font-mono text-sky-200 cursor-pointer"
                  >
                    {k.note}
                  </button>
                ))}
              </div>
            </div>

            <div className="edrak-glass rounded-2xl p-5 space-y-4">
              <h2 className="font-bold text-base text-[#5eead4]">{isAr ? 'مستكشف المقامات العربية (ربع تون حقيقي)' : 'Arabic Maqamat Explorer'}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {MAQAMAT.map((m) => (
                  <div key={m.nameEn} className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">{isAr ? m.nameAr : m.nameEn}</span>
                      <button onClick={() => playMaqam(m.freqs)} className="p-1.5 rounded-full bg-[#14f1c6]/20 text-[#14f1c6] hover:bg-[#14f1c6] hover:text-black transition cursor-pointer" title="Play Maqam">
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                    <div className="text-[10px] font-mono text-sky-300" dir="ltr">{m.notes}</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{m.info}</p>
                    <button onClick={() => onAskAthar(`اشرح لي مقام ${m.nameAr} بتفصيل أكاديمي مع الأجناس والقفلات وتمرين صولفيج.`)} className="text-[11px] font-semibold text-[#5eead4] hover:underline cursor-pointer">
                      {isAr ? 'شرح مع أثَر' : 'Study with ATHAR'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {(musicBusy || musicOut) && (
              <div className="edrak-glass rounded-2xl p-5 space-y-2 border-sky-400/30">
                <h3 className="font-bold text-sm text-sky-300 flex items-center gap-2">
                  {musicBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isAr ? 'نتيجة التحليل الموسيقي الذكي' : 'AI Music Analysis'}
                </h3>
                <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">{musicOut || (isAr ? 'جارٍ التحليل...' : 'Analyzing...')}</p>
              </div>
            )}
          </div>
        )}

        {/* Specialized CS Code Lab */}
        {isCS && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="edrak-glass rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm text-violet-300">{isAr ? 'مختبر الأكواد الذكي' : 'Smart Code Lab'}</h2>
                <select value={codeLang} onChange={(e) => setCodeLang(e.target.value)} className="bg-black/60 border border-white/10 rounded-lg px-2.5 py-1 text-xs outline-none">
                  <option value="javascript">JavaScript</option>
                  <option value="python">Python</option>
                  <option value="cpp">C++</option>
                  <option value="html">HTML / CSS</option>
                  <option value="sql">SQL</option>
                </select>
              </div>
              <textarea
                rows={10}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                dir="ltr"
                className="w-full bg-[#03070b] border border-violet-400/30 rounded-xl p-3 font-mono text-xs text-emerald-300 outline-none"
              />
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'explain', label: isAr ? 'شرح الكود' : 'Explain' },
                  { id: 'debug', label: isAr ? 'اكتشاف الأخطاء' : 'Debug' },
                  { id: 'optimize', label: isAr ? 'تحسين الأداء' : 'Optimize' },
                  { id: 'complexity', label: isAr ? 'تحليل Big-O' : 'Big-O' },
                ].map((act) => (
                  <button
                    key={act.id}
                    onClick={() => runCodeAssist(act.id)}
                    disabled={codeBusy}
                    className="px-3.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-xs font-semibold text-violet-200 cursor-pointer"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="edrak-glass rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-sm text-[#5eead4] flex items-center gap-2">
                {codeBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {isAr ? 'تحليل أثَر البرمجي' : 'ATHAR Code Analysis'}
              </h3>
              <div className="min-h-[240px] max-h-[380px] overflow-y-auto whitespace-pre-wrap text-xs text-slate-200 leading-relaxed">
                {codeOut || (isAr ? 'اختر أحد أزرار التحليل لفهم أو تصحيح أو تحسين الكود بأمان.' : 'Select an action above to analyze your code safely.')}
              </div>
            </div>
          </div>
        )}

        {/* Faculty Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm text-[#5eead4]">{isAr ? 'الأقسام والتخصصات' : 'Departments'}</h2>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {selected.departments.map((d) => <li key={d} className="p-2 rounded-lg bg-white/[0.03]">{d}</li>)}
            </ul>
          </div>

          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm text-emerald-300">{isAr ? 'المقررات المقترحة' : 'Core Courses'}</h2>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {selected.defaultCourses.map((c) => (
                <li key={c} className="p-2 rounded-lg bg-white/[0.03] flex justify-between items-center gap-2">
                  <span>{c}</span>
                  <button onClick={() => onAskAthar(`اشرح لي مقدمة شاملة في مادة "${c}".`)} className="text-[#14f1c6] hover:underline shrink-0 cursor-pointer">
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm text-amber-300">{isAr ? 'أدوات ومراجع متخصصة' : 'Tools & References'}</h2>
            {selected.tools.map((ft) => (
              <button key={ft.id} onClick={() => onAskAthar(ft.promptTemplate)} className="w-full text-start p-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 cursor-pointer">
                <div className="font-bold text-xs text-amber-200">{isAr ? ft.titleAr : ft.titleEn}</div>
                <div className="text-[11px] text-slate-300 mt-0.5">{isAr ? ft.descriptionAr : ft.descriptionEn}</div>
              </button>
            ))}
            <ul className="space-y-1 text-xs text-slate-400 pt-2">
              {selected.references.map((r) => <li key={r}>• {r}</li>)}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{isAr ? 'مركز التخصصات والكليات' : 'Specializations Hub'}</h1>
        <p className="text-xs text-slate-400 mt-1">{isAr ? 'استكشف جميع الكليات والأدوات المخصصة — قابلة للإضافة والتعديل من لوحة الإدارة.' : 'Explore every faculty hub and specialized interactive toolkit.'}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {faculties.map((fac) => {
          const Icon = getIcon(fac.iconKey);
          const accentBorder = {
            teal: 'border-[#14f1c6]/30 hover:border-[#14f1c6]/70',
            purple: 'border-violet-400/30 hover:border-violet-400/70',
            gold: 'border-amber-400/30 hover:border-amber-400/70',
            cyan: 'border-cyan-400/30 hover:border-cyan-400/70',
            emerald: 'border-emerald-400/30 hover:border-emerald-400/70',
            blue: 'border-sky-400/30 hover:border-sky-400/70',
          }[fac.accent];
          return (
            <button
              key={fac.id}
              onClick={() => setSelectedId(fac.id)}
              className={`edrak-glass edrak-glass-hover rounded-2xl p-5 text-start border ${accentBorder} flex flex-col justify-between gap-3 cursor-pointer`}
            >
              <div className="space-y-2">
                <Icon className="w-6 h-6 text-[#14f1c6]" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">{isAr ? fac.nameAr : fac.nameEn}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{isAr ? fac.descriptionAr : fac.descriptionEn}</p>
              </div>
              <div className="text-[11px] text-[#5eead4] font-semibold tabular-nums">
                {fac.departments.length} {isAr ? 'أقسام' : 'depts'} · {fac.defaultCourses.length} {isAr ? 'مقررات' : 'courses'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
