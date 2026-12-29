import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  Plus,
  Trash2,
  Users,
  Flag,
  GraduationCap,
  Cpu,
  Edit3,
  ToggleLeft,
  ToggleRight,
  Save,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  LayoutDashboard,
  Palette,
  Megaphone,
  MessageSquare,
  Download,
  Upload,
  RotateCcw,
  EyeOff,
  Eye,
  ArrowUp,
  ArrowDown,
  Search,
  Wrench,
  AlertTriangle,
  Link2,
} from 'lucide-react';
import {
  listAllUsersAdmin,
  listReports,
  updateReportStatus,
  deleteContentReport,
  saveFaculty,
  deleteFaculty,
  saveSiteConfig,
  deleteSiteConfig,
  listCommunityPosts,
  deleteCommunityPost,
  listStudyGroups,
  deleteStudyGroup,
  adminUpdateUserRole,
  adminDeleteUserProfile,
} from '../lib/db';
import { api } from '../lib/api';
import { EDITABLE_TEXT_KEYS, TRANSLATIONS } from '../lib/i18n';
import { makeSafeId } from '../lib/firebase';
import type {
  AccentTheme,
  CommunityPost,
  ContentReport,
  CustomDashboardCard,
  CustomFeatureItem,
  Faculty,
  Language,
  SiteConfig,
  StudyGroup,
  UserProfile,
} from '../types/edrak';

interface AdminPageProps {
  language: Language;
  currentUserId: string;
  faculties: Faculty[];
  siteConfig: SiteConfig | null;
  onRefreshFaculties: () => Promise<void>;
  onUpdateSiteConfig: (cfg: SiteConfig | null) => void;
  onRefreshCommunity: () => Promise<void>;
}

const FEATURE_LIST = [
  { id: 'courses', ar: 'موادي', en: 'My Courses' },
  { id: 'lectures', ar: 'محاضراتي', en: 'My Lectures' },
  { id: 'quizzes', ar: 'الملخصات والاختبارات', en: 'Summaries & Exams' },
  { id: 'planner', ar: 'خطة مذاكرتي', en: 'Study Plan' },
  { id: 'athar', ar: 'أثَر | المدرس الذكي', en: 'ATHAR Tutor' },
  { id: 'voice', ar: 'المحادثة الصوتية + السبورة', en: 'Live Voice + Board' },
  { id: 'whiteboard', ar: 'السبورة الذكية', en: 'Smart Whiteboard' },
  { id: 'library', ar: 'مكتبة المعرفة', en: 'Knowledge Library' },
  { id: 'tools', ar: 'الأدوات الذكية', en: 'Smart Tools' },
  { id: 'specializations', ar: 'مركز التخصصات والكليات', en: 'Specializations Hub' },
  { id: 'community', ar: 'مجتمع إدراك', en: 'Community' },
  { id: 'achievements', ar: 'إنجازاتي', en: 'Achievements' },
  { id: 'smartBuilder', ar: 'زر صانعك الذكي', en: 'Smart Builder Button' },
];

const ACCENT_PRESETS: Array<{ id: AccentTheme; labelAr: string; labelEn: string; swatch: string }> = [
  { id: 'teal', labelAr: 'تركواز إدراك (الافتراضي)', labelEn: 'EDRAK Teal', swatch: 'bg-[#14f1c6]' },
  { id: 'violet', labelAr: 'بنفسجي ملكي', labelEn: 'Royal Violet', swatch: 'bg-violet-500' },
  { id: 'blue', labelAr: 'أزرق سماوي', labelEn: 'Sky Blue', swatch: 'bg-sky-500' },
  { id: 'amber', labelAr: 'ذهبي فاخر', labelEn: 'Luxury Gold', swatch: 'bg-amber-500' },
  { id: 'rose', labelAr: 'وردي نيون', labelEn: 'Neon Rose', swatch: 'bg-rose-500' },
];

const TONE_OPTIONS: Array<{ id: 'amber' | 'teal' | 'red' | 'violet'; ar: string; en: string }> = [
  { id: 'amber', ar: 'تنبيه ذهبي', en: 'Gold Notice' },
  { id: 'teal', ar: 'معلومة تركواز', en: 'Teal Info' },
  { id: 'red', ar: 'عاجل أحمر', en: 'Urgent Red' },
  { id: 'violet', ar: 'جديد بنفسجي', en: 'New Violet' },
];

type TabId =
  | 'overview'
  | 'editor'
  | 'banners'
  | 'appearance'
  | 'features'
  | 'custom'
  | 'faculties'
  | 'community'
  | 'users'
  | 'reports';

const toSafeDraft = (s: SiteConfig | null): Omit<SiteConfig, 'id' | 'updatedAt'> => ({
  brandTitleAr: s?.brandTitleAr || '',
  brandTitleEn: s?.brandTitleEn || '',
  heroTitleAr: s?.heroTitleAr || '',
  heroTitleEn: s?.heroTitleEn || '',
  heroSubtitleAr: s?.heroSubtitleAr || '',
  heroSubtitleEn: s?.heroSubtitleEn || '',
  heroCtaAr: s?.heroCtaAr || '',
  heroCtaEn: s?.heroCtaEn || '',
  atharWelcomeAr: s?.atharWelcomeAr || '',
  atharWelcomeEn: s?.atharWelcomeEn || '',
  atharExtraInstruction: s?.atharExtraInstruction || '',
  footerQuoteAr: s?.footerQuoteAr || '',
  footerQuoteEn: s?.footerQuoteEn || '',
  announcementEnabled: Boolean(s?.announcementEnabled),
  announcementText: s?.announcementText || '',
  announcementTone: s?.announcementTone || 'amber',
  announcementUrl: s?.announcementUrl || '',
  maintenanceEnabled: Boolean(s?.maintenanceEnabled),
  maintenanceMessageAr: s?.maintenanceMessageAr || '',
  maintenanceMessageEn: s?.maintenanceMessageEn || '',
  accentTheme: s?.accentTheme || 'teal',
  showFloatingAtharOrb: s?.showFloatingAtharOrb !== false,
  showTopSearch: s?.showTopSearch !== false,
  showNotificationsBell: s?.showNotificationsBell !== false,
  showLanguageToggle: s?.showLanguageToggle !== false,
  showThemeToggle: s?.showThemeToggle !== false,
  showDashboardFaculties: s?.showDashboardFaculties !== false,
  showDashboardQuickAccess: s?.showDashboardQuickAccess !== false,
  showDashboardTasks: s?.showDashboardTasks !== false,
  supportEmail: s?.supportEmail || '',
  whatsappUrl: s?.whatsappUrl || '',
  telegramUrl: s?.telegramUrl || '',
  youtubeUrl: s?.youtubeUrl || '',
  disabledFeatures: s?.disabledFeatures || [],
  hiddenFaculties: s?.hiddenFaculties || [],
  navLabels: s?.navLabels || {},
  textOverrides: s?.textOverrides || {},
  customFeatures: s?.customFeatures || [],
  customDashboardCards: s?.customDashboardCards || [],
});

export function AdminPage({
  language,
  currentUserId,
  faculties,
  siteConfig,
  onRefreshFaculties,
  onUpdateSiteConfig,
  onRefreshCommunity,
}: AdminPageProps) {
  const isAr = language === 'ar';
  const importRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<TabId>('overview');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [reports, setReports] = useState<ContentReport[]>([]);
  const [aiProviders, setAiProviders] = useState<
    Array<{ id: string; name: string; configured: boolean; models: Record<string, string> }>
  >([]);

  const [err, setErr] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);

  const [cfg, setCfg] = useState<Omit<SiteConfig, 'id' | 'updatedAt'>>(() => toSafeDraft(siteConfig));
  const [textFilter, setTextFilter] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [facultySearch, setFacultySearch] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<UserProfile | null>(null);

  // Custom Sidebar Feature form
  const [editingCfId, setEditingCfId] = useState<string | null>(null);
  const [cfLabelAr, setCfLabelAr] = useState('');
  const [cfLabelEn, setCfLabelEn] = useState('');
  const [cfDesc, setCfDesc] = useState('');
  const [cfUrl, setCfUrl] = useState('');
  const [cfContent, setCfContent] = useState('');

  // Custom Dashboard Card form
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardTitleAr, setCardTitleAr] = useState('');
  const [cardTitleEn, setCardTitleEn] = useState('');
  const [cardBody, setCardBody] = useState('');
  const [cardCta, setCardCta] = useState('');
  const [cardUrl, setCardUrl] = useState('');

  // Faculty form
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [descAr, setDescAr] = useState('');
  const [deptsText, setDeptsText] = useState('');
  const [coursesText, setCoursesText] = useState('');
  const [accent, setAccent] = useState<Faculty['accent']>('teal');

  useEffect(() => {
    setCfg(toSafeDraft(siteConfig));
  }, [siteConfig]);

  useEffect(() => {
    api.aiStatus().then((r) => setAiProviders(r.providers)).catch(() => {});
    listAllUsersAdmin().then(setUsers).catch((e) => setErr(e.message));
    listReports().then(setReports).catch(() => {});
    listCommunityPosts().then(setPosts).catch(() => {});
    listStudyGroups().then(setGroups).catch(() => {});
  }, []);

  const flashSuccess = (msg: string) => {
    setSavedMsg(msg);
    window.setTimeout(() => setSavedMsg(''), 3200);
  };

  const persistConfig = async (nextCfg: Omit<SiteConfig, 'id' | 'updatedAt'>, msg?: string) => {
    setSavingCfg(true);
    setErr('');
    try {
      await saveSiteConfig(nextCfg);
      setCfg(nextCfg);
      onUpdateSiteConfig({ ...nextCfg, id: 'main' });
      flashSuccess(msg || (isAr ? 'تم حفظ وتطبيق التعديلات على الموقع فورًا!' : 'Changes saved & applied live!'));
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setSavingCfg(false);
    }
  };

  const handleResetAllConfig = async () => {
    setSavingCfg(true);
    setErr('');
    try {
      await deleteSiteConfig();
      const empty = toSafeDraft(null);
      setCfg(empty);
      onUpdateSiteConfig(null);
      setConfirmReset(false);
      flashSuccess(isAr ? 'تمت استعادة الإعدادات الافتراضية للموقع بالكامل.' : 'All settings reset to default.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setSavingCfg(false);
    }
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edrak-site-config-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<SiteConfig>;
      const merged: Omit<SiteConfig, 'id' | 'updatedAt'> = {
        ...toSafeDraft(parsed as SiteConfig),
      };
      await persistConfig(merged, isAr ? 'تم استيراد النسخة الاحتياطية وتطبيقها فورًا!' : 'Backup imported & applied!');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : isAr ? 'ملف النسخة الاحتياطية غير صالح.' : 'Invalid backup file.');
    }
  };

  const toggleFeature = (id: string) => {
    const disabled = new Set(cfg.disabledFeatures || []);
    if (disabled.has(id)) disabled.delete(id);
    else disabled.add(id);
    setCfg((prev) => ({ ...prev, disabledFeatures: Array.from(disabled) }));
  };

  const toggleHiddenFaculty = async (facId: string) => {
    const hidden = new Set(cfg.hiddenFaculties || []);
    if (hidden.has(facId)) hidden.delete(facId);
    else hidden.add(facId);
    await persistConfig(
      { ...cfg, hiddenFaculties: Array.from(hidden) },
      isAr ? 'تم تحديث ظهور الكلية فورًا!' : 'Faculty visibility updated!'
    );
  };

  const handleSaveCustomFeature = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfLabelAr.trim()) return;
    const trimmedUrl = cfUrl.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      setErr(isAr ? 'يجب أن يبدأ الرابط الخارجي بـ https:// أو http://' : 'External URL must start with https:// or http://');
      return;
    }
    const list = [...(cfg.customFeatures || [])];
    if (editingCfId) {
      const idx = list.findIndex((x) => x.id === editingCfId);
      if (idx >= 0) {
        list[idx] = {
          ...list[idx],
          labelAr: cfLabelAr.trim(),
          labelEn: cfLabelEn.trim() || cfLabelAr.trim(),
          description: cfDesc.trim(),
          url: trimmedUrl,
          content: cfContent.trim(),
        };
      }
    } else {
      const item: CustomFeatureItem = {
        id: makeSafeId('feat'),
        labelAr: cfLabelAr.trim(),
        labelEn: cfLabelEn.trim() || cfLabelAr.trim(),
        description: cfDesc.trim(),
        url: trimmedUrl,
        content: cfContent.trim(),
        enabled: true,
      };
      list.push(item);
    }
    void persistConfig({ ...cfg, customFeatures: list }, editingCfId ? (isAr ? 'تم تحديث الميزة!' : 'Feature updated!') : (isAr ? 'تمت إضافة الميزة الجديدة للقائمة الجانبية!' : 'Custom feature added!'));
    setEditingCfId(null);
    setCfLabelAr('');
    setCfLabelEn('');
    setCfDesc('');
    setCfUrl('');
    setCfContent('');
  };

  const moveCustomFeature = (idx: number, dir: -1 | 1) => {
    const list = [...(cfg.customFeatures || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    void persistConfig({ ...cfg, customFeatures: list });
  };

  const handleSaveDashboardCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardTitleAr.trim()) return;
    const trimmedUrl = cardUrl.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      setErr(isAr ? 'يجب أن يبدأ الرابط الخارجي بـ https:// أو http://' : 'External URL must start with https:// or http://');
      return;
    }
    const list = [...(cfg.customDashboardCards || [])];
    if (editingCardId) {
      const idx = list.findIndex((x) => x.id === editingCardId);
      if (idx >= 0) {
        list[idx] = {
          ...list[idx],
          titleAr: cardTitleAr.trim(),
          titleEn: cardTitleEn.trim() || cardTitleAr.trim(),
          body: cardBody.trim(),
          ctaLabel: cardCta.trim(),
          url: trimmedUrl,
        };
      }
    } else {
      const card: CustomDashboardCard = {
        id: makeSafeId('card'),
        titleAr: cardTitleAr.trim(),
        titleEn: cardTitleEn.trim() || cardTitleAr.trim(),
        body: cardBody.trim(),
        ctaLabel: cardCta.trim(),
        url: trimmedUrl,
        enabled: true,
      };
      list.push(card);
    }
    void persistConfig(
      { ...cfg, customDashboardCards: list },
      editingCardId ? (isAr ? 'تم تحديث البطاقة!' : 'Card updated!') : (isAr ? 'تمت إضافة البطاقة للرئيسية!' : 'Dashboard card added!')
    );
    setEditingCardId(null);
    setCardTitleAr('');
    setCardTitleEn('');
    setCardBody('');
    setCardCta('');
    setCardUrl('');
  };

  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() || !nameEn.trim()) return;
    setErr('');
    try {
      const fac: Faculty = {
        id: makeSafeId('fac'),
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim(),
        descriptionAr: descAr.trim(),
        descriptionEn: descAr.trim(),
        accent,
        iconKey: 'graduation',
        departments: deptsText.split(',').map((s) => s.trim()).filter(Boolean),
        defaultCourses: coursesText.split(',').map((s) => s.trim()).filter(Boolean),
        tools: [],
        references: [],
      };
      await saveFaculty(fac, true);
      await onRefreshFaculties();
      setNameAr('');
      setNameEn('');
      setDescAr('');
      setDeptsText('');
      setCoursesText('');
      flashSuccess(isAr ? 'تمت إضافة الكلية بنجاح!' : 'Faculty added!');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    }
  };

  const handleDeleteFaculty = async (id: string) => {
    try {
      await deleteFaculty(id);
      await onRefreshFaculties();
      flashSuccess(isAr ? 'تم حذف الكلية المخصصة.' : 'Custom faculty deleted.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    }
  };

  const handleDeletePost = async (id: string) => {
    try {
      await deleteCommunityPost(id);
      setPosts((prev) => prev.filter((p) => p.id !== id));
      await onRefreshCommunity();
      flashSuccess(isAr ? 'تم حذف المنشور نهائيًا.' : 'Post deleted.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    }
  };

  const handleDeleteGroup = async (id: string) => {
    try {
      await deleteStudyGroup(id);
      setGroups((prev) => prev.filter((g) => g.id !== id));
      await onRefreshCommunity();
      flashSuccess(isAr ? 'تم حذف المجموعة نهائيًا.' : 'Group deleted.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    }
  };

  const handleToggleUserRole = async (u: UserProfile) => {
    if (u.uid === currentUserId) return;
    const nextRole: 'student' | 'admin' = u.role === 'admin' ? 'student' : 'admin';
    try {
      await adminUpdateUserRole(u.uid, nextRole);
      setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, role: nextRole } : x)));
      flashSuccess(isAr ? `تم تغيير صلاحية ${u.displayName} إلى ${nextRole === 'admin' ? 'مشرف' : 'طالب'}.` : 'User role updated.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!confirmDeleteUser) return;
    try {
      await adminDeleteUserProfile(confirmDeleteUser.uid);
      setUsers((prev) => prev.filter((x) => x.uid !== confirmDeleteUser.uid));
      setConfirmDeleteUser(null);
      flashSuccess(isAr ? 'تم حذف حساب المستخدم من قاعدة البيانات.' : 'User profile deleted.');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    }
  };

  const filteredTextKeys = useMemo(() => {
    const q = textFilter.trim().toLowerCase();
    if (!q) return EDITABLE_TEXT_KEYS;
    return EDITABLE_TEXT_KEYS.filter(
      (item) =>
        item.labelAr.toLowerCase().includes(q) ||
        item.labelEn.toLowerCase().includes(q) ||
        TRANSLATIONS.ar[item.key].toLowerCase().includes(q) ||
        TRANSLATIONS.en[item.key].toLowerCase().includes(q)
    );
  }, [textFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.facultyName || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredFaculties = useMemo(() => {
    const q = facultySearch.trim().toLowerCase();
    if (!q) return faculties;
    return faculties.filter(
      (f) => f.nameAr.toLowerCase().includes(q) || f.nameEn.toLowerCase().includes(q)
    );
  }, [faculties, facultySearch]);

  const disabledCount = (cfg.disabledFeatures || []).length;
  const hiddenFacultiesCount = (cfg.hiddenFaculties || []).length;
  const customCount = (cfg.customFeatures || []).length + (cfg.customDashboardCards || []).length;
  const overridesCount = Object.values(cfg.textOverrides || {}).filter((v) => v && v.trim()).length;

  const tabs: Array<{ id: TabId; icon: React.ComponentType<{ className?: string }>; label: string }> = [
    { id: 'overview', icon: LayoutDashboard, label: isAr ? 'نظرة عامة والنشر' : 'Overview' },
    { id: 'editor', icon: Edit3, label: isAr ? 'تعديل كل النصوص' : 'All Texts' },
    { id: 'banners', icon: Megaphone, label: isAr ? 'الإعلانات والصيانة' : 'Banners & Maintenance' },
    { id: 'appearance', icon: Palette, label: isAr ? 'المظهر والألوان' : 'Appearance' },
    { id: 'features', icon: ToggleRight, label: isAr ? 'تشغيل / إيقاف الميزات' : 'Feature Flags' },
    { id: 'custom', icon: Sparkles, label: isAr ? `إضافة أقسام وبطاقات (${customCount})` : `Custom (${customCount})` },
    { id: 'faculties', icon: GraduationCap, label: isAr ? `الكليات (${faculties.length})` : `Faculties (${faculties.length})` },
    { id: 'community', icon: MessageSquare, label: isAr ? `المجتمع (${posts.length + groups.length})` : `Community` },
    { id: 'users', icon: Users, label: isAr ? `المستخدمون (${users.length})` : `Users (${users.length})` },
    { id: 'reports', icon: Flag, label: isAr ? `البلاغات وأثَر (${reports.length})` : `Reports & AI` },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-7 h-7 text-amber-400" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">
              {isAr ? 'مركز القيادة الكامل للمالك' : 'Owner Full Command Center'}
            </h1>
            <p className="text-xs text-slate-400">
              {isAr
                ? 'الموقع بالكامل تحت تحكمك: عدّل أو احذف أي كلمة، أخفِ أو فعّل أي ميزة، أضف أقسامًا وبطاقات جديدة، وتحكّم بالألوان والصيانة والمجتمع فورًا.'
                : 'Total site control: edit or remove any text, toggle any feature, build custom sections/cards, manage themes, maintenance, community, and users.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={savingCfg}
          onClick={() => void persistConfig(cfg)}
          className="edrak-btn-primary px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {savingCfg ? (isAr ? 'جارٍ الحفظ...' : 'Saving...') : (isAr ? 'حفظ وتطبيق الكل فورًا' : 'Save & Apply All')}
        </button>
      </div>

      {err && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/35 text-xs text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}
      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap cursor-pointer transition ${
                tab === item.id
                  ? 'bg-amber-400/20 border-amber-400/55 text-amber-200 shadow-[0_0_16px_-6px_rgba(245,185,66,0.45)]'
                  : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ===== TAB 1: OVERVIEW & LAUNCH READINESS ===== */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: isAr ? 'المستخدمون' : 'Users', value: users.length, tone: 'text-[#14f1c6]' },
              { label: isAr ? 'الكليات' : 'Faculties', value: faculties.length, tone: 'text-sky-400' },
              { label: isAr ? 'منشورات المجتمع' : 'Posts', value: posts.length, tone: 'text-violet-400' },
              { label: isAr ? 'مجموعات المذاكرة' : 'Groups', value: groups.length, tone: 'text-emerald-400' },
              { label: isAr ? 'ميزات موقوفة' : 'Disabled', value: disabledCount, tone: disabledCount > 0 ? 'text-amber-400' : 'text-slate-300' },
              { label: isAr ? 'إضافات مخصصة' : 'Custom Items', value: customCount, tone: 'text-amber-300' },
            ].map((stat) => (
              <div key={stat.label} className="edrak-glass rounded-2xl p-4 text-center space-y-1">
                <div className={`text-2xl font-extrabold tabular-nums ${stat.tone}`}>{stat.value}</div>
                <div className="text-[11px] text-slate-400">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Quick Master Switches */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="edrak-glass rounded-2xl p-5 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-amber-400" />
                  {isAr ? 'وضع الصيانة الشامل' : 'Site Maintenance Mode'}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {isAr
                    ? 'يغلق الموقع مؤقتًا أمام الطلاب ويعرض رسالة صيانة، بينما تظل أنت المالك داخلًا بكامل الصلاحيات.'
                    : 'Locks the app for students with a maintenance message while you keep full admin access.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void persistConfig({ ...cfg, maintenanceEnabled: !cfg.maintenanceEnabled })}
                className="cursor-pointer shrink-0"
              >
                {cfg.maintenanceEnabled ? (
                  <ToggleRight className="w-10 h-10 text-amber-400" />
                ) : (
                  <ToggleLeft className="w-10 h-10 text-slate-500" />
                )}
              </button>
            </div>

            <div className="edrak-glass rounded-2xl p-5 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#14f1c6]" />
                  {isAr ? 'شريط الإعلانات العلوي' : 'Top Announcement Bar'}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {isAr
                    ? 'فعّل أو أخفِ رسالة التنبيه أو الأخبار المهمة التي تظهر أعلى كل صفحات الموقع.'
                    : 'Show or hide the top banner visible across every page.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void persistConfig({ ...cfg, announcementEnabled: !cfg.announcementEnabled })}
                className="cursor-pointer shrink-0"
              >
                {cfg.announcementEnabled ? (
                  <ToggleRight className="w-10 h-10 text-[#14f1c6]" />
                ) : (
                  <ToggleLeft className="w-10 h-10 text-slate-500" />
                )}
              </button>
            </div>
          </div>

          {/* Launch Readiness Summary */}
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#5eead4]">
              {isAr ? 'قائمة مراجعة جاهزية النشر النهائي' : 'Final Launch Readiness'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {[
                { ok: aiProviders.some((p) => p.configured), text: isAr ? 'اتصال الذكاء الاصطناعي (أثَر والاختبارات) مفعّل' : 'AI engine configured' },
                { ok: !cfg.maintenanceEnabled, text: isAr ? 'الموقع مفتوح للطلاب (وضع الصيانة مغلق)' : 'Site open (Maintenance OFF)' },
                { ok: true, text: isAr ? `إصلاح التخصصات: ${faculties.length - hiddenFacultiesCount} كلية ظاهرة للطلاب` : `${faculties.length - hiddenFacultiesCount} faculties visible` },
                { ok: reports.filter((r) => r.status === 'open').length === 0, text: isAr ? `البلاغات المفتوحة: ${reports.filter((r) => r.status === 'open').length}` : `Open reports: ${reports.filter((r) => r.status === 'open').length}` },
                { ok: true, text: isAr ? `النصوص المخصصة المعدّلة: ${overridesCount}` : `Custom text overrides: ${overridesCount}` },
                { ok: true, text: isAr ? `الأقسام والبطاقات المضافة يدويًا: ${customCount}` : `Custom sections/cards: ${customCount}` },
              ].map((chk) => (
                <div key={chk.text} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center gap-2">
                  <CheckCircle2 className={`w-4 h-4 shrink-0 ${chk.ok ? 'text-[#14f1c6]' : 'text-amber-400'}`} />
                  <span className="text-slate-200">{chk.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Backup, Import & Reset */}
          <div className="edrak-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-bold text-sm">{isAr ? 'النسخ الاحتياطي وإعادة الضبط' : 'Backup, Import & Reset'}</div>
              <div className="text-xs text-slate-400 mt-0.5">
                {isAr ? 'احفظ نسخة من كل إعداداتك ونصوصك أو استعدها أو أعد الموقع للحالة الأصلية.' : 'Export/import your site configuration JSON or reset everything to defaults.'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#14f1c6]" />
                {isAr ? 'تصدير نسخة' : 'Export JSON'}
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-sky-400" />
                {isAr ? 'استيراد نسخة' : 'Import JSON'}
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportBackup(f);
                  e.target.value = '';
                }}
              />
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-400/30 text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {isAr ? 'إعادة ضبط الكل' : 'Reset All'}
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleResetAllConfig()}
                    className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'تأكيد المسح' : 'Confirm Reset'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-2 rounded-xl bg-white/10 text-xs cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 2: EDIT ALL TEXTS ===== */}
      {tab === 'editor' && (
        <div className="space-y-5">
          {/* Core Identity & Headlines */}
          <div className="edrak-glass rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#5eead4]">
              {isAr ? 'الهوية والعناوين الرئيسية للموقع' : 'Core Brand & Headlines'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'اسم المنصة (عربي)' : 'Brand Name (AR)'}</span>
                <input value={cfg.brandTitleAr || ''} onChange={(e) => setCfg({ ...cfg, brandTitleAr: e.target.value })} placeholder="إدراك" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'اسم المنصة (إنجليزي)' : 'Brand Name (EN)'}</span>
                <input value={cfg.brandTitleEn || ''} onChange={(e) => setCfg({ ...cfg, brandTitleEn: e.target.value })} placeholder="EDRAK" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'عنوان الترحيب الرئيسي (عربي)' : 'Hero Title (AR)'}</span>
                <input value={cfg.heroTitleAr || ''} onChange={(e) => setCfg({ ...cfg, heroTitleAr: e.target.value })} placeholder="أهلاً بك في إدراك" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'عنوان الترحيب الرئيسي (إنجليزي)' : 'Hero Title (EN)'}</span>
                <input value={cfg.heroTitleEn || ''} onChange={(e) => setCfg({ ...cfg, heroTitleEn: e.target.value })} placeholder="Welcome to EDRAK" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'الوصف أسفل العنوان (عربي)' : 'Hero Subtitle (AR)'}</span>
                <input value={cfg.heroSubtitleAr || ''} onChange={(e) => setCfg({ ...cfg, heroSubtitleAr: e.target.value })} placeholder="منصة التعلم الذكية ... نحو مستقبل أفضل" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'الوصف أسفل العنوان (إنجليزي)' : 'Hero Subtitle (EN)'}</span>
                <input value={cfg.heroSubtitleEn || ''} onChange={(e) => setCfg({ ...cfg, heroSubtitleEn: e.target.value })} placeholder="Smart learning platform..." className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'نص زر البدء الرئيسي (عربي)' : 'Hero CTA (AR)'}</span>
                <input value={cfg.heroCtaAr || ''} onChange={(e) => setCfg({ ...cfg, heroCtaAr: e.target.value })} placeholder="ابدأ رحلتك الآن" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'نص زر البدء الرئيسي (إنجليزي)' : 'Hero CTA (EN)'}</span>
                <input value={cfg.heroCtaEn || ''} onChange={(e) => setCfg({ ...cfg, heroCtaEn: e.target.value })} placeholder="Start Your Journey" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'رسالة ترحيب أثَر (عربي)' : 'ATHAR Welcome (AR)'}</span>
                <input value={cfg.atharWelcomeAr || ''} onChange={(e) => setCfg({ ...cfg, atharWelcomeAr: e.target.value })} placeholder="اسألني أي سؤال في أي مادة..." className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'رسالة ترحيب أثَر (إنجليزي)' : 'ATHAR Welcome (EN)'}</span>
                <input value={cfg.atharWelcomeEn || ''} onChange={(e) => setCfg({ ...cfg, atharWelcomeEn: e.target.value })} placeholder="Ask me anything..." className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'عبارة أسفل القائمة (عربي)' : 'Footer Quote (AR)'}</span>
                <input value={cfg.footerQuoteAr || ''} onChange={(e) => setCfg({ ...cfg, footerQuoteAr: e.target.value })} placeholder="مع إدراك ... مستقبلك يبدأ من هنا" className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">{isAr ? 'عبارة أسفل القائمة (إنجليزي)' : 'Footer Quote (EN)'}</span>
                <input value={cfg.footerQuoteEn || ''} onChange={(e) => setCfg({ ...cfg, footerQuoteEn: e.target.value })} placeholder="With EDRAK..." className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
              </label>
            </div>
          </div>

          {/* Rename Sidebar Sections */}
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#5eead4]">
              {isAr ? 'تغيير أسماء جميع أقسام القائمة الجانبية' : 'Rename Sidebar Sections'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {FEATURE_LIST.filter((f) => f.id !== 'smartBuilder').map((f) => (
                <div key={f.id} className="space-y-1">
                  <span className="text-[11px] text-slate-400">{isAr ? f.ar : f.en}</span>
                  <input
                    value={cfg.navLabels?.[f.id] || ''}
                    onChange={(e) =>
                      setCfg({
                        ...cfg,
                        navLabels: { ...(cfg.navLabels || {}), [f.id]: e.target.value },
                      })
                    }
                    placeholder={isAr ? `الافتراضي: ${f.ar}` : f.en}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Full Phrase Override Editor */}
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#5eead4]">
                  {isAr ? 'تعديل أو حذف أي كلمة وعبارة في الموقع' : 'Override Any Site Text Phrase'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isAr ? 'اترك الحقل فارغًا لإرجاع الكلمة الأصلية، أو اكتب النص الجديد ليظهر فورًا.' : 'Leave blank for default, or type your custom wording.'}
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  value={textFilter}
                  onChange={(e) => setTextFilter(e.target.value)}
                  placeholder={isAr ? 'ابحث عن كلمة لتعديلها...' : 'Search text to edit...'}
                  className="w-full bg-black/40 border border-white/10 rounded-lg ps-8 pe-3 py-1.5 text-xs outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pe-1">
              {filteredTextKeys.map((item) => {
                const overrideKey = `${language}.${item.key}`;
                return (
                  <div key={item.key} className="p-2.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-300">{isAr ? item.labelAr : item.labelEn}</span>
                      {cfg.textOverrides?.[overrideKey] && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...(cfg.textOverrides || {}) };
                            delete next[overrideKey];
                            setCfg({ ...cfg, textOverrides: next });
                          }}
                          className="text-red-400 hover:underline cursor-pointer"
                        >
                          {isAr ? 'استعادة' : 'Reset'}
                        </button>
                      )}
                    </div>
                    <input
                      value={cfg.textOverrides?.[overrideKey] || ''}
                      onChange={(e) =>
                        setCfg({
                          ...cfg,
                          textOverrides: { ...(cfg.textOverrides || {}), [overrideKey]: e.target.value },
                        })
                      }
                      placeholder={TRANSLATIONS[language][item.key]}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 3: BANNERS & MAINTENANCE ===== */}
      {tab === 'banners' && (
        <div className="space-y-4">
          <div className="edrak-glass rounded-2xl p-5 space-y-4">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-sm font-bold text-[#5eead4] flex items-center gap-2">
                <Megaphone className="w-4 h-4" />
                {isAr ? 'شريط الإعلانات العلوي (يظهر في كل الصفحات)' : 'Global Announcement Bar'}
              </span>
              <input
                type="checkbox"
                checked={Boolean(cfg.announcementEnabled)}
                onChange={(e) => setCfg({ ...cfg, announcementEnabled: e.target.checked })}
                className="w-5 h-5 accent-[#14f1c6]"
              />
            </label>
            <input
              value={cfg.announcementText || ''}
              onChange={(e) => setCfg({ ...cfg, announcementText: e.target.value })}
              placeholder={isAr ? 'اكتب الإعلان أو الخبر المهم للطلاب...' : 'Announcement text...'}
              className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <select
                value={cfg.announcementTone || 'amber'}
                onChange={(e) => setCfg({ ...cfg, announcementTone: e.target.value as SiteConfig['announcementTone'] })}
                className="bg-black/60 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs outline-none"
              >
                {TONE_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>{isAr ? t.ar : t.en}</option>
                ))}
              </select>
              <input
                value={cfg.announcementUrl || ''}
                onChange={(e) => setCfg({ ...cfg, announcementUrl: e.target.value })}
                placeholder={isAr ? 'رابط اختياري مع الإعلان (https://...)' : 'Optional URL (https://...)'}
                className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs outline-none"
              />
            </div>
          </div>

          <div className="edrak-glass rounded-2xl p-5 space-y-4 border border-amber-400/25">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-sm font-bold text-amber-300 flex items-center gap-2">
                <Wrench className="w-4 h-4" />
                {isAr ? 'وضع الصيانة (إيقاف الموقع مؤقتًا للطلاب فقط)' : 'Maintenance Mode (Students Blocked)'}
              </span>
              <input
                type="checkbox"
                checked={Boolean(cfg.maintenanceEnabled)}
                onChange={(e) => setCfg({ ...cfg, maintenanceEnabled: e.target.checked })}
                className="w-5 h-5 accent-amber-400"
              />
            </label>
            <textarea
              rows={2}
              value={cfg.maintenanceMessageAr || ''}
              onChange={(e) => setCfg({ ...cfg, maintenanceMessageAr: e.target.value })}
              placeholder={isAr ? 'الموقع تحت التطوير والتحديث الآن، سنعود قريبًا...' : 'Maintenance message (AR)...'}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none"
            />
            <textarea
              rows={2}
              value={cfg.maintenanceMessageEn || ''}
              onChange={(e) => setCfg({ ...cfg, maintenanceMessageEn: e.target.value })}
              placeholder="Maintenance message (EN)..."
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm outline-none"
            />
          </div>
        </div>
      )}

      {/* ===== TAB 4: APPEARANCE, LAYOUT & CONTACT ===== */}
      {tab === 'appearance' && (
        <div className="space-y-4">
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#5eead4]">{isAr ? 'لون وهوية الموقع (تغيير فوري)' : 'Live Site Accent Theme'}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setCfg({ ...cfg, accentTheme: preset.id })}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-2 cursor-pointer transition ${
                    (cfg.accentTheme || 'teal') === preset.id
                      ? 'border-white bg-white/10'
                      : 'border-white/10 bg-black/30 hover:bg-white/5'
                  }`}
                >
                  <span className={`w-7 h-7 rounded-full ${preset.swatch} shadow-lg`} />
                  <span className="text-[11px] font-bold">{isAr ? preset.labelAr : preset.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#5eead4]">{isAr ? 'إظهار / إخفاء عناصر الواجهة' : 'Header & Dashboard Elements'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                { key: 'showFloatingAtharOrb', ar: 'كرة أثَر العائمة في الزاوية', en: 'Floating ATHAR Orb' },
                { key: 'showTopSearch', ar: 'شريط البحث العلوي', en: 'Top Search Bar' },
                { key: 'showNotificationsBell', ar: 'جرس الإشعارات', en: 'Notifications Bell' },
                { key: 'showLanguageToggle', ar: 'زر تبديل اللغة (ع/EN)', en: 'Language Toggle' },
                { key: 'showThemeToggle', ar: 'زر الوضع الليلي / النهاري', en: 'Theme Toggle' },
                { key: 'showDashboardQuickAccess', ar: 'قسم الوصول السريع بالرئيسية', en: 'Dashboard Quick Access' },
                { key: 'showDashboardFaculties', ar: 'قسم الكليات المميزة بالرئيسية', en: 'Dashboard Faculties Grid' },
                { key: 'showDashboardTasks', ar: 'قسم مركزك اليومي والمهام', en: 'Dashboard Daily Center' },
              ].map((item) => {
                const k = item.key as keyof typeof cfg;
                const enabled = cfg[k] !== false;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setCfg({ ...cfg, [k]: !enabled })}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer text-xs font-bold ${
                      enabled ? 'bg-emerald-500/10 border-emerald-400/30 text-white' : 'bg-red-500/10 border-red-400/30 text-slate-400'
                    }`}
                  >
                    <span>{isAr ? item.ar : item.en}</span>
                    {enabled ? <ToggleRight className="w-6 h-6 text-[#14f1c6]" /> : <ToggleLeft className="w-6 h-6 text-red-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#5eead4] flex items-center gap-2">
              <Link2 className="w-4 h-4" />
              {isAr ? 'روابط الدعم والتواصل (تظهر أسفل القائمة)' : 'Support & Social Links'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input value={cfg.supportEmail || ''} onChange={(e) => setCfg({ ...cfg, supportEmail: e.target.value })} placeholder={isAr ? 'إيميل الدعم الفني' : 'Support Email'} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs outline-none" />
              <input value={cfg.whatsappUrl || ''} onChange={(e) => setCfg({ ...cfg, whatsappUrl: e.target.value })} placeholder="WhatsApp URL (https://wa.me/...)" className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs outline-none" />
              <input value={cfg.telegramUrl || ''} onChange={(e) => setCfg({ ...cfg, telegramUrl: e.target.value })} placeholder="Telegram URL (https://t.me/...)" className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs outline-none" />
              <input value={cfg.youtubeUrl || ''} onChange={(e) => setCfg({ ...cfg, youtubeUrl: e.target.value })} placeholder="YouTube URL (https://youtube.com/...)" className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs outline-none" />
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 5: FEATURE FLAGS ===== */}
      {tab === 'features' && (
        <div className="edrak-glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400">
              {isAr ? 'أطفئ أي ميزة تريد إلغاءها أو إخفاءها عن الطلاب فورًا، ثم اضغط حفظ.' : 'Toggle any feature off to hide it completely from users.'}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setCfg({ ...cfg, disabledFeatures: [] })} className="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-semibold cursor-pointer">
                {isAr ? 'تفعيل الكل' : 'Enable All'}
              </button>
              <button type="button" onClick={() => setCfg({ ...cfg, disabledFeatures: FEATURE_LIST.map((f) => f.id) })} className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 text-xs font-semibold cursor-pointer">
                {isAr ? 'إيقاف الكل' : 'Disable All'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {FEATURE_LIST.map((f) => {
              const isOff = (cfg.disabledFeatures || []).includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => toggleFeature(f.id)}
                  className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                    isOff ? 'bg-red-500/10 border-red-400/30 text-slate-400' : 'bg-emerald-500/10 border-emerald-400/30 text-white'
                  }`}
                >
                  <span className="text-xs font-bold">{isAr ? f.ar : f.en}</span>
                  {isOff ? <ToggleLeft className="w-6 h-6 text-red-400 shrink-0" /> : <ToggleRight className="w-6 h-6 text-[#14f1c6] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ===== TAB 6: CUSTOM SIDEBAR SECTIONS & DASHBOARD CARDS ===== */}
      {tab === 'custom' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Sidebar Sections Builder */}
          <div className="space-y-4">
            <form onSubmit={handleSaveCustomFeature} className="edrak-glass rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#5eead4]">
                {editingCfId ? (isAr ? 'تعديل القسم المخصص' : 'Edit Custom Section') : (isAr ? 'إضافة ميزة / قسم جديد في القائمة الجانبية' : 'Add Custom Sidebar Section')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input required value={cfLabelAr} onChange={(e) => setCfLabelAr(e.target.value)} placeholder={isAr ? 'اسم القسم بالعربية' : 'Label (AR)'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
                <input value={cfLabelEn} onChange={(e) => setCfLabelEn(e.target.value)} placeholder={isAr ? 'الاسم بالإنجليزية (اختياري)' : 'Label (EN)'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
                <input value={cfDesc} onChange={(e) => setCfDesc(e.target.value)} placeholder={isAr ? 'وصف مختصر' : 'Short description'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
                <input value={cfUrl} onChange={(e) => setCfUrl(e.target.value)} placeholder="https://..." className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
              </div>
              <textarea rows={3} value={cfContent} onChange={(e) => setCfContent(e.target.value)} placeholder={isAr ? 'محتوى الصفحة عند الضغط عليها...' : 'Page text content...'} className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs outline-none" />
              <div className="flex gap-2">
                <button type="submit" disabled={savingCfg} className="edrak-btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Plus className="w-4 h-4" />
                  {editingCfId ? (isAr ? 'حفظ التعديل' : 'Update') : (isAr ? 'إضافة القسم' : 'Add Section')}
                </button>
                {editingCfId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCfId(null);
                      setCfLabelAr('');
                      setCfLabelEn('');
                      setCfDesc('');
                      setCfUrl('');
                      setCfContent('');
                    }}
                    className="px-4 py-2 rounded-xl bg-white/10 text-xs cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                )}
              </div>
            </form>

            <div className="space-y-2">
              {(cfg.customFeatures || []).map((cf, idx) => (
                <div key={cf.id} className="edrak-glass rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-xs flex items-center gap-1.5">
                      {cf.labelAr}
                      {cf.url && <ExternalLink className="w-3 h-3 text-sky-400" />}
                    </div>
                    {cf.description && <div className="text-[11px] text-slate-400">{cf.description}</div>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => moveCustomFeature(idx, -1)} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 cursor-pointer" title="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => moveCustomFeature(idx, 1)} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 cursor-pointer" title="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCfId(cf.id);
                        setCfLabelAr(cf.labelAr);
                        setCfLabelEn(cf.labelEn);
                        setCfDesc(cf.description || '');
                        setCfUrl(cf.url || '');
                        setCfContent(cf.content || '');
                      }}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-sky-300 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void persistConfig({ ...cfg, customFeatures: (cfg.customFeatures || []).map((x) => (x.id === cf.id ? { ...x, enabled: !x.enabled } : x)) })}
                      className="p-1.5 rounded-lg bg-white/5 text-xs cursor-pointer"
                    >
                      {cf.enabled ? <Eye className="w-3.5 h-3.5 text-[#14f1c6]" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void persistConfig({ ...cfg, customFeatures: (cfg.customFeatures || []).filter((x) => x.id !== cf.id) })}
                      className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dashboard Cards Builder */}
          <div className="space-y-4">
            <form onSubmit={handleSaveDashboardCard} className="edrak-glass rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-amber-300">
                {editingCardId ? (isAr ? 'تعديل بطاقة الرئيسية' : 'Edit Dashboard Card') : (isAr ? 'إضافة بطاقة / إعلان داخل الصفحة الرئيسية' : 'Add Custom Dashboard Card')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input required value={cardTitleAr} onChange={(e) => setCardTitleAr(e.target.value)} placeholder={isAr ? 'عنوان البطاقة (عربي)' : 'Title (AR)'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
                <input value={cardTitleEn} onChange={(e) => setCardTitleEn(e.target.value)} placeholder={isAr ? 'عنوان البطاقة (إنجليزي)' : 'Title (EN)'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
                <input value={cardCta} onChange={(e) => setCardCta(e.target.value)} placeholder={isAr ? 'نص الزر (مثلاً: اعرف المزيد)' : 'Button Label'} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
                <input value={cardUrl} onChange={(e) => setCardUrl(e.target.value)} placeholder="https://..." className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none" />
              </div>
              <textarea rows={3} value={cardBody} onChange={(e) => setCardBody(e.target.value)} placeholder={isAr ? 'محتوى البطاقة...' : 'Card description...'} className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs outline-none" />
              <div className="flex gap-2">
                <button type="submit" disabled={savingCfg} className="edrak-btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Plus className="w-4 h-4" />
                  {editingCardId ? (isAr ? 'حفظ التعديل' : 'Update') : (isAr ? 'إضافة البطاقة' : 'Add Card')}
                </button>
                {editingCardId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCardId(null);
                      setCardTitleAr('');
                      setCardTitleEn('');
                      setCardBody('');
                      setCardCta('');
                      setCardUrl('');
                    }}
                    className="px-4 py-2 rounded-xl bg-white/10 text-xs cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                )}
              </div>
            </form>

            <div className="space-y-2">
              {(cfg.customDashboardCards || []).map((card) => (
                <div key={card.id} className="edrak-glass rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-xs">{card.titleAr}</div>
                    <div className="text-[11px] text-slate-400 truncate max-w-xs">{card.body}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCardId(card.id);
                        setCardTitleAr(card.titleAr);
                        setCardTitleEn(card.titleEn);
                        setCardBody(card.body);
                        setCardCta(card.ctaLabel || '');
                        setCardUrl(card.url || '');
                      }}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-sky-300 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void persistConfig({ ...cfg, customDashboardCards: (cfg.customDashboardCards || []).map((x) => (x.id === card.id ? { ...x, enabled: !x.enabled } : x)) })}
                      className="p-1.5 rounded-lg bg-white/5 cursor-pointer"
                    >
                      {card.enabled ? <Eye className="w-3.5 h-3.5 text-[#14f1c6]" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void persistConfig({ ...cfg, customDashboardCards: (cfg.customDashboardCards || []).filter((x) => x.id !== card.id) })}
                      className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 7: FACULTIES ===== */}
      {tab === 'faculties' && (
        <div className="space-y-4">
          <form onSubmit={handleAddFaculty} className="edrak-glass rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
            <input required value={nameAr} onChange={(e) => setNameAr(e.target.value)} placeholder={isAr ? 'اسم الكلية بالعربية' : 'Faculty name (AR)'} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
            <input required value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder={isAr ? 'اسم الكلية بالإنجليزية' : 'Faculty name (EN)'} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
            <select value={accent} onChange={(e) => setAccent(e.target.value as Faculty['accent'])} className="bg-black/60 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none">
              <option value="teal">Teal</option>
              <option value="purple">Purple</option>
              <option value="gold">Gold</option>
              <option value="cyan">Cyan</option>
              <option value="emerald">Emerald</option>
              <option value="blue">Blue</option>
            </select>
            <input value={descAr} onChange={(e) => setDescAr(e.target.value)} placeholder={isAr ? 'وصف الكلية وأدواتها...' : 'Description'} className="md:col-span-3 bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
            <input value={deptsText} onChange={(e) => setDeptsText(e.target.value)} placeholder={isAr ? 'الأقسام مفصولة بفاصلة (,)' : 'Departments separated by comma'} className="md:col-span-2 bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs outline-none" />
            <input value={coursesText} onChange={(e) => setCoursesText(e.target.value)} placeholder={isAr ? 'المقررات الافتراضية (,)' : 'Default courses (,)'} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs outline-none" />
            <button type="submit" className="md:col-span-3 edrak-btn-primary py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />
              {isAr ? 'إضافة كلية / تخصص جديد إلى قاعدة البيانات' : 'Add Dynamic Faculty to Firestore'}
            </button>
          </form>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              value={facultySearch}
              onChange={(e) => setFacultySearch(e.target.value)}
              placeholder={isAr ? 'ابحث في الكليات لإخفائها أو حذفها...' : 'Search faculties...'}
              className="w-full bg-black/40 border border-white/10 rounded-xl ps-9 pe-3 py-2 text-xs outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredFaculties.map((f) => {
              const hidden = (cfg.hiddenFaculties || []).includes(f.id);
              return (
                <div key={f.id} className={`edrak-glass rounded-xl p-4 flex items-start justify-between gap-2 ${hidden ? 'opacity-60 border-red-400/25' : ''}`}>
                  <div>
                    <div className="font-bold text-sm">{isAr ? f.nameAr : f.nameEn}</div>
                    <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      {f.departments.length} {isAr ? 'قسم' : 'depts'} · {f.defaultCourses.length} {isAr ? 'مادة' : 'courses'}
                      {hidden && <span className="text-red-300 ms-2">({isAr ? 'مخفية' : 'Hidden'})</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void toggleHiddenFaculty(f.id)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 cursor-pointer"
                      title={hidden ? (isAr ? 'إظهار' : 'Show') : (isAr ? 'إخفاء عن الطلاب' : 'Hide from students')}
                    >
                      {hidden ? <EyeOff className="w-4 h-4 text-red-400" /> : <Eye className="w-4 h-4 text-[#14f1c6]" />}
                    </button>
                    {f.id.startsWith('fac_') && (
                      <button type="button" onClick={() => void handleDeleteFaculty(f.id)} className="text-slate-400 hover:text-red-400 p-1.5 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===== TAB 8: COMMUNITY MODERATION ===== */}
      {tab === 'community' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#5eead4]">{isAr ? `إدارة منشورات المجتمع (${posts.length})` : `Community Posts (${posts.length})`}</h3>
            {posts.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">{isAr ? 'لا توجد منشورات بعد.' : 'No posts yet.'}</div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {posts.map((p) => (
                  <div key={p.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{p.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{p.authorName} · {p.kind}</div>
                      <p className="text-[11px] text-slate-300 mt-1 line-clamp-2">{p.body}</p>
                    </div>
                    <button type="button" onClick={() => void handleDeletePost(p.id)} className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 shrink-0 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-amber-300">{isAr ? `إدارة مجموعات المذاكرة (${groups.length})` : `Study Groups (${groups.length})`}</h3>
            {groups.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">{isAr ? 'لا توجد مجموعات بعد.' : 'No groups yet.'}</div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {groups.map((g) => (
                  <div key={g.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{g.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{g.creatorName} · {g.membersCount} {isAr ? 'عضو' : 'members'}</div>
                    </div>
                    <button type="button" onClick={() => void handleDeleteGroup(g.id)} className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 shrink-0 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== TAB 9: USERS ===== */}
      {tab === 'users' && (
        <div className="space-y-3">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder={isAr ? 'ابحث باسم الطالب أو البريد أو الكلية...' : 'Search users...'}
              className="w-full bg-black/40 border border-white/10 rounded-xl ps-9 pe-3 py-2 text-xs outline-none"
            />
          </div>

          <div className="edrak-glass rounded-2xl overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3 text-start">{isAr ? 'الاسم' : 'Name'}</th>
                  <th className="p-3 text-start">{isAr ? 'البريد' : 'Email'}</th>
                  <th className="p-3 text-start">{isAr ? 'الكلية' : 'Faculty'}</th>
                  <th className="p-3 text-start">{isAr ? 'الصلاحية' : 'Role'}</th>
                  <th className="p-3 text-start">{isAr ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="p-3 font-semibold">{u.displayName}</td>
                    <td className="p-3 text-slate-300">{u.email}</td>
                    <td className="p-3 text-[#5eead4]">{u.facultyName || '—'}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${u.role === 'admin' ? 'bg-amber-500/20 text-amber-300' : 'bg-white/10 text-slate-300'}`}>
                        {u.role === 'admin' ? (isAr ? 'مشرف' : 'Admin') : (isAr ? 'طالب' : 'Student')}
                      </span>
                    </td>
                    <td className="p-3">
                      {u.uid === currentUserId ? (
                        <span className="text-[11px] text-amber-300">{isAr ? 'أنت (المالك)' : 'You (Owner)'}</span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleToggleUserRole(u)}
                            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] cursor-pointer"
                          >
                            {u.role === 'admin' ? (isAr ? 'تحويل لطالب' : 'Make Student') : (isAr ? 'ترقية لمشرف' : 'Make Admin')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUser(u)}
                            className="p-1 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {confirmDeleteUser && (
            <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="edrak-glass rounded-2xl p-6 max-w-sm w-full space-y-4 border border-red-400/35">
                <h3 className="font-bold text-base text-red-300">{isAr ? 'تأكيد حذف الحساب' : 'Confirm Delete User'}</h3>
                <p className="text-xs text-slate-300">
                  {isAr ? `هل أنت متأكد من حذف بيانات المستخدم "${confirmDeleteUser.displayName}"؟` : `Delete profile for "${confirmDeleteUser.displayName}"?`}
                </p>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setConfirmDeleteUser(null)} className="px-4 py-2 rounded-xl bg-white/10 text-xs cursor-pointer">{isAr ? 'إلغاء' : 'Cancel'}</button>
                  <button type="button" onClick={() => void handleConfirmDeleteUser()} className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer">{isAr ? 'حذف نهائي' : 'Delete'}</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== TAB 10: REPORTS, ATHAR INSTRUCTION & AI STATUS ===== */}
      {tab === 'reports' && (
        <div className="space-y-5">
          {/* ATHAR Global Owner Instruction */}
          <div className="edrak-glass rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#5eead4] flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              {isAr ? 'توجيهات إضافية لشخصية وأسلوب أثَر (اختياري)' : 'Custom Global ATHAR Instructions'}
            </h3>
            <p className="text-xs text-slate-400">
              {isAr
                ? 'اكتب أي تعليمات تريد أن يلتزم بها أثَر دائمًا عند الرد على جميع الطلاب (مثل اللهجة، أسلوب الشرح، أو قواعد المنصة).'
                : 'Global instructions applied whenever ATHAR replies to students.'}
            </p>
            <textarea
              rows={3}
              value={cfg.atharExtraInstruction || ''}
              onChange={(e) => setCfg({ ...cfg, atharExtraInstruction: e.target.value })}
              placeholder={isAr ? 'مثال: استخدم أمثلة بسيطة وقريبة من الطالب المصري وشجعه دائمًا.' : 'e.g. Keep answers crisp with clear bullet points...'}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs outline-none"
            />
            <button
              type="button"
              onClick={() => void persistConfig(cfg, isAr ? 'تم حفظ توجيهات أثَر!' : 'ATHAR instructions saved!')}
              className="edrak-btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {isAr ? 'حفظ توجيهات أثَر' : 'Save Instructions'}
            </button>
          </div>

          {/* AI Providers Status */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {aiProviders.map((p) => (
              <div key={p.id} className="edrak-glass rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#14f1c6]" />
                    {p.name}
                  </div>
                  <span className={`text-xs font-semibold ${p.configured ? 'text-[#14f1c6]' : 'text-amber-400'}`}>
                    {p.configured ? (isAr ? 'متصل بنجاح' : 'Connected') : (isAr ? 'غير مهيأ' : 'Not configured')}
                  </span>
                </div>
                <div className="text-xs text-slate-400 space-y-1 font-mono" dir="ltr">
                  {Object.entries(p.models).map(([k, v]) => (
                    <div key={k}>{k}: {v}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Content Reports */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-amber-300">{isAr ? `البلاغات (${reports.length})` : `Content Reports (${reports.length})`}</h3>
            {reports.length === 0 ? (
              <div className="edrak-glass rounded-2xl p-6 text-center text-xs text-slate-400">{isAr ? 'لا توجد بلاغات مفتوحة.' : 'No reports.'}</div>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="edrak-glass rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold">{r.targetType} · {r.targetId}</div>
                    <div className="text-xs text-slate-300 mt-0.5">{r.reason}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={r.status}
                      onChange={async (e) => {
                        const next = e.target.value as ContentReport['status'];
                        await updateReportStatus(r.id, next);
                        setReports((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: next } : x)));
                      }}
                      className="bg-black/60 border border-white/10 rounded-lg px-3 py-1.5 text-xs outline-none"
                    >
                      <option value="open">{isAr ? 'مفتوح' : 'Open'}</option>
                      <option value="reviewed">{isAr ? 'قيد المراجعة' : 'Reviewed'}</option>
                      <option value="resolved">{isAr ? 'تم الحل' : 'Resolved'}</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteContentReport(r.id);
                        setReports((prev) => prev.filter((x) => x.id !== r.id));
                      }}
                      className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
