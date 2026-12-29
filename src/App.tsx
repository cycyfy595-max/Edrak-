import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  Home,
  BookOpen,
  FileText,
  ClipboardCheck,
  Calendar,
  Mic,
  PenTool,
  Library,
  Wrench,
  GraduationCap,
  Users,
  Award,
  User as UserIcon,
  Settings,
  ShieldCheck,
  Search,
  Bell,
  Zap,
  Globe,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  ChevronDown,
  AlertCircle,
  Loader2,
  MessageSquare,
  SplitSquareHorizontal,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { auth, ADMIN_EMAIL, testFirestoreConnection } from './lib/firebase';
import {
  getUserProfile,
  createUserProfile,
  updateUserProfile,
  listFaculties,
  listCourses,
  createCourse,
  updateCourse,
  deleteCourse,
  listLectures,
  createLecture,
  updateLecture,
  deleteLecture,
  listQuizzes,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  listStudyTasks,
  createStudyTask,
  updateStudyTask,
  deleteStudyTask,
  listLibraryItems,
  createLibraryItem,
  updateLibraryItem,
  deleteLibraryItem,
  listSavedTools,
  createSavedTool,
  deleteSavedTool,
  getAtharMemory,
  saveAtharMemory,
  clearAtharMemory,
  listCommunityPosts,
  createCommunityPost,
  toggleLikePost,
  deleteCommunityPost,
  listStudyGroups,
  createStudyGroup,
  joinStudyGroup,
  getSiteConfig,
} from './lib/db';
import { DEFAULT_FACULTIES } from './data/facultiesCatalog';
import { getT } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EDRAKLogo, ATHARLogo } from './components/BrandLogos';
import { InteractiveWhiteboard } from './components/InteractiveWhiteboard';
import { SmartBuilderModal } from './components/SmartBuilderModal';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { AtharPage } from './pages/AtharPage';
import { LiveVoicePage } from './pages/LiveVoicePage';
import { CoursesPage } from './pages/CoursesPage';
import { LecturesPage } from './pages/LecturesPage';
import { QuizzesPage } from './pages/QuizzesPage';
import { PlannerPage } from './pages/PlannerPage';
import { LibraryPage, SmartToolsPage } from './pages/LibraryAndToolsPage';
import { SpecializationsPage } from './pages/SpecializationsPage';
import { CommunityPage } from './pages/CommunityPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ProfilePage, SettingsPage } from './pages/ProfileAndSettingsPage';
import { AdminPage } from './pages/AdminPage';
import type {
  AtharMemory,
  CommunityPost,
  Course,
  Faculty,
  Language,
  Lecture,
  LibraryCategory,
  LibraryItem,
  PageId,
  QuizRecord,
  SavedTool,
  StudyGroup,
  StudyTask,
  ThemeMode,
  UserProfile,
  WhiteboardCommand,
  SiteConfig,
  CustomFeatureItem,
} from './types/edrak';

interface PendingSignupExtra {
  displayName?: string;
  country?: string;
  institution?: string;
  stage?: string;
  language?: Language;
}

interface AtharLaunchContext {
  prompt?: string;
  fileText?: string;
  fileName?: string;
  view?: 'chat' | 'pdf';
  nonce: number;
}

function EdrakApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');

  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('edrak_lang');
    return saved === 'en' ? 'en' : 'ar';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('edrak_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [page, setPage] = useState<PageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceCommands, setVoiceCommands] = useState<WhiteboardCommand[]>([]);
  const [voiceBook, setVoiceBook] = useState<{ title: string; content: string } | null>(null);
  const [atharOrbOpen, setAtharOrbOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const [selectedFacultyId, setSelectedFacultyId] = useState<string | undefined>(undefined);
  const [atharCtx, setAtharCtx] = useState<AtharLaunchContext>({ nonce: 0 });

  // Domain state
  const [customFaculties, setCustomFaculties] = useState<Faculty[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [savedTools, setSavedTools] = useState<SavedTool[]>([]);
  const [memory, setMemory] = useState<AtharMemory | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);
  const [activeCustomFeature, setActiveCustomFeature] = useState<CustomFeatureItem | null>(null);

  const pendingExtraRef = useRef<PendingSignupExtra | undefined>(undefined);
  const t = getT(language, siteConfig?.textOverrides);
  const isAr = language === 'ar';

  // Sync HTML dir, lang, accent theme, and dark mode class
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('edrak_lang', language);
  }, [language]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('edrak_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = siteConfig?.accentTheme || 'teal';
    const bEn = siteConfig?.brandTitleEn || 'EDRAK';
    const bAr = siteConfig?.brandTitleAr || 'إدراك';
    document.title = `${bEn} | ${bAr}`;
  }, [siteConfig?.accentTheme, siteConfig?.brandTitleEn, siteConfig?.brandTitleAr]);

  // Firestore connectivity probe on mount
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  const faculties = useMemo<Faculty[]>(() => {
    const map = new Map<string, Faculty>();
    for (const f of DEFAULT_FACULTIES) map.set(f.id, f);
    for (const f of customFaculties) map.set(f.id, f);
    return Array.from(map.values());
  }, [customFaculties]);

  const visibleFaculties = useMemo<Faculty[]>(() => {
    const hidden = new Set(siteConfig?.hiddenFaculties || []);
    return faculties.filter((f) => !hidden.has(f.id));
  }, [faculties, siteConfig?.hiddenFaculties]);

  const currentFaculty = useMemo(
    () => faculties.find((f) => f.id === profile?.facultyId),
    [faculties, profile?.facultyId]
  );

  const isAdmin = Boolean(
    profile?.role === 'admin' ||
      (firebaseUser?.emailVerified && firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase())
  );

  const refreshFaculties = useCallback(async () => {
    try {
      const list = await listFaculties();
      setCustomFaculties(list);
    } catch {
      // Non-fatal: built-in catalog remains available
    }
  }, []);

  const refreshCommunity = useCallback(async () => {
    const [p, g] = await Promise.all([
      listCommunityPosts().catch(() => [] as CommunityPost[]),
      listStudyGroups().catch(() => [] as StudyGroup[]),
    ]);
    setPosts(p);
    setGroups(g);
  }, []);

  const loadUserWorkspace = useCallback(
    async (user: User) => {
      setDataLoading(true);
      setGlobalError('');
      try {
        let prof = await getUserProfile(user.uid);
        if (!prof) {
          const extra = pendingExtraRef.current;
          pendingExtraRef.current = undefined;
          const isBootstrapAdmin = Boolean(user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase());
          const initialLang = extra?.language || language;
          const newProfile: Omit<UserProfile, 'createdAt' | 'updatedAt'> = {
            uid: user.uid,
            email: user.email || '',
            displayName: extra?.displayName || user.displayName || (user.email ? user.email.split('@')[0] : 'Student'),
            photoURL: user.photoURL || '',
            country: extra?.country || 'مصر',
            institution: extra?.institution || '',
            stage: extra?.stage || 'university',
            language: initialLang,
            role: isBootstrapAdmin ? 'admin' : 'student',
            onboardingComplete: false,
            memoryEnabled: true,
            voiceName: 'Kore',
            voiceSpeed: 1,
            theme,
          };
          await createUserProfile(newProfile);
          prof = { ...newProfile };
        } else if (user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && prof.role !== 'admin') {
          prof = { ...prof, role: 'admin' };
        }

        setProfile(prof);
        if (prof.language === 'ar' || prof.language === 'en') setLanguage(prof.language);
        if (prof.theme === 'dark' || prof.theme === 'light') setTheme(prof.theme);

        const [crs, lec, qz, tsk, lib, tl, mem, cfg] = await Promise.all([
          listCourses(user.uid).catch(() => [] as Course[]),
          listLectures(user.uid).catch(() => [] as Lecture[]),
          listQuizzes(user.uid).catch(() => [] as QuizRecord[]),
          listStudyTasks(user.uid).catch(() => [] as StudyTask[]),
          listLibraryItems(user.uid).catch(() => [] as LibraryItem[]),
          listSavedTools(user.uid).catch(() => [] as SavedTool[]),
          getAtharMemory(user.uid).catch(() => null),
          getSiteConfig().catch(() => null),
        ]);
        setCourses(crs);
        setLectures(lec);
        setQuizzes(qz);
        setTasks(tsk);
        setLibraryItems(lib);
        setSavedTools(tl);
        setMemory(mem);
        setSiteConfig(cfg);

        await Promise.all([refreshFaculties(), refreshCommunity()]);

        if (!prof.onboardingComplete) {
          setPage('onboarding');
        }
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : String(err));
      } finally {
        setDataLoading(false);
      }
    },
    [language, theme, refreshFaculties, refreshCommunity]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await loadUserWorkspace(user);
      } else {
        setProfile(null);
        setCourses([]);
        setLectures([]);
        setQuizzes([]);
        setTasks([]);
        setLibraryItems([]);
        setSavedTools([]);
        setMemory(null);
        setPosts([]);
        setGroups([]);
        setSiteConfig(null);
        setActiveCustomFeature(null);
        setVoiceOpen(false);
        setBuilderOpen(false);
        setPage('dashboard');
      }
      setAuthReady(true);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = async (patch: Partial<UserProfile>) => {
    if (!firebaseUser || !profile) return;
    await updateUserProfile(firebaseUser.uid, patch);
    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleToggleLanguage = () => {
    const next: Language = language === 'ar' ? 'en' : 'ar';
    setLanguage(next);
    if (firebaseUser && profile) {
      void handleSaveProfile({ language: next });
    }
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (firebaseUser && profile) {
      void handleSaveProfile({ theme: next });
    }
  };

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await signOut(auth);
  };

  const navigate = (nextPage: PageId, ctx?: { facultyId?: string; prompt?: string }) => {
    setActiveCustomFeature(null);
    if (nextPage === 'voice') {
      setVoiceOpen(true);
      setMobileMenuOpen(false);
      return;
    }
    if (nextPage === 'specializations' && ctx?.facultyId) {
      setSelectedFacultyId(ctx.facultyId);
    }
    if (ctx?.prompt) {
      setAtharCtx({ prompt: ctx.prompt, nonce: Date.now() });
    }
    setPage(nextPage);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
    setUserMenuOpen(false);
  };

  const openLiveVoice = (commands?: WhiteboardCommand[], book?: { title: string; content: string }) => {
    setVoiceCommands(commands?.length ? commands : []);
    setVoiceBook(book || null);
    setVoiceOpen(true);
    setAtharOrbOpen(false);
    setMobileMenuOpen(false);
  };

  const sendToAthar = (prompt: string, fileText?: string, fileName?: string, view?: 'chat' | 'pdf') => {
    setActiveCustomFeature(null);
    setAtharCtx({ prompt, fileText, fileName, view: view ?? (fileText ? 'pdf' : 'chat'), nonce: Date.now() });
    setPage('athar');
    setAtharOrbOpen(false);
    setMobileMenuOpen(false);
  };

  const handleCompleteOnboarding = async (data: {
    stage: string;
    faculty: Faculty;
    department: string;
    year: string;
    courses: string[];
  }) => {
    if (!firebaseUser || !profile) return;
    const facultyName = language === 'ar' ? data.faculty.nameAr : data.faculty.nameEn;
    await handleSaveProfile({
      stage: data.stage,
      facultyId: data.faculty.id,
      facultyName,
      department: data.department,
      year: data.year,
      onboardingComplete: true,
    });

    if (courses.length === 0 && data.courses.length > 0) {
      const created: Course[] = [];
      for (const title of data.courses.slice(0, 12)) {
        const id = await createCourse(firebaseUser.uid, {
          title,
          progress: 0,
          lecturesCount: 0,
          chapters: [],
          references: data.faculty.references || [],
        });
        created.push({
          id,
          ownerId: firebaseUser.uid,
          title,
          progress: 0,
          lecturesCount: 0,
          chapters: [],
          references: data.faculty.references || [],
        });
      }
      setCourses(created);
    }
    setPage('dashboard');
  };

  // CRUD wrappers
  const uid = firebaseUser?.uid || '';

  const onCreateCourse = async (data: Omit<Course, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!uid) return;
    const id = await createCourse(uid, data);
    setCourses((prev) => [{ ...data, id, ownerId: uid }, ...prev]);
  };
  const onUpdateCourse = async (id: string, patch: Partial<Course>) => {
    if (!uid) return;
    await updateCourse(uid, id, patch);
    setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const onDeleteCourse = async (id: string) => {
    if (!uid) return;
    await deleteCourse(uid, id);
    setCourses((prev) => prev.filter((c) => c.id !== id));
  };

  const onCreateLecture = async (data: Omit<Lecture, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!uid) return;
    const id = await createLecture(uid, data);
    setLectures((prev) => [{ ...data, id, ownerId: uid }, ...prev]);
  };
  const onUpdateLecture = async (id: string, patch: Partial<Lecture>) => {
    if (!uid) return;
    await updateLecture(uid, id, patch);
    setLectures((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };
  const onDeleteLecture = async (id: string) => {
    if (!uid) return;
    await deleteLecture(uid, id);
    setLectures((prev) => prev.filter((l) => l.id !== id));
  };

  const onCreateQuiz = async (data: Omit<QuizRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    if (!uid) return '';
    const id = await createQuiz(uid, data);
    setQuizzes((prev) => [{ ...data, id, ownerId: uid }, ...prev]);
    return id;
  };
  const onUpdateQuiz = async (id: string, patch: Partial<QuizRecord>) => {
    if (!uid) return;
    await updateQuiz(uid, id, patch);
    setQuizzes((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };
  const onDeleteQuiz = async (id: string) => {
    if (!uid) return;
    await deleteQuiz(uid, id);
    setQuizzes((prev) => prev.filter((q) => q.id !== id));
  };

  const onCreateTask = async (data: Omit<StudyTask, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!uid) return;
    const id = await createStudyTask(uid, data);
    setTasks((prev) => [{ ...data, id, ownerId: uid }, ...prev]);
  };
  const onUpdateTask = async (id: string, patch: Partial<StudyTask>) => {
    if (!uid) return;
    await updateStudyTask(uid, id, patch);
    setTasks((prev) => prev.map((tk) => (tk.id === id ? { ...tk, ...patch } : tk)));
  };
  const onDeleteTask = async (id: string) => {
    if (!uid) return;
    await deleteStudyTask(uid, id);
    setTasks((prev) => prev.filter((tk) => tk.id !== id));
  };

  const onCreateLibrary = async (data: Omit<LibraryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!uid) return;
    const id = await createLibraryItem(uid, data);
    setLibraryItems((prev) => [{ ...data, id, ownerId: uid }, ...prev]);
  };
  const onUpdateLibrary = async (id: string, patch: Partial<LibraryItem>) => {
    if (!uid) return;
    await updateLibraryItem(uid, id, patch);
    setLibraryItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };
  const onDeleteLibrary = async (id: string) => {
    if (!uid) return;
    await deleteLibraryItem(uid, id);
    setLibraryItems((prev) => prev.filter((it) => it.id !== id));
  };

  const onSaveQuickLibraryNote = async (item: {
    title: string;
    content: string;
    category: string;
    kind?: LibraryCategory;
    fileName?: string;
    mimeType?: string;
    fileSizeLabel?: string;
  }) => {
    if (!uid) return;
    const validCategories: LibraryCategory[] = ['book', 'pdf', 'lecture', 'summary', 'research', 'image', 'audio', 'note'];
    const safeCategory: LibraryCategory =
      item.kind && validCategories.includes(item.kind) ? item.kind : 'summary';
    await onCreateLibrary({
      title: item.title,
      category: safeCategory,
      folder: item.category || (isAr ? 'ملخصات أثَر' : 'ATHAR Notes'),
      courseId: '',
      courseTitle: item.category || '',
      favorite: false,
      contentPreview: item.content.slice(0, 18000),
      mimeType: item.mimeType,
      fileSizeLabel: item.fileSizeLabel,
    });
  };

  const onSaveTool = async (tool: { title: string; kind: string; prompt: string; content: string }) => {
    if (!uid) return;
    const id = await createSavedTool(uid, tool);
    setSavedTools((prev) => [{ ...tool, id, ownerId: uid }, ...prev]);
  };
  const onDeleteTool = async (id: string) => {
    if (!uid) return;
    await deleteSavedTool(uid, id);
    setSavedTools((prev) => prev.filter((tl) => tl.id !== id));
  };

  const onUpdateMemory = async (next: Omit<AtharMemory, 'ownerId' | 'updatedAt'>) => {
    if (!uid) return;
    await saveAtharMemory(uid, next);
    setMemory({ ...next, ownerId: uid });
  };
  const onClearMemory = async () => {
    if (!uid) return;
    await clearAtharMemory(uid);
    setMemory(null);
  };

  const onCreatePost = async (data: { kind: 'post' | 'question' | 'resource'; title: string; body: string; attachmentLabel: string }) => {
    if (!uid || !profile) return;
    await createCommunityPost({
      authorId: uid,
      authorName: profile.displayName,
      authorFaculty: profile.facultyName || '',
      ...data,
    });
    await refreshCommunity();
  };
  const onLikePost = async (post: CommunityPost) => {
    await toggleLikePost(post.id, (post.likesCount || 0) + 1);
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likesCount: (p.likesCount || 0) + 1 } : p)));
  };
  const onDeletePost = async (id: string) => {
    await deleteCommunityPost(id);
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };
  const onCreateGroup = async (data: { name: string; courseTitle: string; description: string; nextSession: string }) => {
    if (!uid || !profile) return;
    await createStudyGroup({
      creatorId: uid,
      creatorName: profile.displayName,
      faculty: profile.facultyName || '',
      ...data,
    });
    await refreshCommunity();
  };
  const onJoinGroup = async (group: StudyGroup) => {
    await joinStudyGroup(group.id, (group.membersCount || 1) + 1);
    setGroups((prev) => prev.map((g) => (g.id === group.id ? { ...g, membersCount: (g.membersCount || 1) + 1 } : g)));
  };

  // Search results dropdown
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; label: string; meta: string; target: PageId }> = [];
    for (const c of courses) {
      if (c.title.toLowerCase().includes(q)) results.push({ id: `c_${c.id}`, label: c.title, meta: t.nav.courses, target: 'courses' });
    }
    for (const l of lectures) {
      if (l.title.toLowerCase().includes(q)) results.push({ id: `l_${l.id}`, label: l.title, meta: t.nav.lectures, target: 'lectures' });
    }
    for (const it of libraryItems) {
      if (it.title.toLowerCase().includes(q)) results.push({ id: `lib_${it.id}`, label: it.title, meta: t.nav.library, target: 'library' });
    }
    for (const f of faculties) {
      if (f.nameAr.toLowerCase().includes(q) || f.nameEn.toLowerCase().includes(q)) {
        results.push({ id: `f_${f.id}`, label: isAr ? f.nameAr : f.nameEn, meta: t.nav.specializations, target: 'specializations' });
      }
    }
    return results.slice(0, 8);
  }, [searchQuery, courses, lectures, libraryItems, faculties, isAr, t.nav]);

  const upcomingTasks = useMemo(() => tasks.filter((tk) => !tk.completed).slice(0, 5), [tasks]);

  const disabledSet = useMemo(() => new Set(siteConfig?.disabledFeatures || []), [siteConfig?.disabledFeatures]);
  const protectedPages = new Set<PageId>(['dashboard', 'profile', 'settings', 'admin']);
  const baseNavItems: Array<{ id: PageId; label: string; icon: React.ReactNode; badge?: string; isAthar?: boolean }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <Home className="w-4 h-4" /> },
    { id: 'courses', label: t.nav.courses, icon: <BookOpen className="w-4 h-4" /> },
    { id: 'lectures', label: t.nav.lectures, icon: <FileText className="w-4 h-4" /> },
    { id: 'quizzes', label: t.nav.quizzes, icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'planner', label: t.nav.planner, icon: <Calendar className="w-4 h-4" /> },
    { id: 'athar', label: t.nav.athar, icon: <ATHARLogo size={18} />, isAthar: true },
    { id: 'voice', label: t.nav.voice, icon: <Mic className="w-4 h-4" /> },
    { id: 'whiteboard', label: t.nav.whiteboard, icon: <PenTool className="w-4 h-4" /> },
    { id: 'library', label: t.nav.library, icon: <Library className="w-4 h-4" /> },
    { id: 'tools', label: t.nav.tools, icon: <Wrench className="w-4 h-4" /> },
    { id: 'specializations', label: t.nav.specializations, icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'community', label: t.nav.community, icon: <Users className="w-4 h-4" /> },
    { id: 'achievements', label: t.nav.achievements, icon: <Award className="w-4 h-4" /> },
    { id: 'profile', label: t.nav.profile, icon: <UserIcon className="w-4 h-4" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="w-4 h-4" /> },
  ];
  if (isAdmin) {
    baseNavItems.push({ id: 'admin', label: t.nav.admin, icon: <ShieldCheck className="w-4 h-4 text-amber-400" /> });
  }
  const navItems = baseNavItems
    .filter((item) => protectedPages.has(item.id) || !disabledSet.has(item.id))
    .map((item) => ({
      ...item,
      label: siteConfig?.navLabels?.[item.id] || item.label,
    }));
  const customNavItems = (siteConfig?.customFeatures || []).filter((f) => f.enabled);

  // Boot / Loading state
  if (!authReady || (firebaseUser && dataLoading && !profile)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 p-6">
        <EDRAKLogo />
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-[#14f1c6]" />
          <span>{isAr ? 'جاري تجهيز مساحتك التعليمية...' : 'Preparing your learning workspace...'}</span>
        </div>
      </div>
    );
  }

  // Unauthenticated view
  if (!firebaseUser || !profile) {
    return (
      <AuthPage
        language={language}
        onToggleLanguage={handleToggleLanguage}
        onAuthComplete={(extra) => {
          pendingExtraRef.current = extra;
          if (extra?.language) setLanguage(extra.language);
        }}
      />
    );
  }

  // Onboarding wizard (first login or user chooses to switch track)
  if (!profile.onboardingComplete || page === 'onboarding') {
    return (
      <OnboardingPage
        language={language}
        faculties={visibleFaculties}
        initialStage={profile.stage}
        initialFacultyId={profile.facultyId}
        initialDepartment={profile.department}
        initialYear={profile.year}
        onComplete={handleCompleteOnboarding}
      />
    );
  }

  // Maintenance mode gate for non-admin users (Owner always retains full access)
  if (siteConfig?.maintenanceEnabled && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="edrak-glass rounded-3xl p-8 max-w-md w-full text-center space-y-4 border border-amber-400/35">
          <EDRAKLogo titleEn={siteConfig.brandTitleEn} titleAr={siteConfig.brandTitleAr} className="justify-center" />
          <div className="inline-flex px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-bold">
            {isAr ? 'وضع الصيانة المؤقت' : 'Scheduled Maintenance'}
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">
            {(isAr ? siteConfig.maintenanceMessageAr : siteConfig.maintenanceMessageEn) ||
              (isAr
                ? 'المنصة تحت التحديث والتطوير حاليًا لتقديم تجربة أفضل. سنعود خلال لحظات!'
                : 'The platform is currently undergoing updates. We will be back shortly!')}
          </p>
          <button
            onClick={handleSignOut}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
          >
            {t.signOut}
          </button>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between">
        <button onClick={() => navigate('dashboard')} className="cursor-pointer text-start">
          <EDRAKLogo compact titleEn={siteConfig?.brandTitleEn} titleAr={siteConfig?.brandTitleAr} />
        </button>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto edrak-scroll px-3 py-3 space-y-1">
        {navItems.map((item) => {
          const active = !activeCustomFeature && page === item.id;
          return (
            <button
              key={item.id}
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-emerald-500/15 text-[#5eead4] border border-[#14f1c6]/35 shadow-[0_0_20px_-8px_rgba(20,241,198,0.4)]'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
              }`}
            >
              <span className="shrink-0 flex items-center justify-center w-5 h-5">{item.icon}</span>
              <span className="truncate">{item.label}</span>
              {item.isAthar && (
                <span className="ms-auto w-2 h-2 rounded-full bg-[#14f1c6] shadow-[0_0_8px_#14f1c6]" />
              )}
            </button>
          );
        })}

        {customNavItems.length > 0 && (
          <div className="pt-2 mt-2 border-t border-white/10 space-y-1">
            {customNavItems.map((cf) => {
              const active = activeCustomFeature?.id === cf.id;
              return (
                <button
                  key={cf.id}
                  onClick={() => {
                    if (cf.url && /^https?:\/\//i.test(cf.url) && !cf.content) {
                      window.open(cf.url, '_blank', 'noopener,noreferrer');
                    } else {
                      setActiveCustomFeature(cf);
                    }
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-400/35'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="truncate">{isAr ? cf.labelAr : cf.labelEn || cf.labelAr}</span>
                  {cf.url && <ExternalLink className="w-3 h-3 text-slate-400 ms-auto shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2">
        <div className="flex items-center gap-2">
          {siteConfig?.showThemeToggle !== false && (
            <button
              onClick={handleToggleTheme}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-violet-300" />}
              <span>{theme === 'dark' ? t.lightMode : t.darkMode}</span>
            </button>
          )}
          <button
            onClick={handleSignOut}
            className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-400/20 cursor-pointer"
            title={t.signOut}
            aria-label={t.signOut}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        {(siteConfig?.whatsappUrl || siteConfig?.telegramUrl || siteConfig?.youtubeUrl || siteConfig?.supportEmail) && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-[#5eead4]">
            {siteConfig.whatsappUrl && /^https?:\/\//i.test(siteConfig.whatsappUrl) && (
              <a href={siteConfig.whatsappUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">WhatsApp</a>
            )}
            {siteConfig.telegramUrl && /^https?:\/\//i.test(siteConfig.telegramUrl) && (
              <a href={siteConfig.telegramUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">Telegram</a>
            )}
            {siteConfig.youtubeUrl && /^https?:\/\//i.test(siteConfig.youtubeUrl) && (
              <a href={siteConfig.youtubeUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">YouTube</a>
            )}
            {siteConfig.supportEmail && (
              <a href={`mailto:${siteConfig.supportEmail}`} className="hover:underline">{isAr ? 'الدعم' : 'Support'}</a>
            )}
          </div>
        )}
        <p className="text-[11px] text-center text-slate-400 pt-1">
          {(isAr ? siteConfig?.footerQuoteAr : siteConfig?.footerQuoteEn) || t.footerQuote}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen edrak-sidebar z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] h-full edrak-sidebar shadow-2xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 edrak-glass border-b border-white/10 rounded-none px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Quick Search */}
            {siteConfig?.showTopSearch !== false && (
            <div className="relative flex-1 max-w-md hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-black/35 border border-white/10 focus:border-[#14f1c6]/50 rounded-xl ps-9 pe-3 py-2 text-sm outline-none transition-colors"
              />
              {searchOpen && searchResults.length > 0 && (
                <div className="absolute top-full mt-2 inset-x-0 edrak-glass rounded-xl border border-white/15 shadow-2xl overflow-hidden z-40">
                  {searchResults.map((r) => (
                    <button
                      key={r.id}
                      onMouseDown={() => navigate(r.target)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-start text-xs hover:bg-white/10 cursor-pointer"
                    >
                      <span className="font-semibold truncate">{r.label}</span>
                      <span className="text-[11px] text-[#5eead4] shrink-0">{r.meta}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Smart Builder Action */}
            {!disabledSet.has('smartBuilder') && (
              <button
                onClick={() => setBuilderOpen(true)}
                className="edrak-btn-primary px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.smartBuilder}</span>
              </button>
            )}

            {/* Notifications Bell */}
            {siteConfig?.showNotificationsBell !== false && (
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                className="relative p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 text-slate-200" />
                {upcomingTasks.length > 0 && (
                  <span className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-amber-400" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute top-full mt-2 end-0 w-72 edrak-glass rounded-2xl border border-white/15 shadow-2xl p-3 space-y-2 z-40">
                  <div className="text-xs font-bold text-slate-200 px-1">
                    {isAr ? 'التنبيهات والمهام القادمة' : 'Upcoming Tasks'}
                  </div>
                  {upcomingTasks.length === 0 ? (
                    <div className="text-xs text-slate-400 p-3 text-center">
                      {isAr ? 'لا توجد مهام معلقة حالياً' : 'No pending tasks'}
                    </div>
                  ) : (
                    upcomingTasks.map((tk) => (
                      <button
                        key={tk.id}
                        onClick={() => navigate('planner')}
                        className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-start cursor-pointer"
                      >
                        <div className="text-xs font-semibold truncate">{tk.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{tk.dueDate}</div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
            )}

            {/* Language Toggle */}
            {siteConfig?.showLanguageToggle !== false && (
            <button
              onClick={handleToggleLanguage}
              className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              title={isAr ? 'Switch to English' : 'التحويل إلى العربية'}
            >
              <Globe className="w-3.5 h-3.5 text-[#14f1c6]" />
              <span>{isAr ? 'EN' : 'ع'}</span>
            </button>
            )}

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 ps-1.5 pe-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-emerald-500/20 border border-[#14f1c6]/40 flex items-center justify-center text-[#14f1c6] text-xs font-bold overflow-hidden shrink-0">
                  {profile.photoURL ? (
                    <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    (profile.displayName || 'S').slice(0, 1).toUpperCase()
                  )}
                </div>
                <span className="hidden md:inline text-xs font-semibold max-w-[110px] truncate">{profile.displayName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:inline" />
              </button>
              {userMenuOpen && (
                <div className="absolute top-full mt-2 end-0 w-52 edrak-glass rounded-2xl border border-white/15 shadow-2xl p-2 space-y-1 z-40">
                  <div className="px-3 py-2 border-b border-white/10 mb-1">
                    <div className="text-xs font-bold truncate">{profile.displayName}</div>
                    <div className="text-[11px] text-[#5eead4] truncate">{profile.facultyName || profile.email}</div>
                  </div>
                  <button onClick={() => navigate('profile')} className="w-full text-start px-3 py-2 rounded-xl hover:bg-white/10 text-xs flex items-center gap-2 cursor-pointer">
                    <UserIcon className="w-3.5 h-3.5" />
                    {t.nav.profile}
                  </button>
                  <button onClick={() => navigate('onboarding')} className="w-full text-start px-3 py-2 rounded-xl hover:bg-white/10 text-xs flex items-center gap-2 cursor-pointer">
                    <GraduationCap className="w-3.5 h-3.5" />
                    {isAr ? 'تغيير الكلية والتخصص' : 'Change Track'}
                  </button>
                  <button onClick={() => navigate('settings')} className="w-full text-start px-3 py-2 rounded-xl hover:bg-white/10 text-xs flex items-center gap-2 cursor-pointer">
                    <Settings className="w-3.5 h-3.5" />
                    {t.nav.settings}
                  </button>
                  <button onClick={handleSignOut} className="w-full text-start px-3 py-2 rounded-xl hover:bg-red-500/15 text-red-300 text-xs flex items-center gap-2 cursor-pointer">
                    <LogOut className="w-3.5 h-3.5" />
                    {t.signOut}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Global Error Banner */}
        {globalError && (
          <div className="mx-4 lg:mx-6 mt-4 p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {globalError}
            </span>
            <button onClick={() => setGlobalError('')} className="p-1 hover:bg-white/10 rounded-lg cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Page Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-4">
          {siteConfig?.announcementEnabled && siteConfig?.announcementText && (() => {
            const toneClass =
              siteConfig.announcementTone === 'teal'
                ? 'border-[#14f1c6]/40 bg-emerald-500/10 text-emerald-200'
                : siteConfig.announcementTone === 'red'
                ? 'border-red-400/40 bg-red-500/10 text-red-200'
                : siteConfig.announcementTone === 'violet'
                ? 'border-violet-400/40 bg-violet-500/10 text-violet-200'
                : 'border-amber-400/35 bg-amber-500/10 text-amber-200';
            return (
              <div className={`rounded-2xl border px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${toneClass}`}>
                <span className="flex items-center gap-2 font-medium">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  {siteConfig.announcementText}
                </span>
                {siteConfig.announcementUrl && /^https?:\/\//i.test(siteConfig.announcementUrl) && (
                  <a
                    href={siteConfig.announcementUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold underline"
                  >
                    {isAr ? 'التفاصيل' : 'Details'}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            );
          })()}

          {activeCustomFeature ? (
            <div className="edrak-glass rounded-2xl p-6 lg:p-8 space-y-4 border border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h1 className="text-2xl font-bold flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-amber-400" />
                    {isAr ? activeCustomFeature.labelAr : activeCustomFeature.labelEn || activeCustomFeature.labelAr}
                  </h1>
                  {activeCustomFeature.description && (
                    <p className="text-sm text-slate-400 mt-1">{activeCustomFeature.description}</p>
                  )}
                </div>
                <button
                  onClick={() => setActiveCustomFeature(null)}
                  className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'العودة للرئيسية' : 'Back to Dashboard'}
                </button>
              </div>
              {activeCustomFeature.content && (
                <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {activeCustomFeature.content}
                </div>
              )}
              {activeCustomFeature.url && /^https?:\/\//i.test(activeCustomFeature.url) && (
                <a
                  href={activeCustomFeature.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 edrak-btn-primary px-5 py-2.5 rounded-xl text-xs font-bold"
                >
                  <ExternalLink className="w-4 h-4" />
                  {isAr ? 'فتح الرابط الخارجي' : 'Open External Link'}
                </a>
              )}
            </div>
          ) : (
          <>
          {page === 'dashboard' && (
            <DashboardPage
              language={language}
              profile={profile}
              faculty={currentFaculty}
              courses={courses}
              lectures={lectures}
              quizzes={quizzes}
              tasks={tasks}
              heroTitle={isAr ? siteConfig?.heroTitleAr : siteConfig?.heroTitleEn}
              heroSubtitle={isAr ? siteConfig?.heroSubtitleAr : siteConfig?.heroSubtitleEn}
              heroCta={isAr ? siteConfig?.heroCtaAr : siteConfig?.heroCtaEn}
              textOverrides={siteConfig?.textOverrides}
              customDashboardCards={siteConfig?.customDashboardCards}
              showQuickAccess={siteConfig?.showDashboardQuickAccess !== false}
              showFaculties={siteConfig?.showDashboardFaculties !== false}
              showTasks={siteConfig?.showDashboardTasks !== false}
              onNavigate={navigate}
              onToggleTask={(task) => void onUpdateTask(task.id, { completed: !task.completed })}
            />
          )}

          {(page === 'courses' || page === 'course-detail') && (
            <CoursesPage
              language={language}
              courses={courses}
              lectures={lectures}
              onCreate={onCreateCourse}
              onUpdate={onUpdateCourse}
              onDelete={onDeleteCourse}
              onAskAthar={(prompt) => sendToAthar(prompt)}
            />
          )}

          {(page === 'lectures' || page === 'lecture-detail') && (
            <LecturesPage
              language={language}
              courses={courses}
              lectures={lectures}
              onCreate={onCreateLecture}
              onUpdate={onUpdateLecture}
              onDelete={onDeleteLecture}
              onSendToAthar={sendToAthar}
            />
          )}

          {(page === 'quizzes' || page === 'quiz-runner') && (
            <QuizzesPage
              language={language}
              courses={courses}
              quizzes={quizzes}
              savedBooks={libraryItems}
              facultyName={profile.facultyName}
              onCreate={onCreateQuiz}
              onUpdate={onUpdateQuiz}
              onDelete={onDeleteQuiz}
              onSaveToLibrary={onSaveQuickLibraryNote}
              onSendToAthar={(prompt, fileText, fileName) => sendToAthar(prompt, fileText, fileName, fileText ? 'pdf' : 'chat')}
            />
          )}

          {page === 'planner' && (
            <PlannerPage
              language={language}
              courses={courses}
              tasks={tasks}
              weakTopics={memory?.weakTopics}
              onCreate={onCreateTask}
              onUpdate={onUpdateTask}
              onDelete={onDeleteTask}
            />
          )}

          {page === 'athar' && (
            <AtharPage
              key={atharCtx.nonce}
              uid={uid}
              language={language}
              profile={profile}
              faculty={currentFaculty}
              courses={courses}
              savedBooks={libraryItems}
              memory={memory}
              initialPrompt={atharCtx.prompt}
              initialFileText={atharCtx.fileText}
              initialFileName={atharCtx.fileName}
              initialView={atharCtx.view}
              onUpdateMemory={onUpdateMemory}
              onClearMemory={onClearMemory}
              onOpenVoice={openLiveVoice}
              welcomeText={isAr ? siteConfig?.atharWelcomeAr : siteConfig?.atharWelcomeEn}
              extraInstruction={siteConfig?.atharExtraInstruction}
              onSaveToLibrary={onSaveQuickLibraryNote}
            />
          )}

          {page === 'whiteboard' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold">{t.nav.whiteboard}</h1>
                  <p className="text-xs text-slate-400 mt-1">
                    {isAr
                      ? 'سبورة عرض تفاعلية للقراءة فقط — أثَر فقط من يكتب ويرسم عليها بالتزامن مع الشرح الصوتي.'
                      : 'Read-only smart presenter board — only ATHAR writes and draws in sync with voice explanations.'}
                  </p>
                </div>
                <button
                  onClick={() => openLiveVoice()}
                  className="edrak-btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Mic className="w-4 h-4" />
                  {isAr ? 'شرح صوتي متزامن مع أثَر' : 'Live Voice + Board'}
                </button>
              </div>
              <InteractiveWhiteboard language={language} />
            </div>
          )}

          {page === 'library' && (
            <LibraryPage
              language={language}
              courses={courses}
              items={libraryItems}
              onCreate={onCreateLibrary}
              onUpdate={onUpdateLibrary}
              onDelete={onDeleteLibrary}
              onSendToAthar={sendToAthar}
            />
          )}

          {page === 'tools' && (
            <SmartToolsPage
              language={language}
              facultyName={profile.facultyName}
              onSaveToLibrary={onSaveQuickLibraryNote}
              onSendToAthar={(prompt, fileText, fileName) => sendToAthar(prompt, fileText, fileName, 'chat')}
            />
          )}

          {page === 'specializations' && (
            <SpecializationsPage
              language={language}
              faculties={visibleFaculties}
              initialFacultyId={selectedFacultyId || profile.facultyId}
              onSelectAsMyFaculty={async (fac) => {
                await handleSaveProfile({
                  facultyId: fac.id,
                  facultyName: isAr ? fac.nameAr : fac.nameEn,
                  department: fac.departments[0] || '',
                });
              }}
              onAskAthar={(prompt) => sendToAthar(prompt)}
            />
          )}

          {page === 'community' && (
            <CommunityPage
              language={language}
              profile={profile}
              posts={posts}
              groups={groups}
              onCreatePost={onCreatePost}
              onLikePost={onLikePost}
              onDeletePost={onDeletePost}
              onCreateGroup={onCreateGroup}
              onJoinGroup={onJoinGroup}
              onRefresh={refreshCommunity}
            />
          )}

          {page === 'achievements' && (
            <AchievementsPage
              language={language}
              courses={courses}
              lectures={lectures}
              quizzes={quizzes}
              tasks={tasks}
              memory={memory}
              facultyName={profile.facultyName}
            />
          )}

          {page === 'profile' && (
            <ProfilePage
              language={language}
              profile={profile}
              courses={courses}
              onSave={handleSaveProfile}
              onOpenOnboarding={() => setPage('onboarding')}
            />
          )}

          {page === 'settings' && (
            <SettingsPage
              language={language}
              theme={theme}
              profile={profile}
              onToggleLanguage={handleToggleLanguage}
              onToggleTheme={handleToggleTheme}
              onSaveProfile={handleSaveProfile}
              onClearMemory={onClearMemory}
              onSignOut={() => void handleSignOut()}
            />
          )}

          {page === 'admin' && isAdmin && (
            <AdminPage
              language={language}
              currentUserId={uid}
              faculties={faculties}
              siteConfig={siteConfig}
              onRefreshFaculties={refreshFaculties}
              onUpdateSiteConfig={setSiteConfig}
              onRefreshCommunity={refreshCommunity}
            />
          )}

          {page === 'admin' && !isAdmin && (
            <div className="edrak-glass rounded-2xl p-8 text-center max-w-md mx-auto mt-10">
              <ShieldCheck className="w-10 h-10 text-amber-400 mx-auto mb-3" />
              <div className="font-bold">{isAr ? 'هذه الصفحة مخصصة للإدارة فقط' : 'Admin access required'}</div>
            </div>
          )}
          </>
          )}
        </main>
      </div>

      {/* Small Floating Corner ATHAR Orb on non-ATHAR pages */}
      {!voiceOpen && page !== 'athar' && siteConfig?.showFloatingAtharOrb !== false && (
        <div className="fixed bottom-5 end-5 z-40 flex flex-col items-end gap-2">
          {atharOrbOpen && (
            <div className="edrak-glass rounded-2xl border border-[#14f1c6]/35 shadow-2xl p-2 w-52 space-y-1 backdrop-blur-xl">
              <div className="px-2.5 py-1 text-[11px] font-bold text-[#5eead4] flex items-center justify-between">
                <span>{isAr ? 'أثَر | وصول سريع' : 'ATHAR Quick'}</span>
                <button type="button" onClick={() => setAtharOrbOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => sendToAthar('', undefined, undefined, 'chat')}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold flex items-center gap-2 cursor-pointer text-start"
              >
                <MessageSquare className="w-4 h-4 text-[#14f1c6]" />
                <span>{isAr ? 'دردشة أثَر (ChatGPT)' : 'ATHAR Chat'}</span>
              </button>
              <button
                type="button"
                onClick={() => openLiveVoice()}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold flex items-center gap-2 cursor-pointer text-start"
              >
                <Mic className="w-4 h-4 text-sky-400" />
                <span>{isAr ? 'سبورة + صوت مباشر' : 'Live Voice + Board'}</span>
              </button>
              <button
                type="button"
                onClick={() => sendToAthar('', undefined, undefined, 'pdf')}
                className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-xs font-semibold flex items-center gap-2 cursor-pointer text-start"
              >
                <SplitSquareHorizontal className="w-4 h-4 text-violet-400" />
                <span>{isAr ? 'شرح PDF جنبًا إلى جنب' : 'Split PDF Chat'}</span>
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setAtharOrbOpen((v) => !v)}
            title={isAr ? 'افتح أثَر' : 'Open ATHAR'}
            className="w-13 h-13 rounded-full bg-slate-950 border-2 border-[#14f1c6]/70 shadow-[0_0_24px_rgba(20,241,198,0.45)] hover:scale-105 transition flex items-center justify-center cursor-pointer"
          >
            <ATHARLogo size={38} state={atharOrbOpen ? 'speaking' : 'idle'} />
          </button>
        </div>
      )}

      {/* Live Voice Full-Screen Overlay */}
      {voiceOpen && (
        <LiveVoicePage
          language={language}
          profile={profile}
          initialCommands={voiceCommands}
          initialBookTitle={voiceBook?.title}
          initialBookContext={voiceBook?.content}
          savedBooks={libraryItems}
          onSaveBook={async (item) => {
            await onSaveQuickLibraryNote({
              title: item.title,
              content: item.content,
              category: isAr ? 'كتبي المحفوظة' : 'Saved Books',
              kind: item.category,
              fileName: item.fileName,
              mimeType: item.mimeType,
              fileSizeLabel: item.fileSizeLabel,
            });
          }}
          onClose={() => {
            setVoiceOpen(false);
            setVoiceCommands([]);
            setVoiceBook(null);
          }}
        />
      )}

      {/* Smart Builder Modal */}
      <SmartBuilderModal
        open={builderOpen}
        language={language}
        facultyName={profile.facultyName}
        savedTools={savedTools}
        onClose={() => setBuilderOpen(false)}
        onSave={onSaveTool}
        onDelete={onDeleteTool}
        onSaveToLibrary={onSaveQuickLibraryNote}
        onOpenInAthar={(prompt) => sendToAthar(prompt)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EdrakApp />
    </ErrorBoundary>
  );
}
