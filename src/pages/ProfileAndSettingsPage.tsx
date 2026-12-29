import React, { useState } from 'react';
import { User, Save, Moon, Sun, Globe, Volume2, Brain, LogOut, Trash2, CheckCircle2 } from 'lucide-react';
import { ATHAR_VOICES } from '../data/facultiesCatalog';
import type { Course, Language, ThemeMode, UserProfile } from '../types/edrak';

export function ProfilePage({
  language,
  profile,
  courses,
  onSave,
  onOpenOnboarding,
}: {
  language: Language;
  profile: UserProfile;
  courses: Course[];
  onSave: (patch: Partial<UserProfile>) => Promise<void>;
  onOpenOnboarding: () => void;
}) {
  const isAr = language === 'ar';
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [country, setCountry] = useState(profile.country || '');
  const [institution, setInstitution] = useState(profile.institution || '');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({ displayName: displayName.trim() || profile.displayName, country, institution });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <h1 className="text-2xl font-bold">{isAr ? 'الملف الشخصي' : 'Student Profile'}</h1>

      <form onSubmit={handleSave} className="edrak-glass rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-[#14f1c6]/40 flex items-center justify-center text-[#14f1c6] text-2xl font-bold overflow-hidden">
              {profile.photoURL ? (
                <img src={profile.photoURL} alt={profile.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <User className="w-8 h-8" />
              )}
            </div>
            <div>
              <div className="text-lg font-bold">{profile.displayName}</div>
              <div className="text-xs text-slate-400">{profile.email}</div>
              <div className="text-xs text-[#5eead4] mt-0.5">{profile.facultyName} {profile.department ? `· ${profile.department}` : ''}</div>
            </div>
          </div>
          <button type="button" onClick={onOpenOnboarding} className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold cursor-pointer">
            {isAr ? 'تغيير الكلية والتخصص' : 'Change Faculty / Track'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">{isAr ? 'الاسم الكامل' : 'Full Name'}</span>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">{isAr ? 'الدولة' : 'Country'}</span>
            <input value={country} onChange={(e) => setCountry(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="space-y-1 text-xs">
            <span className="text-slate-400">{isAr ? 'المؤسسة التعليمية' : 'Institution'}</span>
            <input value={institution} onChange={(e) => setInstitution(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm outline-none" />
          </label>
        </div>

        <button type="submit" className="edrak-btn-primary px-6 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
          {saved ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saved ? (isAr ? 'تم حفظ التعديلات' : 'Saved') : (isAr ? 'حفظ البيانات' : 'Save Changes')}
        </button>
      </form>

      <div className="edrak-glass rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-sm">{isAr ? `المواد المسجلة (${courses.length})` : `Enrolled Courses (${courses.length})`}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {courses.map((c) => (
            <div key={c.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex justify-between text-xs">
              <span className="truncate">{c.title}</span>
              <span className="text-[#14f1c6] font-bold tabular-nums">{c.progress}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SettingsPage({
  language,
  theme,
  profile,
  onToggleLanguage,
  onToggleTheme,
  onSaveProfile,
  onClearMemory,
  onSignOut,
}: {
  language: Language;
  theme: ThemeMode;
  profile: UserProfile;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onSaveProfile: (patch: Partial<UserProfile>) => Promise<void>;
  onClearMemory: () => Promise<void>;
  onSignOut: () => void;
}) {
  const isAr = language === 'ar';
  const [memNotice, setMemNotice] = useState(false);

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="text-2xl font-bold">{isAr ? 'إعدادات المنصة' : 'Platform Settings'}</h1>

      <div className="edrak-glass rounded-2xl divide-y divide-white/10">
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Globe className="w-5 h-5 text-[#14f1c6]" />
            <div>
              <div className="font-bold text-sm">{isAr ? 'لغة الواجهة' : 'Interface Language'}</div>
              <div className="text-xs text-slate-400">{isAr ? 'العربية (RTL) / English (LTR)' : 'Switch Arabic RTL / English LTR'}</div>
            </div>
          </div>
          <button onClick={onToggleLanguage} className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-[#14f1c6]/40 text-xs font-bold text-[#5eead4] cursor-pointer">
            {isAr ? 'Switch to English' : 'التحويل إلى العربية'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {theme === 'dark' ? <Moon className="w-5 h-5 text-violet-400" /> : <Sun className="w-5 h-5 text-amber-400" />}
            <div>
              <div className="font-bold text-sm">{isAr ? 'المظهر والوضع الليلي' : 'Theme Mode'}</div>
              <div className="text-xs text-slate-400">{theme === 'dark' ? (isAr ? 'الوضع الليلي الداكن مفعل' : 'Dark mode active') : (isAr ? 'الوضع النهاري مفعل' : 'Light mode active')}</div>
            </div>
          </div>
          <button onClick={onToggleTheme} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold cursor-pointer">
            {theme === 'dark' ? (isAr ? 'وضع نهاري' : 'Light Mode') : (isAr ? 'وضع ليلي' : 'Dark Mode')}
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="flex items-center gap-3">
            <Volume2 className="w-5 h-5 text-cyan-400" />
            <div>
              <div className="font-bold text-sm">{isAr ? 'صوت أثَر وسرعة الكلام' : 'ATHAR Voice & Speed'}</div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={profile.voiceName || 'Kore'}
              onChange={(e) => onSaveProfile({ voiceName: e.target.value })}
              className="bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs outline-none"
            >
              {ATHAR_VOICES.map((v) => (
                <option key={v.id} value={v.id}>{isAr ? v.labelAr : v.labelEn}</option>
              ))}
            </select>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>{isAr ? 'السرعة:' : 'Speed:'} {(profile.voiceSpeed || 1).toFixed(2)}x</span>
              <input
                type="range"
                min={0.75}
                max={1.5}
                step={0.05}
                value={profile.voiceSpeed || 1}
                onChange={(e) => onSaveProfile({ voiceSpeed: Number(e.target.value) })}
                className="flex-1 accent-[#14f1c6]"
              />
            </div>
          </div>
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Brain className="w-5 h-5 text-violet-400" />
            <div>
              <div className="font-bold text-sm">{isAr ? 'الذاكرة التعليمية لأثَر' : 'ATHAR Educational Memory'}</div>
              <div className="text-xs text-slate-400">{isAr ? 'تسمح لأثَر بتذكر آخر درس ومستوى فهمك.' : 'Allows ATHAR to remember your progress.'}</div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onSaveProfile({ memoryEnabled: profile.memoryEnabled === false ? true : false })}
              className="px-3.5 py-2 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer"
            >
              {profile.memoryEnabled === false ? (isAr ? 'تفعيل' : 'Enable') : (isAr ? 'إيقاف' : 'Disable')}
            </button>
            <button
              onClick={async () => { await onClearMemory(); setMemNotice(true); setTimeout(() => setMemNotice(false), 2500); }}
              className="px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-400/30 text-xs font-semibold text-red-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {memNotice ? (isAr ? 'تم المسح' : 'Cleared') : (isAr ? 'مسح السجل' : 'Clear')}
            </button>
          </div>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-400">{isAr ? 'تسجيل الخروج الآمن من هذه الجلسة' : 'Sign out safely from this session'}</div>
          <button onClick={onSignOut} className="px-5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-xs font-bold text-red-200 inline-flex items-center gap-1.5 cursor-pointer">
            <LogOut className="w-4 h-4" />
            {isAr ? 'تسجيل الخروج' : 'Sign Out'}
          </button>
        </div>
      </div>
    </div>
  );
}
