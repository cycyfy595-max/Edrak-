import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Square,
  Volume2,
  ScrollText,
  Keyboard,
  Send,
  AlertCircle,
  Maximize2,
  Minimize2,
  Sun,
  Moon,
  Sparkles,
  X,
  Pause,
  BookOpen,
  Upload,
  Loader2,
  CheckCircle2,
  Wand2,
} from 'lucide-react';
import { ATHARLogo } from '../components/BrandLogos';
import { InteractiveWhiteboard, type BoardTheme } from '../components/InteractiveWhiteboard';
import { ATHAR_VOICES } from '../data/facultiesCatalog';
import { api, fileToBase64 } from '../lib/api';
import type { Language, LibraryCategory, LibraryItem, UserProfile, WhiteboardCommand } from '../types/edrak';

interface LiveVoicePageProps {
  language: Language;
  profile: UserProfile;
  initialCommands?: WhiteboardCommand[];
  initialBookTitle?: string;
  initialBookContext?: string;
  savedBooks?: LibraryItem[];
  onSaveBook?: (item: {
    title: string;
    content: string;
    category: LibraryCategory;
    fileName?: string;
    mimeType?: string;
    fileSizeLabel?: string;
  }) => Promise<void>;
  onClose: () => void;
}

interface TranscriptEntry {
  id: string;
  role: 'user' | 'athar';
  text: string;
}

function pcmFloatToBase64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const count = Math.floor(bytes.byteLength / 2);
  const float32: Float32Array<ArrayBuffer> = new Float32Array(new ArrayBuffer(count * 4));
  for (let i = 0; i < count; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

export function LiveVoicePage({
  language,
  profile,
  initialCommands = [],
  initialBookTitle = '',
  initialBookContext = '',
  savedBooks = [],
  onSaveBook,
  onClose,
}: LiveVoicePageProps) {
  const isAr = language === 'ar';
  // Default: full-screen read-only paper whiteboard + tiny corner ATHAR orb
  const [viewMode, setViewMode] = useState<'board' | 'orb'>('board');
  const [boardTheme, setBoardTheme] = useState<BoardTheme>('paper');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'listening' | 'speaking' | 'error'>('idle');
  const [muted, setMuted] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [voice, setVoice] = useState(profile.voiceName || 'Kore');
  const [volume, setVolume] = useState(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [showBooks, setShowBooks] = useState(false);
  const [uploadingBook, setUploadingBook] = useState(false);
  const [activeBookTitle, setActiveBookTitle] = useState(initialBookTitle);
  const [activeBookContext, setActiveBookContext] = useState(initialBookContext);
  const [notice, setNotice] = useState('');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [lastCaption, setLastCaption] = useState('');
  const [textInput, setTextInput] = useState('');
  const [boardCmds, setBoardCmds] = useState<WhiteboardCommand[]>(initialCommands);
  const [syncingBoard, setSyncingBoard] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const bookFileRef = useRef<HTMLInputElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const inCtxRef = useRef<AudioContext | null>(null);
  const outCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const mutedRef = useRef(muted);
  const statusRef = useRef(status);
  const turnBufferRef = useRef<string>('');
  const turnHadToolDrawRef = useRef<boolean>(false);
  const syncTimerRef = useRef<number | null>(null);
  const lastTopicRef = useRef<string>(initialBookTitle);

  mutedRef.current = muted;
  statusRef.current = status;

  const isPaper = viewMode === 'board' && boardTheme === 'paper';
  const isActive = status === 'connecting' || status === 'listening' || status === 'speaking';

  const stopPlaybackQueue = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        /* noop */
      }
    });
    activeSourcesRef.current = [];
    if (outCtxRef.current) {
      nextStartTimeRef.current = outCtxRef.current.currentTime;
    }
  };

  const clearSyncTimer = () => {
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
  };

  const cleanup = () => {
    clearSyncTimer();
    stopPlaybackQueue();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    inCtxRef.current?.close().catch(() => {});
    inCtxRef.current = null;
    outCtxRef.current?.close().catch(() => {});
    outCtxRef.current = null;
    if (wsRef.current) {
      const s = wsRef.current;
      wsRef.current = null;
      s.onclose = null;
      s.close();
    }
  };

  useEffect(() => {
    return () => cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = volume;
  }, [volume]);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2800);
  };

  // Auto-open book explanation when launched with an initialBookContext from AtharPage
  const launchedBookRef = useRef(false);
  useEffect(() => {
    if (!launchedBookRef.current && initialBookContext && initialBookTitle) {
      launchedBookRef.current = true;
      const stamp = Date.now();
      const firstLines = initialBookContext
        .split('\n')
        .map((l) => l.replace(/^[#*\-\s]+/, '').trim())
        .filter((l) => l.length > 8)
        .slice(0, 4);
      if (initialCommands.length === 0) {
        setBoardCmds([
          { id: `bk_t_${stamp}`, type: 'title', content: initialBookTitle.slice(0, 64) },
          ...firstLines.map((line, i) => ({
            id: `bk_b_${stamp}_${i}`,
            type: 'bullet' as const,
            content: line.slice(0, 110),
          })),
        ]);
      }
      setLastCaption(
        isAr
          ? `تم تجهيز كتاب "${initialBookTitle}". اضغط على ابدأ الشرح الصوتي ليبدأ أثَر الشرح على السبورة!`
          : `Book "${initialBookTitle}" is ready. Tap Start Voice so ATHAR explains it on the board!`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dual-sync fallback: convert ATHAR's spoken transcript into whiteboard drawings whenever no tool call fired
  const flushTranscriptToBoard = async (force = false) => {
    clearSyncTimer();
    const chunk = turnBufferRef.current.trim();
    if (!chunk || chunk.length < 18) return;
    if (!force && turnHadToolDrawRef.current) {
      turnBufferRef.current = '';
      return;
    }
    turnBufferRef.current = '';
    setSyncingBoard(true);
    try {
      const res = await api.liveBoardSync({
        transcript: chunk,
        topic: lastTopicRef.current,
        language,
        facultyName: profile.facultyName || 'عام',
      });
      if (res.commands?.length) {
        setBoardCmds((prev) => [...prev, ...res.commands]);
      }
    } catch {
      // Non-fatal fallback
    } finally {
      setSyncingBoard(false);
    }
  };

  const startSession = async (initialPrompt?: string) => {
    cleanup();
    setErrorMsg('');
    setStatus('connecting');
    turnBufferRef.current = '';
    turnHadToolDrawRef.current = false;

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        voice,
        lang: language,
        faculty: profile.facultyName || 'عام',
        dept: profile.department || '',
        mode: 'tutor-whiteboard',
      });
      const ws = new WebSocket(`${protocol}//${window.location.host}/live?${params.toString()}`);
      wsRef.current = ws;

      const outCtx = new AudioContext({ sampleRate: 24000 });
      await outCtx.resume().catch(() => {});
      const gain = outCtx.createGain();
      gain.gain.value = volume;
      gain.connect(outCtx.destination);
      outCtxRef.current = outCtx;
      gainRef.current = gain;
      nextStartTimeRef.current = outCtx.currentTime;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        setMicAvailable(true);
        const inCtx = new AudioContext({ sampleRate: 16000 });
        await inCtx.resume().catch(() => {});
        inCtxRef.current = inCtx;
        const source = inCtx.createMediaStreamSource(stream);
        const processor = inCtx.createScriptProcessor(4096, 1, 1);
        source.connect(processor);
        processor.connect(inCtx.destination);
        processor.onaudioprocess = (e) => {
          if (mutedRef.current || ws.readyState !== WebSocket.OPEN) return;
          const b64 = pcmFloatToBase64(e.inputBuffer.getChannelData(0));
          ws.send(JSON.stringify({ type: 'audio', data: b64 }));
        };
      } catch {
        setMicAvailable(false);
        setMuted(true);
        setShowKeyboard(true);
        setErrorMsg(
          isAr
            ? 'الميكروفون غير متاح حاليًا — يمكنك الكتابة وسيرد أثَر بالصوت والسبورة معًا.'
            : 'Microphone unavailable — type below and ATHAR will respond with voice & whiteboard.'
        );
      }

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.type === 'ready') {
          setStatus('listening');
          if (initialPrompt && ws.readyState === WebSocket.OPEN) {
            lastTopicRef.current = initialPrompt;
            ws.send(JSON.stringify({ type: 'text', text: initialPrompt }));
            setTranscript((prev) => [...prev, { id: `ut_${Date.now()}`, role: 'user', text: initialPrompt }]);
          } else if (activeBookContext && activeBookTitle && ws.readyState === WebSocket.OPEN) {
            const bookIntro = isAr
              ? `سأرفق لك محتوى الكتاب/الملف "${activeBookTitle}". ابدأ شرحه لي صوتيًا وبالتزامن على السبورة البيضاء خطوة بخطوة، واسألني سؤال فهم في نهاية كل جزء:\n${activeBookContext.slice(0, 4500)}`
              : `Here is my saved book/document "${activeBookTitle}". Explain it interactively with voice while drawing key points step-by-step on the whiteboard:\n${activeBookContext.slice(0, 4500)}`;
            ws.send(JSON.stringify({ type: 'text', text: bookIntro }));
          }
        } else if (msg.type === 'audio' && msg.data && outCtxRef.current && gainRef.current) {
          if (outCtxRef.current.state === 'suspended') {
            outCtxRef.current.resume().catch(() => {});
          }
          setStatus('speaking');
          const pcm = base64PcmToFloat32(msg.data);
          const buffer = outCtxRef.current.createBuffer(1, pcm.length, 24000);
          buffer.copyToChannel(pcm, 0);
          const node = outCtxRef.current.createBufferSource();
          node.buffer = buffer;
          node.connect(gainRef.current);
          const now = outCtxRef.current.currentTime;
          const startAt = Math.max(now, nextStartTimeRef.current);
          node.start(startAt);
          nextStartTimeRef.current = startAt + buffer.duration;
          activeSourcesRef.current.push(node);
          node.onended = () => {
            activeSourcesRef.current = activeSourcesRef.current.filter((n) => n !== node);
            if (activeSourcesRef.current.length === 0 && wsRef.current?.readyState === WebSocket.OPEN) {
              setStatus('listening');
            }
          };
        } else if (msg.type === 'interrupted') {
          stopPlaybackQueue();
          setStatus('listening');
        } else if (msg.type === 'inputTranscript' && msg.text) {
          lastTopicRef.current = msg.text;
          setTranscript((prev) => [...prev, { id: `u_${Date.now()}_${Math.random()}`, role: 'user', text: msg.text }]);
        } else if (msg.type === 'outputTranscript' && msg.text) {
          setLastCaption(msg.text);
          setTranscript((prev) => [...prev, { id: `a_${Date.now()}_${Math.random()}`, role: 'athar', text: msg.text }]);
          turnBufferRef.current += ` ${msg.text}`;
          clearSyncTimer();
          syncTimerRef.current = window.setTimeout(() => {
            void flushTranscriptToBoard(false);
          }, 1800);
        } else if (msg.type === 'turnComplete') {
          void flushTranscriptToBoard(false);
          turnHadToolDrawRef.current = false;
        } else if (msg.type === 'whiteboard' && msg.command) {
          turnHadToolDrawRef.current = true;
          setBoardCmds((prev) => [...prev, msg.command]);
        } else if (msg.type === 'error') {
          setErrorMsg(msg.message || (isAr ? 'حدث خطأ في الاتصال الصوتي.' : 'Live voice connection error.'));
          setStatus('error');
        } else if (msg.type === 'closed') {
          setStatus('idle');
        }
      };

      ws.onerror = () => {
        setErrorMsg(isAr ? 'تعذر الاتصال بخدمة الصوت المباشر.' : 'Failed to connect to live voice server.');
        setStatus('error');
      };
      ws.onclose = () => {
        if (statusRef.current !== 'error') {
          setStatus('idle');
        }
      };
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setStatus('error');
      cleanup();
    }
  };

  const endSessionAndStay = () => {
    cleanup();
    setStatus('idle');
    setLastCaption('');
  };

  const endAndClose = () => {
    cleanup();
    onClose();
  };

  const handleInterrupt = () => {
    stopPlaybackQueue();
    setStatus('listening');
  };

  const sendTextToLive = (custom?: string) => {
    const t = (custom ?? textInput).trim();
    if (!t) return;
    lastTopicRef.current = t;
    turnHadToolDrawRef.current = false;
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      void startSession(t);
      setTextInput('');
      return;
    }
    wsRef.current.send(JSON.stringify({ type: 'text', text: t }));
    setTranscript((prev) => [...prev, { id: `ut_${Date.now()}`, role: 'user', text: t }]);
    setTextInput('');
  };

  const explainBookNow = (title: string, content: string, keyPoints?: string[]) => {
    const stamp = Date.now();
    setActiveBookTitle(title);
    setActiveBookContext(content);
    setShowBooks(false);
    lastTopicRef.current = title;

    const bullets = (keyPoints && keyPoints.length > 0
      ? keyPoints
      : content
          .split('\n')
          .map((l) => l.replace(/^[#*\-\s]+/, '').trim())
          .filter((l) => l.length > 10)
    ).slice(0, 5);

    const cmds: WhiteboardCommand[] = [
      { id: `book_t_${stamp}`, type: 'title', content: title.slice(0, 68) },
      ...bullets.map((b, i) => ({
        id: `book_b_${stamp}_${i}`,
        type: 'bullet' as const,
        content: b.slice(0, 115),
      })),
    ];
    setBoardCmds(cmds);
    setViewMode('board');
    sendTextToLive(
      isAr
        ? `اشرح لي محتوى "${title}" صوتيًا بالتزامن مع الرسم والكتابة على السبورة خطوة بخطوة، واسألني سؤال فهم بعد كل جزء:\n${content.slice(0, 4200)}`
        : `Explain "${title}" interactively with voice and step-by-step whiteboard drawings:\n${content.slice(0, 4200)}`
    );
  };

  const handleBookUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg(isAr ? 'الحد الأقصى لحجم الكتاب أو الصورة 12 ميجابايت.' : 'Max file size is 12MB.');
      return;
    }
    setUploadingBook(true);
    setErrorMsg('');
    try {
      const isText = file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name);
      const isImg = file.type.startsWith('image/');
      const textContent = isText ? await file.text() : '';
      const base64Data = !isText ? await fileToBase64(file) : '';
      const res = await api.analyzeFile({
        fileName: file.name,
        mimeType: file.type || 'text/plain',
        base64Data,
        textContent,
        task: 'explain',
        language,
        facultyName: profile.facultyName || 'عام',
      });
      const extracted = (res.extractedText || textContent || res.summary || '').slice(0, 18000);
      const category: LibraryCategory = isImg ? 'image' : file.type === 'application/pdf' ? 'book' : 'pdf';
      const sizeLabel = file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

      if (onSaveBook && extracted) {
        await onSaveBook({
          title: file.name,
          content: `${res.summary}\n\n${extracted}`.slice(0, 18000),
          category,
          fileName: file.name,
          mimeType: file.type || 'text/plain',
          fileSizeLabel: sizeLabel,
        }).catch(() => {});
      }

      showToast(isAr ? 'تم حفظ الكتاب/الصورة في مكتبتك وجارٍ الشرح على السبورة!' : 'Saved to your library & ready on the board!');
      explainBookNow(file.name, `${res.summary}\n\n${extracted}`, res.keyPoints);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setUploadingBook(false);
      e.target.value = '';
    }
  };

  const loadInstantDemo = (kind: 'pythagoras' | 'cell' | 'pie' | 'music') => {
    const stamp = Date.now();
    if (kind === 'pythagoras') {
      const demo: WhiteboardCommand[] = [
        { id: `d1_${stamp}`, type: 'title', content: isAr ? 'نظرية فيثاغورس (المثلث القائم)' : 'Pythagorean Theorem' },
        { id: `d2_${stamp}`, type: 'equation', content: 'a² + b² = c²' },
        { id: `d3_${stamp}`, type: 'bullet', content: isAr ? 'الوتر c هو أطول ضلع ويقابل الزاوية القائمة' : 'Hypotenuse c is opposite the right angle' },
        { id: `d4_${stamp}`, type: 'bullet', content: isAr ? 'مثال: إذا كان a=3 و b=4 فإن c=5' : 'Example: if a=3, b=4 then c=5' },
        { id: `d5_${stamp}`, type: 'triangle', content: isAr ? 'مثلث قائم: 3, 4, 5' : 'Right Triangle: 3, 4, 5' },
      ];
      setBoardCmds(demo);
      sendTextToLive(
        isAr
          ? 'اشرح لي نظرية فيثاغورس بإيجاز بالتزامن مع المثلث والمعادلة المرسومين على السبورة.'
          : 'Briefly explain the Pythagorean theorem matching the triangle and equation on the board.'
      );
    } else if (kind === 'cell') {
      const demo: WhiteboardCommand[] = [
        { id: `c1_${stamp}`, type: 'title', content: isAr ? 'تركيب الخلية الحيوانية' : 'Animal Cell Structure' },
        { id: `c2_${stamp}`, type: 'cell', content: isAr ? 'مخطط الخلية الحيوانية' : 'Animal Cell Diagram' },
        { id: `c3_${stamp}`, type: 'table', content: isAr ? 'العضية | الوظيفة الأساسية; النواة | تخزين DNA وتنظيم الخلية; الميتوكوندريا | إنتاج الطاقة ATP; الغشاء الخلوي | حماية وتنظيم المرور' : 'Organelle | Function; Nucleus | Stores DNA; Mitochondria | Produces ATP; Membrane | Controls transport' },
      ];
      setBoardCmds(demo);
      sendTextToLive(
        isAr
          ? 'اشرح لي وظيفة النواة والميتوكوندريا والغشاء الخلوي بإيجاز مع الرسم على السبورة.'
          : 'Briefly explain the nucleus, mitochondria, and membrane shown on the board.'
      );
    } else if (kind === 'pie') {
      const demo: WhiteboardCommand[] = [
        { id: `p1_${stamp}`, type: 'title', content: isAr ? 'تحليل توزيع مصادر التعلم' : 'Learning Sources Analysis' },
        { id: `p2_${stamp}`, type: 'pie', content: isAr ? 'فيديو:50,ملخصات:35,كتب:15' : 'Video:50,Notes:35,Books:15' },
        { id: `p3_${stamp}`, type: 'equation', content: '(35 / 100) × 100% = 35%' },
        { id: `p4_${stamp}`, type: 'bullet', content: isAr ? 'المجموع الكلي للنسب يساوي 100% دائمًا' : 'Total percentages always equal 100%' },
      ];
      setBoardCmds(demo);
      sendTextToLive(
        isAr
          ? 'اشرح لي كيفية قراءة الرسم الدائري وحساب النسب المئوية من البيانات على السبورة.'
          : 'Explain how to read this pie chart and calculate percentages from the data on the board.'
      );
    } else {
      const demo: WhiteboardCommand[] = [
        { id: `m1_${stamp}`, type: 'title', content: isAr ? 'سلم دو الكبير (C Major)' : 'C Major Scale' },
        { id: `m2_${stamp}`, type: 'staff', content: isAr ? 'المدرج الموسيقي — دو ري مي فا صول لا سي دو' : 'C - D - E - F - G - A - B - C' },
        { id: `m3_${stamp}`, type: 'bullet', content: isAr ? 'البُعد: 1 - 1 - ½ - 1 - 1 - 1 - ½' : 'Intervals: W - W - H - W - W - W - H' },
      ];
      setBoardCmds(demo);
      sendTextToLive(
        isAr
          ? 'اشرح لي سلم دو الكبير وأبعاده الموسيقية مع المدرج المرسوم على السبورة.'
          : 'Explain the C major scale and its intervals matching the staff on the board.'
      );
    }
  };

  const statusLabel = {
    idle: isAr ? 'جاهز للبدء' : 'Ready',
    connecting: isAr ? 'جارٍ الاتصال...' : 'Connecting...',
    listening: isAr ? 'أستمع لك' : 'Listening',
    speaking: isAr ? 'يتحدث الآن' : 'Speaking',
    error: isAr ? 'خطأ' : 'Error',
  }[status];

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden flex flex-col ${
        isPaper ? 'bg-[#fbfcfd] text-slate-900' : 'bg-[#03070b] text-white'
      }`}
    >
      {/* Hidden Book / Image File Picker */}
      <input
        ref={bookFileRef}
        type="file"
        accept=".pdf,.txt,.md,.csv,.json,image/*"
        onChange={handleBookUpload}
        className="hidden"
      />

      {/* Top Floating Controls — Mobile-First Single Line */}
      <div
        className={`relative z-20 px-2.5 sm:px-3 py-2 flex items-center justify-between gap-1.5 border-b shrink-0 backdrop-blur-md ${
          isPaper ? 'bg-white/95 border-slate-200' : 'bg-black/60 border-white/10'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              status === 'speaking'
                ? 'bg-teal-500 animate-pulse'
                : status === 'listening'
                  ? 'bg-sky-500 animate-pulse'
                  : status === 'connecting'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-slate-400'
            }`}
          />
          <span className="text-xs font-bold truncate">
            {activeBookTitle
              ? activeBookTitle
              : isAr
                ? 'سبورة أثَر التفاعلية'
                : 'ATHAR Live Board'}
          </span>
          {syncingBoard && (
            <span className="hidden sm:inline text-[11px] font-semibold text-teal-600 dark:text-[#14f1c6] animate-pulse shrink-0">
              {isAr ? '· يكتب...' : '· drawing...'}
            </span>
          )}
        </div>

        {/* Desktop quick demo chips */}
        <div className="hidden lg:flex items-center gap-1.5">
          {[
            { id: 'pythagoras' as const, ar: 'فيثاغورس', en: 'Pythagoras' },
            { id: 'cell' as const, ar: 'الخلية', en: 'Cell' },
            { id: 'pie' as const, ar: 'إحصاء', en: 'Pie' },
            { id: 'music' as const, ar: 'مدرج موسيقي', en: 'Staff' },
          ].map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => loadInstantDemo(d.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                isPaper
                  ? 'bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-700 border border-slate-200'
                  : 'bg-white/5 hover:bg-emerald-500/20 text-slate-200 border border-white/10'
              }`}
            >
              <Sparkles className="w-3 h-3 text-teal-500" />
              {isAr ? d.ar : d.en}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Upload Book / Image */}
          <button
            type="button"
            onClick={() => bookFileRef.current?.click()}
            disabled={uploadingBook}
            title={isAr ? 'رفع كتاب أو صورة للشرح والحفظ' : 'Upload book or image'}
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
              isPaper
                ? 'bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100'
                : 'bg-emerald-500/15 border-emerald-400/35 text-[#5eead4]'
            }`}
          >
            {uploadingBook ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isAr ? 'رفع كتاب/صورة' : 'Upload'}</span>
          </button>

          {/* Saved Books Picker */}
          <button
            type="button"
            onClick={() => {
              setShowBooks((v) => !v);
              setShowTranscript(false);
            }}
            title={isAr ? 'كتبي المحفوظة' : 'Saved Books'}
            className={`p-1.5 rounded-lg border cursor-pointer relative ${
              showBooks
                ? 'bg-violet-500/20 border-violet-400/50 text-violet-600 dark:text-violet-300'
                : isPaper
                  ? 'bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            {savedBooks.length > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-violet-500 text-white text-[9px] font-bold flex items-center justify-center">
                {savedBooks.length > 9 ? '9+' : savedBooks.length}
              </span>
            )}
          </button>

          <select
            value={voice}
            onChange={(e) => setVoice(e.target.value)}
            disabled={isActive}
            className={`hidden sm:block rounded-lg px-2 py-1 text-xs outline-none border disabled:opacity-50 ${
              isPaper ? 'bg-slate-100 border-slate-200 text-slate-800' : 'bg-white/5 border-white/10 text-white'
            }`}
          >
            {ATHAR_VOICES.map((v) => (
              <option key={v.id} value={v.id} className={isPaper ? 'bg-white text-slate-900' : 'bg-slate-900 text-white'}>
                {isAr ? v.labelAr : v.labelEn}
              </option>
            ))}
          </select>

          {viewMode === 'board' && (
            <button
              type="button"
              onClick={() => setBoardTheme((t) => (t === 'paper' ? 'dark' : 'paper'))}
              title={isPaper ? (isAr ? 'سبورة داكنة' : 'Dark board') : (isAr ? 'سبورة بيضاء' : 'White board')}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                isPaper ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-amber-300'
              }`}
            >
              {isPaper ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'board' ? 'orb' : 'board'))}
            title={viewMode === 'board' ? (isAr ? 'وضع الدائرة المركزية' : 'Center Orb View') : (isAr ? 'عرض السبورة الكاملة' : 'Full-Screen Board')}
            className={`hidden sm:inline-flex p-1.5 rounded-lg border cursor-pointer ${
              isPaper ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-[#5eead4]'
            }`}
          >
            {viewMode === 'board' ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowTranscript((v) => !v);
              setShowBooks(false);
            }}
            className={`p-1.5 rounded-lg border cursor-pointer ${
              showTranscript
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-600 dark:text-amber-300'
                : isPaper
                  ? 'bg-slate-100 border-slate-200 text-slate-700'
                  : 'bg-white/5 border-white/10 text-slate-300'
            }`}
            title={isAr ? 'النص المكتوب' : 'Transcript'}
          >
            <ScrollText className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={endAndClose}
            className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] sm:text-xs font-bold cursor-pointer"
            title={isAr ? 'إغلاق والعودة' : 'Exit'}
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAr ? 'إنهاء وإغلاق' : 'End'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Scrollable Quick Topics Strip */}
      <div
        className={`lg:hidden relative z-10 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto border-b shrink-0 ${
          isPaper ? 'bg-slate-50 border-slate-200' : 'bg-[#060d14] border-white/10'
        }`}
      >
        {[
          { id: 'pythagoras' as const, ar: 'فيثاغورس', en: 'Pythagoras' },
          { id: 'cell' as const, ar: 'الخلية', en: 'Cell' },
          { id: 'pie' as const, ar: 'إحصاء دائري', en: 'Pie Chart' },
          { id: 'music' as const, ar: 'مدرج موسيقي', en: 'Music Staff' },
        ].map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => loadInstantDemo(d.id)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border ${
              isPaper
                ? 'bg-white text-slate-700 border-slate-200'
                : 'bg-white/5 text-slate-200 border-white/10'
            }`}
          >
            <Sparkles className="w-3 h-3 text-teal-500" />
            {isAr ? d.ar : d.en}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setViewMode((m) => (m === 'board' ? 'orb' : 'board'))}
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
            isPaper ? 'bg-teal-50 text-teal-700 border-teal-200' : 'bg-cyan-500/15 text-cyan-200 border-cyan-400/30'
          }`}
        >
          {viewMode === 'board' ? (isAr ? 'وضع الدائرة' : 'Orb Mode') : (isAr ? 'السبورة' : 'Board')}
        </button>
        {syncingBoard || turnBufferRef.current.length > 18 ? (
          <button
            type="button"
            onClick={() => void flushTranscriptToBoard(true)}
            className="px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 bg-teal-500 text-slate-950 inline-flex items-center gap-1 cursor-pointer"
          >
            <Wand2 className="w-3 h-3" />
            {isAr ? 'ارسم الآن' : 'Draw Now'}
          </button>
        ) : null}
      </div>

      {/* Main Canvas Area */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {viewMode === 'board' ? (
          <div className="flex-1 min-w-0 h-full relative">
            <InteractiveWhiteboard
              language={language}
              commands={boardCmds}
              fullScreen
              themeOverride={boardTheme}
              onThemeChange={setBoardTheme}
              onClearCommands={() => setBoardCmds([])}
            />
          </div>
        ) : (
          /* Minimal Center Voice Orb Mode (Screenshot 2) */
          <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.18),rgba(3,7,11,0.98)_60%)]">
            <button
              type="button"
              onClick={() => (!isActive ? startSession() : handleInterrupt())}
              className="cursor-pointer focus:outline-none"
            >
              <div
                className={`w-52 h-52 rounded-full flex items-center justify-center border border-cyan-300/35 transition-all duration-300 ${
                  status === 'speaking'
                    ? 'shadow-[0_0_110px_rgba(34,211,238,0.55)] scale-105'
                    : status === 'listening'
                      ? 'shadow-[0_0_75px_rgba(20,241,198,0.35)]'
                      : 'shadow-[0_0_45px_rgba(34,211,238,0.2)]'
                }`}
              >
                <ATHARLogo
                  size={168}
                  state={status === 'speaking' ? 'speaking' : status === 'listening' ? 'listening' : status === 'connecting' ? 'thinking' : 'idle'}
                />
              </div>
            </button>
            <div className="text-center max-w-xl space-y-2">
              <p className="text-sm font-semibold text-cyan-300">{statusLabel}</p>
              <p className="text-base text-slate-200 leading-relaxed min-h-[3rem]">
                {lastCaption || (isAr ? 'اضغط على الدائرة لبدء التحدث مع أثَر مباشرة.' : 'Tap the orb to start speaking with ATHAR.')}
              </p>
            </div>
            {isActive && (
              <button
                type="button"
                onClick={handleInterrupt}
                className="px-5 py-2 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                {isAr ? 'مقاطعة / إيقاف مؤقت' : 'Interrupt'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className="text-xs text-[#5eead4] hover:underline cursor-pointer"
            >
              {isAr ? 'العودة لعرض السبورة كاملة الشاشة' : 'Return to full-screen whiteboard'}
            </button>
          </div>
        )}

        {/* Saved Books Drawer */}
        {showBooks && (
          <div
            className={`fixed sm:static inset-y-12 sm:inset-auto end-0 w-[85vw] max-w-xs sm:w-80 border-s flex flex-col shrink-0 z-30 shadow-2xl sm:shadow-none ${
              isPaper ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#07111a] border-white/10 text-white'
            }`}
          >
            <div className={`px-3 py-2.5 border-b flex items-center justify-between ${isPaper ? 'border-slate-200' : 'border-white/10'}`}>
              <h3 className="text-xs font-bold flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-violet-500" />
                {isAr ? 'كتبي وملفاتي المحفوظة' : 'Saved Books & Files'}
              </h3>
              <button type="button" onClick={() => setShowBooks(false)} className="cursor-pointer p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2.5 border-b border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => bookFileRef.current?.click()}
                disabled={uploadingBook}
                className="w-full py-2 px-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {uploadingBook ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {isAr ? 'رفع كتاب PDF أو صورة جديدة' : 'Upload New Book / Image'}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {savedBooks.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  {isAr
                    ? 'لا توجد كتب محفوظة بعد. ارفع كتابًا أو صورة محاضرة وسيحفظها أثَر هنا تلقائيًا!'
                    : 'No saved books yet. Upload a book or image and ATHAR will keep it here automatically!'}
                </p>
              ) : (
                savedBooks.map((bk) => (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => explainBookNow(bk.title, bk.contentPreview || bk.title)}
                    className={`w-full text-start p-2.5 rounded-xl border transition cursor-pointer ${
                      isPaper
                        ? 'bg-slate-50 hover:bg-teal-50 border-slate-200 hover:border-teal-300'
                        : 'bg-white/5 hover:bg-emerald-500/15 border-white/10'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">{bk.title}</div>
                    <div className="text-[10px] opacity-65 mt-0.5 flex items-center justify-between gap-2">
                      <span>{bk.category}</span>
                      <span>{bk.fileSizeLabel || (isAr ? 'اضغط للشرح على السبورة' : 'Tap to explain')}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* Optional Transcript Drawer */}
        {showTranscript && (
          <div
            className={`fixed sm:static inset-y-12 sm:inset-auto end-0 w-[85vw] max-w-xs sm:w-80 border-s flex flex-col shrink-0 z-30 shadow-2xl sm:shadow-none ${
              isPaper ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#07111a] border-white/10 text-white'
            }`}
          >
            <div className={`px-3 py-2.5 border-b flex items-center justify-between ${isPaper ? 'border-slate-200' : 'border-white/10'}`}>
              <h3 className="text-xs font-bold">{isAr ? 'نص المحادثة' : 'Live Transcript'}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTranscript([])}
                  className="text-[11px] text-slate-500 hover:text-red-500 cursor-pointer"
                >
                  {isAr ? 'مسح' : 'Clear'}
                </button>
                <button type="button" onClick={() => setShowTranscript(false)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {transcript.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {isAr ? 'سيظهر نص الحوار هنا فور بدء الكلام.' : 'Transcript will appear once speaking begins.'}
                </p>
              ) : (
                transcript.map((item) => (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-xl text-xs leading-relaxed ${
                      item.role === 'user'
                        ? isPaper
                          ? 'bg-teal-50 text-teal-900 border border-teal-100'
                          : 'bg-emerald-500/15 text-emerald-100'
                        : isPaper
                          ? 'bg-slate-100 text-slate-800'
                          : 'bg-white/5 text-slate-200'
                    }`}
                  >
                    <div className="font-bold text-[10px] mb-1 opacity-65">
                      {item.role === 'user' ? (isAr ? 'أنت' : 'You') : (isAr ? 'أثَر' : 'ATHAR')}
                    </div>
                    {item.text}
                  </div>
                ))
              )}
            </div>
            <div className={`px-3 py-2 border-t flex items-center gap-2 ${isPaper ? 'border-slate-200' : 'border-white/10'}`}>
              <Volume2 className="w-3.5 h-3.5 text-slate-500" />
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="flex-1 accent-teal-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Inline error / notice toasts */}
      {errorMsg && (
        <div className="fixed top-20 sm:top-14 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-md flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold shadow-xl">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {notice && (
        <div className="fixed top-20 sm:top-14 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-md flex items-center gap-2 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold shadow-xl">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="flex-1">{notice}</span>
        </div>
      )}

      {/* Compact Floating Keyboard Input (toggled by keyboard icon) */}
      {showKeyboard && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-lg flex items-center gap-2 p-2 rounded-full bg-slate-900/95 text-white border border-teal-400/40 shadow-2xl backdrop-blur-md">
          <input
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendTextToLive()}
            placeholder={isAr ? 'اكتب سؤالًا ليشرحه أثَر بالصوت والسبورة...' : 'Ask ATHAR to explain & draw...'}
            className="flex-1 bg-transparent px-3 text-xs outline-none placeholder:text-slate-400"
            autoFocus
          />
          <button
            type="button"
            onClick={() => sendTextToLive()}
            className="p-2 rounded-full bg-[#14f1c6] text-slate-950 cursor-pointer shrink-0"
            title={isAr ? 'إرسال' : 'Send'}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Tiny Floating Corner ATHAR Orb + Pause/Caption */}
      <div className="fixed bottom-3 sm:bottom-4 start-3 sm:start-4 z-30 flex items-end gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => (!isActive ? startSession() : handleInterrupt())}
          title={statusLabel}
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center bg-slate-950 border-2 transition-all cursor-pointer shadow-2xl shrink-0 ${
            status === 'speaking'
              ? 'border-[#14f1c6] shadow-[0_0_28px_rgba(20,241,198,0.65)] scale-105'
              : status === 'listening'
                ? 'border-sky-400 shadow-[0_0_22px_rgba(56,189,248,0.5)]'
                : 'border-teal-500/60 shadow-[0_8px_24px_rgba(0,0,0,0.35)]'
          }`}
        >
          <ATHARLogo
            size={38}
            state={status === 'speaking' ? 'speaking' : status === 'listening' ? 'listening' : status === 'connecting' ? 'thinking' : 'idle'}
          />
        </button>

        {isActive && (
          <div className="flex items-center gap-1 mb-1 sm:mb-2">
            <button
              type="button"
              onClick={handleInterrupt}
              title={isAr ? 'إيقاف مؤقت / مقاطعة' : 'Pause / Interrupt'}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/20 text-slate-800 dark:text-white flex items-center justify-center shadow-lg cursor-pointer hover:scale-105 transition"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              disabled={!micAvailable}
              title={muted ? (isAr ? 'تشغيل المايك' : 'Unmute') : (isAr ? 'كتم المايك' : 'Mute')}
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border flex items-center justify-center shadow-lg cursor-pointer disabled:opacity-50 ${
                muted
                  ? 'bg-amber-500 border-amber-400 text-slate-950'
                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-white/20 text-slate-800 dark:text-white'
              }`}
            >
              {muted ? <MicOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
          </div>
        )}

        {lastCaption && viewMode === 'board' && (
          <div
            className="hidden md:block mb-2 max-w-xs px-3 py-1.5 rounded-2xl bg-slate-900/85 text-white text-[11px] leading-snug backdrop-blur-md shadow-lg line-clamp-2 cursor-pointer"
            onClick={() => setShowTranscript(true)}
          >
            {lastCaption}
          </div>
        )}
      </div>

      {/* Bottom Opposite Corner Dock: Keyboard + Mic/Start + Prominent End Conversation */}
      <div className="fixed bottom-3 sm:bottom-4 end-3 sm:end-4 z-30 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setShowKeyboard((v) => !v)}
          title={isAr ? 'الكتابة' : 'Type question'}
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border flex items-center justify-center shadow-xl cursor-pointer transition ${
            showKeyboard
              ? 'bg-teal-500 border-teal-400 text-slate-950'
              : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
          }`}
        >
          <Keyboard className="w-4 h-4" />
        </button>

        {!isActive ? (
          <button
            type="button"
            onClick={() => startSession()}
            className="h-10 sm:h-11 px-3 sm:px-4 rounded-full bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-[11px] sm:text-xs flex items-center gap-1.5 shadow-[0_0_24px_rgba(20,184,166,0.45)] cursor-pointer"
          >
            <Mic className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'ابدأ الصوت' : 'Start'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={endSessionAndStay}
            className="h-10 sm:h-11 px-3 sm:px-4 rounded-full bg-red-600 hover:bg-red-500 text-white font-bold text-[11px] sm:text-xs flex items-center gap-1.5 shadow-xl cursor-pointer"
          >
            <PhoneOff className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'إنهاء المحادثة' : 'End'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
