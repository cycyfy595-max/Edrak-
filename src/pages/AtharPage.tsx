import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Mic,
  MicOff,
  Paperclip,
  Volume2,
  Brain,
  Trash2,
  PenTool,
  FileText,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  PhoneOff,
  Square,
  Plus,
  Search,
  Pin,
  Pencil,
  Copy,
  Check,
  RotateCcw,
  BookmarkPlus,
  ThumbsUp,
  ThumbsDown,
  Globe,
  Sparkles,
  PanelLeft,
  MessageSquare,
  SplitSquareHorizontal,
  ExternalLink,
  Upload,
  BookOpen,
} from 'lucide-react';
import { ATHARLogo } from '../components/BrandLogos';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { api, fileToBase64 } from '../lib/api';
import {
  createAtharSession,
  deleteAtharSession,
  listAtharMessages,
  listAtharSessions,
  saveAtharMessage,
  updateAtharMessageFeedback,
  updateAtharSession,
} from '../lib/db';
import type {
  AtharMemory,
  AtharRole,
  AtharSession,
  ChatMessage,
  Course,
  ExplanationStyle,
  Faculty,
  Language,
  LibraryCategory,
  LibraryItem,
  UserProfile,
  WhiteboardCommand,
} from '../types/edrak';

interface AtharPageProps {
  uid: string;
  language: Language;
  profile: UserProfile;
  faculty?: Faculty;
  courses: Course[];
  savedBooks?: LibraryItem[];
  memory: AtharMemory | null;
  initialPrompt?: string;
  initialFileText?: string;
  initialFileName?: string;
  initialView?: 'chat' | 'pdf';
  onUpdateMemory: (next: Omit<AtharMemory, 'ownerId' | 'updatedAt'>) => Promise<void>;
  onClearMemory: () => Promise<void>;
  onOpenVoice: (commands?: WhiteboardCommand[], book?: { title: string; content: string }) => void;
  welcomeText?: string;
  extraInstruction?: string;
  onSaveToLibrary?: (item: {
    title: string;
    content: string;
    category: string;
    kind?: LibraryCategory;
    fileName?: string;
    mimeType?: string;
    fileSizeLabel?: string;
  }) => Promise<void>;
}

const ROLES: Array<{ id: AtharRole; ar: string; en: string }> = [
  { id: 'tutor', ar: 'مدرس', en: 'Tutor' },
  { id: 'assistant', ar: 'مساعد', en: 'Assistant' },
  { id: 'examiner', ar: 'ممتحن', en: 'Examiner' },
  { id: 'reviewer', ar: 'مراجع', en: 'Reviewer' },
  { id: 'analyst', ar: 'محلل', en: 'Analyst' },
  { id: 'coach', ar: 'مدرب', en: 'Coach' },
  { id: 'translator', ar: 'مترجم', en: 'Translator' },
  { id: 'planner', ar: 'منظم', en: 'Planner' },
  { id: 'researcher', ar: 'باحث', en: 'Researcher' },
];

const STYLES: Array<{ id: ExplanationStyle; ar: string; en: string }> = [
  { id: 'simple', ar: 'مبسط', en: 'Simple' },
  { id: 'academic', ar: 'أكاديمي مفصل', en: 'Academic' },
  { id: 'quick', ar: 'مراجعة سريعة', en: 'Quick Review' },
  { id: 'step-by-step', ar: 'خطوة بخطوة', en: 'Step by Step' },
  { id: 'examples', ar: 'بالأمثلة', en: 'Examples' },
  { id: 'voice-whiteboard', ar: 'شرح + سبورة', en: 'Explain + Board' },
  { id: 'file-based', ar: 'من الملف المرفوع', en: 'File Grounded' },
];

export function AtharPage({
  uid,
  language,
  profile,
  faculty,
  courses,
  savedBooks = [],
  memory,
  initialPrompt,
  initialFileText,
  initialFileName,
  initialView = 'chat',
  onUpdateMemory,
  onClearMemory,
  onOpenVoice,
  welcomeText,
  extraInstruction,
  onSaveToLibrary,
}: AtharPageProps) {
  const isAr = language === 'ar';
  const [viewMode, setViewMode] = useState<'chat' | 'pdf'>(initialFileText ? 'pdf' : initialView);
  const [mobilePdfTab, setMobilePdfTab] = useState<'doc' | 'chat'>(initialFileText ? 'chat' : 'doc');
  // Closed by default on mobile so chat fills the screen cleanly
  const [sidebarOpen, setSidebarOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true));
  const [showSavedPicker, setShowSavedPicker] = useState(false);
  const [sessions, setSessions] = useState<AtharSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessionSearch, setSessionSearch] = useState('');
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [role, setRole] = useState<AtharRole>('tutor');
  const [style, setStyle] = useState<ExplanationStyle>('step-by-step');
  const [courseTitle, setCourseTitle] = useState(courses[0]?.title || '');
  const [showMemory, setShowMemory] = useState(false);
  const [showConfig, setShowConfig] = useState(false);

  const [useWebSearch, setUseWebSearch] = useState(false);
  const [deepMode, setDeepMode] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [aiOnline, setAiOnline] = useState<boolean | null>(null);

  const [input, setInput] = useState(initialPrompt || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [attachedName, setAttachedName] = useState(initialFileName || '');
  const [attachedText, setAttachedText] = useState(initialFileText || '');
  const [attachedPreviewUrl, setAttachedPreviewUrl] = useState<string>('');
  const [attachedMime, setAttachedMime] = useState<string>('');
  const [attachedImageBase64, setAttachedImageBase64] = useState<string>('');

  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const endRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    api.aiStatus().then((res) => setAiOnline(res.configured)).catch(() => setAiOnline(false));
  }, []);

  // Load Firestore conversation history
  useEffect(() => {
    let active = true;
    setLoadingSessions(true);
    listAtharSessions(uid)
      .then(async (list) => {
        if (!active) return;
        setSessions(list);
        if (list.length > 0 && !initialPrompt && !initialFileText) {
          const first = list[0];
          setActiveSessionId(first.id);
          setLoadingMsgs(true);
          const msgs = await listAtharMessages(uid, first.id).catch(() => []);
          if (active) {
            setMessages(msgs);
            setLoadingMsgs(false);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSessions(false);
      });
    return () => {
      active = false;
    };
  }, [uid, initialPrompt, initialFileText]);

  useEffect(() => {
    return () => {
      if (attachedPreviewUrl) URL.revokeObjectURL(attachedPreviewUrl);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
        mediaRecRef.current.stop();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  };

  const filteredSessions = useMemo(() => {
    const q = sessionSearch.trim().toLowerCase();
    const list = q
      ? sessions.filter((s) => s.title.toLowerCase().includes(q) || (s.courseTitle || '').toLowerCase().includes(q))
      : sessions;
    return [...list].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [sessions, sessionSearch]);

  const selectSession = async (session: AtharSession) => {
    setActiveSessionId(session.id);
    setRole(session.mode || 'tutor');
    setStyle(session.style || 'step-by-step');
    setError('');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
    setLoadingMsgs(true);
    try {
      const msgs = await listAtharMessages(uid, session.id);
      setMessages(msgs);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMsgs(false);
    }
  };

  const startNewChat = () => {
    stopAudio();
    setActiveSessionId(null);
    setMessages([]);
    setInput('');
    setError('');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await deleteAtharSession(uid, id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) {
        startNewChat();
      }
      showNotice(isAr ? 'تم حذف المحادثة.' : 'Chat deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTogglePin = async (session: AtharSession) => {
    const nextPinned = !session.pinned;
    try {
      await updateAtharSession(uid, session.id, { pinned: nextPinned });
      setSessions((prev) => prev.map((s) => (s.id === session.id ? { ...s, pinned: nextPinned } : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRenameSubmit = async (id: string) => {
    const title = editingTitle.trim();
    setEditingSessionId(null);
    if (!title) return;
    try {
      await updateAtharSession(uid, id, { title });
      setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title } : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const ensureSession = async (firstMessage: string): Promise<string> => {
    if (activeSessionId) return activeSessionId;
    const title = firstMessage.slice(0, 48).replace(/\n/g, ' ').trim() || (isAr ? 'محادثة جديدة' : 'New Chat');
    const createdId = await createAtharSession(uid, {
      title,
      courseTitle: courseTitle || '',
      mode: role,
      style,
      messagesCount: 0,
      lastSummary: firstMessage.slice(0, 80),
      pinned: false,
    });
    const newSession: AtharSession = {
      id: createdId,
      ownerId: uid,
      title,
      courseTitle: courseTitle || '',
      mode: role,
      style,
      messagesCount: 0,
      lastSummary: firstMessage.slice(0, 80),
      pinned: false,
    };
    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(createdId);
    return createdId;
  };

  const handleSend = async (customText?: string, overrideHistory?: ChatMessage[]) => {
    const text = (customText ?? input).trim();
    if (!text || sending) return;
    setError('');
    setInput('');

    const localUserId = `u_${Date.now()}`;
    const userMsg: ChatMessage = {
      id: localUserId,
      role: 'user',
      text,
      attachmentName: attachedName || undefined,
      timestamp: Date.now(),
    };
    const baseMessages = overrideHistory ?? messages;
    setMessages([...baseMessages, userMsg]);
    setSending(true);

    try {
      const sessionId = await ensureSession(text);
      const savedUserMsgId = await saveAtharMessage(uid, sessionId, userMsg).catch(() => localUserId);
      if (savedUserMsgId !== localUserId) {
        setMessages((prev) => prev.map((m) => (m.id === localUserId ? { ...m, id: savedUserMsgId } : m)));
      }

      const res = await api.atharChat({
        message: text,
        history: baseMessages.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        mode: role,
        style: attachedText ? 'file-based' : style,
        language,
        facultyName: faculty?.nameAr || profile.facultyName || 'عام',
        department: profile.department || '',
        year: profile.year || '',
        courseTitle,
        memory: profile.memoryEnabled !== false ? memory : null,
        fileContext: attachedText,
        fileName: attachedName,
        imageBase64: attachedMime.startsWith('image/') ? attachedImageBase64 : '',
        imageMime: attachedMime.startsWith('image/') ? attachedMime : '',
        withWhiteboard: true,
        useWebSearch,
        deepMode,
        extraInstruction: extraInstruction || '',
      });

      const localAtharId = `a_${Date.now()}`;
      const atharMsg: ChatMessage = {
        id: localAtharId,
        role: 'athar',
        text: res.reply,
        followUpQuestion: res.followUpQuestion,
        sourceNote: res.sourceNote,
        sources: res.sources,
        whiteboardCommands: res.whiteboardCommands,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, atharMsg]);

      const savedAtharId = await saveAtharMessage(uid, sessionId, atharMsg).catch(() => localAtharId);
      if (savedAtharId !== localAtharId) {
        setMessages((prev) => prev.map((m) => (m.id === localAtharId ? { ...m, id: savedAtharId } : m)));
      }

      await updateAtharSession(uid, sessionId, {
        messagesCount: baseMessages.length + 2,
        lastSummary: res.reply.replace(/[#*`]/g, '').slice(0, 120),
      }).catch(() => {});

      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? { ...s, messagesCount: baseMessages.length + 2, lastSummary: res.reply.replace(/[#*`]/g, '').slice(0, 120) }
            : s
        )
      );

      if (autoSpeak) {
        void handleSpeak({ ...atharMsg, id: savedAtharId });
      }

      if (profile.memoryEnabled !== false && res.detectedTopic) {
        const prevLessons = memory?.completedLessons || [];
        onUpdateMemory({
          completedLessons: prevLessons.includes(res.detectedTopic)
            ? prevLessons
            : [...prevLessons, res.detectedTopic].slice(-40),
          weakTopics: memory?.weakTopics || [],
          strengths: memory?.strengths || [],
          lastStoppedTopic: res.detectedTopic,
          preferredStyle: style,
          studyHoursTotal: Number(((memory?.studyHoursTotal || 0) + 0.05).toFixed(2)),
        }).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  const handleRegenerate = async (atharIndex: number) => {
    if (sending) return;
    const prevUser = [...messages.slice(0, atharIndex)].reverse().find((m) => m.role === 'user');
    if (!prevUser) return;
    const trimmed = messages.slice(0, atharIndex - 1);
    await handleSend(prevUser.text, trimmed);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setError(isAr ? 'الحد الأقصى لحجم الملف 12 ميجابايت.' : 'Max file size is 12MB.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      if (attachedPreviewUrl) URL.revokeObjectURL(attachedPreviewUrl);
      const previewUrl = URL.createObjectURL(file);
      setAttachedPreviewUrl(previewUrl);
      setAttachedMime(file.type || '');

      const isText = file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name);
      const isImg = file.type.startsWith('image/');
      const textContent = isText ? await file.text() : '';
      const base64Data = !isText ? await fileToBase64(file) : '';
      setAttachedImageBase64(isImg ? base64Data : '');
      const res = await api.analyzeFile({
        fileName: file.name,
        mimeType: file.type || 'text/plain',
        base64Data,
        textContent,
        task: 'summary',
        language,
        facultyName: profile.facultyName || 'عام',
      });
      const extractedText = (res.extractedText || textContent || res.summary || '').slice(0, 18000);
      setAttachedName(file.name);
      setAttachedText(extractedText);
      setStyle('file-based');
      setViewMode('pdf');
      setMobilePdfTab('chat');

      // Persist uploaded book/image automatically in Firestore libraryItems
      let savedNotice = '';
      if (onSaveToLibrary && extractedText) {
        const sizeLabel =
          file.size >= 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(file.size / 1024))} KB`;
        const kind: LibraryCategory = isImg ? 'image' : file.type === 'application/pdf' ? 'book' : 'pdf';
        await onSaveToLibrary({
          title: file.name,
          content: `${res.summary}\n\n${extractedText}`.slice(0, 18000),
          category: courseTitle || (isAr ? 'كتبي المحفوظة' : 'Saved Books'),
          kind,
          fileName: file.name,
          mimeType: file.type || 'text/plain',
          fileSizeLabel: sizeLabel,
        })
          .then(() => {
            savedNotice = isAr ? ' وتم حفظه في مكتبتك' : ' and saved to your library';
          })
          .catch(() => {});
      }

      const summaryMd = `### ${isAr ? 'تحليل الملف:' : 'File Analysis:'} ${file.name}\n\n${res.summary}\n\n${
        res.keyPoints?.length
          ? `#### ${isAr ? 'أهم النقاط' : 'Key Points'}\n${res.keyPoints.map((p) => `- ${p}`).join('\n')}`
          : ''
      }`;
      const fMsg: ChatMessage = {
        id: `f_${Date.now()}`,
        role: 'athar',
        text: summaryMd,
        sourceNote: res.importantSections?.join(' · ') || file.name,
        attachmentName: file.name,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, fMsg]);
      const sid = await ensureSession(`${isAr ? 'كتاب:' : 'Book:'} ${file.name}`);
      await saveAtharMessage(uid, sid, fMsg).catch(() => {});
      showNotice(isAr ? `تم رفع وتحليل الملف${savedNotice}!` : `File analyzed${savedNotice}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const openSavedBook = (book: LibraryItem) => {
    setAttachedName(book.title);
    setAttachedText(book.contentPreview || book.title);
    setAttachedMime(book.mimeType || 'text/plain');
    setAttachedImageBase64('');
    if (attachedPreviewUrl) {
      URL.revokeObjectURL(attachedPreviewUrl);
      setAttachedPreviewUrl('');
    }
    setStyle('file-based');
    setViewMode('pdf');
    setMobilePdfTab('doc');
    setShowSavedPicker(false);
    showNotice(isAr ? `تم فتح الكتاب المحفوظ: ${book.title}` : `Opened saved book: ${book.title}`);
  };

  const toggleVoiceRecording = async () => {
    if (recording && mediaRecRef.current) {
      mediaRecRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      setError('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      recChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recChunksRef.current, { type: mime });
        if (blob.size < 400) return;
        setTranscribing(true);
        try {
          const reader = new FileReader();
          const b64 = await new Promise<string>((resolve, reject) => {
            reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const res = await api.transcribe({ base64Audio: b64, mimeType: mime, language });
          if (res.transcript?.trim()) {
            setInput((prev) => `${prev ? `${prev} ` : ''}${res.transcript.trim()}`);
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        } finally {
          setTranscribing(false);
        }
      };
      rec.start();
      mediaRecRef.current = rec;
      setRecording(true);
    } catch {
      setError(isAr ? 'تعذر الوصول إلى الميكروفون. تحقق من أذونات المتصفح.' : 'Could not access microphone.');
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setSpeakingId(null);
  };

  const handleSpeak = async (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      stopAudio();
      return;
    }
    stopAudio();
    setSpeakingId(msg.id);
    try {
      const res = await api.tts({
        text: msg.text.replace(/[#*`>]/g, ''),
        voice: profile.voiceName || 'Kore',
        language,
      });
      const audio = new Audio(`data:${res.mimeType};base64,${res.audioBase64}`);
      audio.playbackRate = profile.voiceSpeed || 1;
      audioRef.current = audio;
      audio.onended = () => setSpeakingId(null);
      audio.onerror = () => setSpeakingId(null);
      await audio.play();
    } catch (err) {
      setSpeakingId(null);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCopy = async (msg: ChatMessage) => {
    await navigator.clipboard.writeText(msg.text);
    setCopiedId(msg.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleSaveMessage = async (msg: ChatMessage) => {
    if (!onSaveToLibrary) return;
    try {
      await onSaveToLibrary({
        title: msg.text.replace(/[#*`]/g, '').slice(0, 56) || (isAr ? 'ملاحظة من أثَر' : 'ATHAR Note'),
        content: msg.text,
        category: courseTitle || (isAr ? 'ملخصات أثَر' : 'ATHAR Notes'),
        fileName: msg.attachmentName,
      });
      setSavedId(msg.id);
      showNotice(isAr ? 'تم الحفظ في المكتبة الذكية!' : 'Saved to Smart Library!');
      window.setTimeout(() => setSavedId(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleFeedback = async (msg: ChatMessage, value: 'up' | 'down') => {
    const next = msg.feedback === value ? undefined : value;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, feedback: next } : m)));
    if (activeSessionId && next) {
      await updateAtharMessageFeedback(uid, activeSessionId, msg.id, next).catch(() => {});
    }
  };

  const handleEndConversation = () => {
    stopAudio();
    setAttachedName('');
    setAttachedText('');
    if (attachedPreviewUrl) {
      URL.revokeObjectURL(attachedPreviewUrl);
      setAttachedPreviewUrl('');
    }
    setViewMode('chat');
    startNewChat();
    showNotice(isAr ? 'تم إنهاء المحادثة وبدء جلسة نظيفة.' : 'Conversation ended.');
  };

  const starters = isAr
    ? [
        { title: 'اشرح لي درسًا خطوة بخطوة', prompt: 'اشرح لي نظرية فيثاغورس أو أي قانون أساسي في تخصصي خطوة بخطوة مع مثال محلول.' },
        { title: 'ابحث لي بأحدث المصادر', prompt: 'ابحث في الإنترنت عن أحدث تطورات الذكاء الاصطناعي في التعليم مع ذكر المصادر.' },
        { title: 'اختبرني في مادتي', prompt: 'اعمل لي اختبارًا قصيرًا من 5 أسئلة متدرجة الصعوبة في مادتي مع شرح الإجابات.' },
        { title: 'نظّم لي خطة مذاكرة', prompt: 'ساعدني في بناء جدول مذاكرة عملي لأسبوع كامل مع فترات مراجعة وراحة.' },
      ]
    : [
        { title: 'Explain step-by-step', prompt: 'Explain a core concept from my major step by step with a solved example.' },
        { title: 'Search latest sources', prompt: 'Search the web for the latest developments in AI for education with citations.' },
        { title: 'Quiz me now', prompt: 'Give me a 5-question adaptive quiz in my course with clear explanations.' },
        { title: 'Plan my study week', prompt: 'Help me build a balanced 7-day study schedule with active recall blocks.' },
      ];

  const pdfQuickChips = isAr
    ? [
        { label: 'ملخص فوري', prompt: 'لخّص هذا الملف بالكامل في فقرات واضحة ونقاط مركزة.' },
        { label: 'أهم النقاط', prompt: 'استخرج أهم النقاط والأفكار الرئيسية في هذا الملف.' },
        { label: 'تبسيط', prompt: 'اشرح محتوى هذا الملف بأسلوب مبسط جدًا كأنني أقرأه لأول مرة.' },
        { label: 'أسئلة مراجعة', prompt: 'أنشئ 6 أسئلة مراجعة مع إجاباتها النموذجية من هذا الملف.' },
        { label: 'مصطلحات', prompt: 'استخرج أهم المصطلحات في الملف مع تعريفها بالعربية والإنجليزية.' },
        { label: 'جداول', prompt: 'نظّم المعلومات المهمة من هذا الملف في جداول Markdown واضحة.' },
      ]
    : [
        { label: 'Get Summary', prompt: 'Give me a comprehensive, well-structured summary of this document.' },
        { label: 'Key Points', prompt: 'Extract the key points and main takeaways from this document.' },
        { label: 'Simplify', prompt: 'Simplify and explain this document as if I am learning it for the first time.' },
        { label: 'Quiz Me', prompt: 'Create 6 review questions with model answers based strictly on this document.' },
        { label: 'Glossary', prompt: 'Extract the key terms and definitions in a clear glossary.' },
        { label: 'Tables', prompt: 'Organize the core information from this document into Markdown tables.' },
      ];

  return (
    <div className="relative flex h-[calc(100dvh-84px)] sm:h-[calc(100dvh-100px)] min-h-[520px] edrak-glass rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[1px] z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Collapsible ChatGPT-Style History Sidebar — slide-over drawer on mobile */}
      {sidebarOpen && (
        <aside className="fixed lg:static inset-y-0 start-0 z-40 w-72 max-w-[85vw] shrink-0 border-e border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#050b12] flex flex-col shadow-2xl lg:shadow-none">
          <div className="p-3 border-b border-slate-200 dark:border-white/10 space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={startNewChat}
                className="flex-1 edrak-btn-primary py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {isAr ? 'محادثة جديدة' : 'New Chat'}
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-2 rounded-xl bg-slate-200 dark:bg-white/10 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
              <input
                value={sessionSearch}
                onChange={(e) => setSessionSearch(e.target.value)}
                placeholder={isAr ? 'ابحث في المحادثات...' : 'Search chats...'}
                className="w-full bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-lg ps-8 pe-2.5 py-1.5 text-xs outline-none focus:border-[#14f1c6]/50"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loadingSessions ? (
              <div className="flex items-center justify-center py-8 text-xs text-slate-400 gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                {isAr ? 'تحميل السجل...' : 'Loading...'}
              </div>
            ) : filteredSessions.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-8 px-3">
                {isAr ? 'لا توجد محادثات محفوظة بعد. ابدأ بسؤالك الأول!' : 'No saved chats yet. Ask your first question!'}
              </p>
            ) : (
              filteredSessions.map((s) => (
                <div
                  key={s.id}
                  className={`group rounded-xl p-2 text-xs transition cursor-pointer flex items-center gap-2 ${
                    activeSessionId === s.id
                      ? 'bg-emerald-500/15 border border-[#14f1c6]/35 text-slate-900 dark:text-white'
                      : 'hover:bg-slate-200/70 dark:hover:bg-white/5 border border-transparent text-slate-700 dark:text-slate-300'
                  }`}
                  onClick={() => selectSession(s)}
                >
                  {s.pinned ? (
                    <Pin className="w-3 h-3 text-amber-400 shrink-0" />
                  ) : (
                    <MessageSquare className="w-3.5 h-3.5 opacity-50 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    {editingSessionId === s.id ? (
                      <input
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onBlur={() => handleRenameSubmit(s.id)}
                        onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit(s.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full bg-black/30 px-1.5 py-0.5 rounded text-xs outline-none"
                        autoFocus
                      />
                    ) : (
                      <div className="font-semibold truncate">{s.title}</div>
                    )}
                    {s.courseTitle && (
                      <div className="text-[10px] opacity-55 truncate">{s.courseTitle}</div>
                    )}
                  </div>
                  <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleTogglePin(s);
                      }}
                      className="p-1 hover:text-amber-400 cursor-pointer"
                      title={isAr ? 'تثبيت' : 'Pin'}
                    >
                      <Pin className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingSessionId(s.id);
                        setEditingTitle(s.title);
                      }}
                      className="p-1 hover:text-cyan-400 cursor-pointer"
                      title={isAr ? 'إعادة تسمية' : 'Rename'}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteSession(s.id);
                      }}
                      className="p-1 hover:text-red-400 cursor-pointer"
                      title={isAr ? 'حذف' : 'Delete'}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-3 border-t border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span className="truncate">{profile.facultyName || (isAr ? 'عام' : 'General')}</span>
            <button
              type="button"
              onClick={() => setShowMemory((v) => !v)}
              className="inline-flex items-center gap-1 text-violet-400 hover:underline cursor-pointer"
            >
              <Brain className="w-3.5 h-3.5" />
              {isAr ? 'الذاكرة' : 'Memory'}
            </button>
          </div>
        </aside>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col bg-white/40 dark:bg-[#070f17]/70">
        {/* Top Bar — Optimized for Mobile & Desktop */}
        <header className="px-2.5 sm:px-4 py-2 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shrink-0 bg-white/75 dark:bg-black/35">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer shrink-0"
                title={isAr ? 'سجل المحادثات' : 'History'}
              >
                <PanelLeft className="w-4 h-4" />
              </button>
              <ATHARLogo size={28} state={sending ? 'thinking' : speakingId ? 'speaking' : 'idle'} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {isAr ? 'أثَر | المدرس الذكي' : 'ATHAR | AI Tutor'}
                  </h1>
                  {aiOnline !== null && (
                    <span className={`w-2 h-2 rounded-full shrink-0 ${aiOnline ? 'bg-[#14f1c6]' : 'bg-amber-400'}`} />
                  )}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {courseTitle || profile.facultyName || (isAr ? 'مساعد شامل محفوظ تلقائيًا' : 'Auto-saved AI Workspace')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:hidden shrink-0">
              <button
                type="button"
                onClick={() => setShowConfig((v) => !v)}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-semibold cursor-pointer"
              >
                {isAr ? 'تخصيص' : 'Tune'}
              </button>
              <button
                type="button"
                onClick={handleEndConversation}
                className="p-1.5 rounded-lg bg-red-600 text-white cursor-pointer"
                title={isAr ? 'إنهاء المحادثة' : 'End'}
              >
                <PhoneOff className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* View Mode Switcher — full-width scrollable on mobile */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setViewMode('chat')}
              className={`flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                viewMode === 'chat' ? 'bg-white dark:bg-[#14f1c6]/20 text-slate-900 dark:text-[#14f1c6] shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{isAr ? 'دردشة' : 'Chat'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('pdf')}
              className={`flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                viewMode === 'pdf' ? 'bg-white dark:bg-[#14f1c6]/20 text-slate-900 dark:text-[#14f1c6] shadow-sm' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
              <span>{isAr ? 'كتاب / PDF' : 'PDF Split'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenVoice(
                  undefined,
                  attachedName && attachedText ? { title: attachedName, content: attachedText } : undefined
                )
              }
              className="flex-1 sm:flex-initial justify-center px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 whitespace-nowrap bg-teal-500 hover:bg-teal-400 text-slate-950 cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{isAr ? 'سبورة + صوت' : 'Voice Board'}</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            {speakingId && (
              <button
                type="button"
                onClick={stopAudio}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-500 dark:text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>{isAr ? 'إيقاف' : 'Stop'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-semibold cursor-pointer"
            >
              {isAr ? 'تخصيص' : 'Tune'}
            </button>
            <button
              type="button"
              onClick={handleEndConversation}
              className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isAr ? 'إنهاء المحادثة' : 'End'}</span>
            </button>
          </div>
        </header>

        {/* Optional Tuning Bar */}
        {showConfig && (
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-black/40 flex flex-wrap items-center gap-2 shrink-0 text-xs">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AtharRole)}
              className="bg-white dark:bg-black/50 border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1 outline-none"
            >
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>{isAr ? r.ar : r.en}</option>
              ))}
            </select>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value as ExplanationStyle)}
              className="bg-white dark:bg-black/50 border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1 outline-none"
            >
              {STYLES.map((s) => (
                <option key={s.id} value={s.id}>{isAr ? s.ar : s.en}</option>
              ))}
            </select>
            {courses.length > 0 && (
              <select
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                className="bg-white dark:bg-black/50 border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1 outline-none"
              >
                <option value="">{isAr ? 'بدون مادة محددة' : 'General'}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.title}>{c.title}</option>
                ))}
              </select>
            )}
            <label className="inline-flex items-center gap-1.5 px-2 cursor-pointer">
              <input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} className="accent-teal-500" />
              <span>{isAr ? 'نطق الرد تلقائيًا' : 'Auto-speak replies'}</span>
            </label>
          </div>
        )}

        {/* Memory Drawer */}
        {showMemory && (
          <div className="px-4 py-3 border-b border-violet-400/30 bg-violet-500/10 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
            <div>
              <span className="font-bold text-violet-300">{isAr ? 'ذاكرة أثَر: ' : 'ATHAR Memory: '}</span>
              <span className="text-slate-600 dark:text-slate-300">
                {memory?.lastStoppedTopic || (isAr ? 'لا يوجد موضوع سابق محفوظ' : 'No saved topic yet')}
                {' · '}
                {(memory?.completedLessons || []).length} {isAr ? 'درس' : 'lessons'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClearMemory} className="text-red-400 hover:underline cursor-pointer">
                {isAr ? 'مسح الذاكرة' : 'Clear'}
              </button>
              <button type="button" onClick={() => setShowMemory(false)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mx-4 mt-2 flex items-center gap-2 p-2.5 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-500 dark:text-red-200 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => setError('')} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {toast && (
          <div className="mx-4 mt-2 flex items-center gap-2 p-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-700 dark:text-[#5eead4] shrink-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Mobile PDF/Chat Tab Switcher */}
        {viewMode === 'pdf' && (
          <div className="lg:hidden px-3 py-1.5 border-b border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-black/30 flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobilePdfTab('doc')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                mobilePdfTab === 'doc'
                  ? 'bg-teal-500 text-slate-950'
                  : 'bg-white/70 dark:bg-white/5 text-slate-600 dark:text-slate-300'
              }`}
            >
              {isAr ? 'الكتاب / الملف' : 'Book / File'}
            </button>
            <button
              type="button"
              onClick={() => setMobilePdfTab('chat')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                mobilePdfTab === 'chat'
                  ? 'bg-teal-500 text-slate-950'
                  : 'bg-white/70 dark:bg-white/5 text-slate-600 dark:text-slate-300'
              }`}
            >
              {isAr ? 'المحادثة مع أثَر' : 'Chat with ATHAR'}
            </button>
          </div>
        )}

        {/* Content: Either Centered ChatGPT Chat OR Split PDF Viewer + Chat */}
        <div className={`flex-1 min-h-0 flex ${viewMode === 'pdf' ? 'flex-col lg:flex-row' : 'flex-col'} overflow-hidden`}>
          {/* PDF / Document Preview Half */}
          {viewMode === 'pdf' && (
            <div
              className={`${mobilePdfTab === 'doc' ? 'flex' : 'hidden'} lg:flex flex-1 lg:w-1/2 lg:h-full border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#050a0f] flex-col min-h-0`}
            >
              <div className="px-3 py-2 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-1.5 text-xs">
                <span className="font-bold flex items-center gap-1.5 truncate max-w-[55%]">
                  <FileText className="w-4 h-4 text-teal-500 shrink-0" />
                  <span className="truncate">{attachedName || (isAr ? 'الكتب والصور والـ PDF' : 'Books, Images & PDF')}</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSavedPicker((v) => !v)}
                    className="px-2 py-1 rounded-lg bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-400/30 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>{isAr ? `كتبي (${savedBooks.length})` : `Saved (${savedBooks.length})`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="px-2 py-1 rounded-lg bg-teal-500 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{isAr ? 'رفع' : 'Upload'}</span>
                  </button>
                  {attachedName && attachedText && (
                    <button
                      type="button"
                      onClick={() => onOpenVoice(undefined, { title: attachedName, content: attachedText })}
                      className="px-2 py-1 rounded-lg bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-400/30 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      title={isAr ? 'اشرح الكتاب بالصوت والسبورة' : 'Explain on Voice Board'}
                    >
                      <Mic className="w-3 h-3" />
                      <span className="hidden sm:inline">{isAr ? 'صوت + سبورة' : 'Voice'}</span>
                    </button>
                  )}
                  {attachedName && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedName('');
                        setAttachedText('');
                        setAttachedImageBase64('');
                        if (attachedPreviewUrl) URL.revokeObjectURL(attachedPreviewUrl);
                        setAttachedPreviewUrl('');
                      }}
                      className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {showSavedPicker && (
                <div className="p-2.5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#09131d] max-h-48 overflow-y-auto space-y-1.5">
                  {savedBooks.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-3">
                      {isAr ? 'لا توجد كتب محفوظة بعد — ارفع كتابًا وسيُحفظ تلقائيًا.' : 'No saved books yet.'}
                    </p>
                  ) : (
                    savedBooks.map((bk) => (
                      <button
                        key={bk.id}
                        type="button"
                        onClick={() => openSavedBook(bk)}
                        className="w-full text-start px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-white/5 hover:bg-teal-500/15 border border-slate-200 dark:border-white/10 text-xs flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-semibold truncate">{bk.title}</span>
                        <span className="text-[10px] opacity-60 shrink-0">{bk.category}</span>
                      </button>
                    ))
                  )}
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-auto p-2 flex items-center justify-center">
                {attachedPreviewUrl && attachedMime === 'application/pdf' ? (
                  <iframe
                    src={attachedPreviewUrl}
                    title={attachedName || 'PDF'}
                    className="w-full h-full rounded-lg border border-slate-300 dark:border-white/10 bg-white"
                  />
                ) : attachedPreviewUrl && attachedMime.startsWith('image/') ? (
                  <img src={attachedPreviewUrl} alt={attachedName} className="max-w-full max-h-full rounded-lg object-contain" />
                ) : attachedText ? (
                  <div className="w-full h-full overflow-y-auto p-4 rounded-xl bg-white dark:bg-[#0c141d] border border-slate-200 dark:border-white/10 text-xs leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                    {attachedText}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full max-w-sm p-6 sm:p-8 rounded-2xl border-2 border-dashed border-slate-300 dark:border-white/20 hover:border-teal-500 flex flex-col items-center gap-3 text-center cursor-pointer transition"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-teal-500/15 flex items-center justify-center text-teal-500">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-sm font-bold">{isAr ? 'ارفع كتاب PDF أو صورة محاضرة أو نص' : 'Upload a PDF book, image, or text'}</div>
                      <div className="text-xs text-slate-400">
                        {isAr ? 'سيحفظه أثَر في مكتبتك تلقائيًا ويشرحه لك كتابيًا وصوتيًا وعلى السبورة' : 'Auto-saved to your library for chat, voice, and whiteboard tutoring'}
                      </div>
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Chat Column */}
          <div className={`${viewMode === 'pdf' ? `${mobilePdfTab === 'chat' ? 'flex' : 'hidden'} lg:flex flex-1 lg:w-1/2` : 'flex flex-1'} min-w-0 min-h-0 flex-col`}>
            {/* PDF Quick Action Chips */}
            {viewMode === 'pdf' && (
              <div className="px-3 py-2 border-b border-slate-200 dark:border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0 bg-slate-50/70 dark:bg-black/20">
                {pdfQuickChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={sending || !attachedText}
                    onClick={() => handleSend(chip.prompt)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/5 hover:bg-teal-500/15 border border-slate-200 dark:border-white/10 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            {/* Messages Scroll */}
            <div className="flex-1 overflow-y-auto px-4 py-5">
              <div className="max-w-3xl mx-auto space-y-5">
                {loadingMsgs ? (
                  <div className="flex items-center justify-center py-12 text-xs text-slate-400 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {isAr ? 'جارٍ تحميل المحادثة...' : 'Loading chat...'}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center space-y-6">
                    <div className="inline-flex p-4 rounded-full bg-teal-500/10 border border-teal-400/20 shadow-[0_0_40px_rgba(20,241,198,0.12)]">
                      <ATHARLogo size={54} state="idle" />
                    </div>
                    <div className="space-y-1.5">
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        {isAr ? `أهلًا ${profile.displayName}، كيف أساعدك اليوم؟` : `Hi ${profile.displayName}, how can I help today?`}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {welcomeText ||
                          (isAr
                            ? 'اسأل أثَر بأسلوب ChatGPT مع بحث ويب موثق، حفظ تلقائي في قاعدة البيانات، شرح PDF جنبًا إلى جنب، وسبورة صوتية كاملة الشاشة.'
                            : 'Ask ATHAR with verified web search, auto-saved history, split PDF chat, and full-screen live voice whiteboard.')}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-start">
                      {starters.map((st) => (
                        <button
                          key={st.title}
                          type="button"
                          onClick={() => handleSend(st.prompt)}
                          className="p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] hover:border-teal-500/50 hover:bg-teal-500/5 transition cursor-pointer"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 mb-1">
                            <Sparkles className="w-3.5 h-3.5 text-teal-500" />
                            {st.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{st.prompt}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((m, idx) => (
                    <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      {m.role === 'athar' && (
                        <div className="shrink-0 mt-1">
                          <ATHARLogo size={26} state={speakingId === m.id ? 'speaking' : 'idle'} />
                        </div>
                      )}
                      <div
                        className={`max-w-[88%] space-y-2 ${
                          m.role === 'user'
                            ? 'rounded-2xl rounded-te-sm px-4 py-2.5 bg-teal-600/90 text-white text-sm shadow-sm'
                            : 'flex-1 min-w-0 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {m.attachmentName && m.role === 'user' && (
                          <div className="text-[10px] opacity-80 flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            {m.attachmentName}
                          </div>
                        )}
                        {m.role === 'user' ? (
                          <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
                        ) : (
                          <MarkdownRenderer text={m.text} />
                        )}

                        {/* Web Search Citations */}
                        {m.sources && m.sources.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {m.sources.map((src, si) => (
                              <a
                                key={`${src.url}_${si}`}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/30 text-sky-600 dark:text-sky-300 transition"
                              >
                                <Globe className="w-3 h-3" />
                                <span className="truncate max-w-[160px]">{src.title || src.url}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            ))}
                          </div>
                        )}

                        {m.followUpQuestion && m.role === 'athar' && (
                          <button
                            type="button"
                            onClick={() => handleSend(m.followUpQuestion)}
                            className="block w-full text-start text-xs text-teal-700 dark:text-[#5eead4] bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/20 rounded-xl px-3 py-2 cursor-pointer transition"
                          >
                            {isAr ? 'سؤال متابعة:' : 'Follow-up:'} {m.followUpQuestion}
                          </button>
                        )}

                        {/* ChatGPT-Style Message Actions */}
                        {m.role === 'athar' && (
                          <div className="flex flex-wrap items-center gap-1 pt-1 text-slate-500 dark:text-slate-400">
                            <button
                              type="button"
                              onClick={() => handleCopy(m)}
                              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                              title={isAr ? 'نسخ' : 'Copy'}
                            >
                              {copiedId === m.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSpeak(m)}
                              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                              title={speakingId === m.id ? (isAr ? 'إيقاف الصوت' : 'Stop') : (isAr ? 'قراءة صوتية' : 'Read aloud')}
                            >
                              {speakingId === m.id ? <Square className="w-3.5 h-3.5 fill-current text-amber-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerate(idx)}
                              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                              title={isAr ? 'إعادة التوليد' : 'Regenerate'}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                            {onSaveToLibrary && (
                              <button
                                type="button"
                                onClick={() => handleSaveMessage(m)}
                                className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                                title={isAr ? 'حفظ في المكتبة الذكية' : 'Save to library'}
                              >
                                {savedId === m.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                              </button>
                            )}
                            {m.whiteboardCommands && m.whiteboardCommands.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onOpenVoice(m.whiteboardCommands)}
                                className="px-2 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-600 dark:text-[#5eead4] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <PenTool className="w-3 h-3" />
                                {isAr ? 'افتح على السبورة' : 'Open on Board'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleFeedback(m, 'up')}
                              className={`p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer ${m.feedback === 'up' ? 'text-emerald-500' : ''}`}
                              title={isAr ? 'مفيد' : 'Helpful'}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFeedback(m, 'down')}
                              className={`p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer ${m.feedback === 'down' ? 'text-red-400' : ''}`}
                              title={isAr ? 'غير مفيد' : 'Not helpful'}
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {sending && (
                  <div className="flex items-center gap-2.5 text-xs text-teal-600 dark:text-[#5eead4]">
                    <ATHARLogo size={24} state="thinking" />
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {useWebSearch
                        ? isAr ? 'أثَر يبحث في الويب ويعدّ الإجابة الموثقة...' : 'Searching web & writing answer...'
                        : deepMode
                          ? isAr ? 'أثَر يفكر بعمق...' : 'Thinking deeply...'
                          : isAr ? 'أثَر يكتب الإجابة...' : 'ATHAR is typing...'}
                    </span>
                  </div>
                )}
                <div ref={endRef} />
              </div>
            </div>

            {/* ChatGPT-Style Floating Composer */}
            <div className="px-4 pb-3 pt-2 shrink-0">
              <div className="max-w-3xl mx-auto rounded-2xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0d1620] shadow-lg p-2 space-y-2">
                {attachedName && viewMode === 'chat' && (
                  <div className="px-2.5 py-1 rounded-lg bg-teal-500/10 text-teal-700 dark:text-[#5eead4] text-xs flex items-center justify-between">
                    <span className="flex items-center gap-1.5 truncate">
                      <FileText className="w-3.5 h-3.5" />
                      {attachedName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewMode('pdf')}
                      className="text-[11px] font-bold underline cursor-pointer ms-2"
                    >
                      {isAr ? 'فتح العرض المقسم' : 'Split view'}
                    </button>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={isAr ? 'اسأل أثَر أي سؤال... (Shift+Enter لسطر جديد)' : 'Message ATHAR... (Shift+Enter for new line)'}
                  className="w-full bg-transparent px-2 text-sm text-slate-900 dark:text-white outline-none resize-none placeholder:text-slate-400"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex flex-wrap items-center gap-1">
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".pdf,.txt,.md,.csv,.json,image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                      title={isAr ? 'إرفاق PDF أو صورة أو نص' : 'Attach file'}
                      className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50"
                    >
                      {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseWebSearch((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 border cursor-pointer transition ${
                        useWebSearch
                          ? 'bg-sky-500/20 border-sky-400/50 text-sky-600 dark:text-sky-300'
                          : 'border-transparent hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>{isAr ? 'بحث ويب' : 'Search'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeepMode((v) => !v)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 border cursor-pointer transition ${
                        deepMode
                          ? 'bg-violet-500/20 border-violet-400/50 text-violet-600 dark:text-violet-300'
                          : 'border-transparent hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Brain className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تفكير عميق' : 'Think'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleVoiceRecording}
                      disabled={transcribing}
                      title={recording ? (isAr ? 'إيقاف التسجيل' : 'Stop recording') : (isAr ? 'تحدث بدلًا من الكتابة' : 'Voice input')}
                      className={`p-2 rounded-xl cursor-pointer transition ${
                        recording
                          ? 'bg-red-500 text-white animate-pulse'
                          : 'hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {transcribing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : recording ? (
                        <MicOff className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSend()}
                      disabled={sending || !input.trim()}
                      className="edrak-btn-primary p-2 rounded-xl cursor-pointer disabled:opacity-40"
                      title={isAr ? 'إرسال' : 'Send'}
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
