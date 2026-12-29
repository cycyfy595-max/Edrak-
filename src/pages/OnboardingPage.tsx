import React, { useMemo, useState } from 'react';
import { ArrowRight, ArrowLeft, GraduationCap, Search, CheckCircle2, Sparkles } from 'lucide-react';
import { EDRAKLogo, ATHARLogo } from '../components/BrandLogos';
import { THANAWEya_TRACKS } from '../data/facultiesCatalog';
import type { Faculty, Language } from '../types/edrak';

interface OnboardingPageProps {
  language: Language;
  faculties: Faculty[];
  initialStage?: string;
  initialFacultyId?: string;
  initialDepartment?: string;
  initialYear?: string;
  onComplete: (data: {
    stage: string;
    faculty: Faculty;
    department: string;
    year: string;
    courses: string[];
  }) => Promise<void>;
}

/**
 * Streamlined 2-step onboarding:
 * Pick ONLY Faculty (or Thanaweya Amma) -> Department/Track.
 * Courses are automatically populated from official Egyptian Ministry specs.
 */
export function OnboardingPage({
  language,
  faculties,
  initialFacultyId,
  initialDepartment,
  initialYear = 'year1',
  onComplete,
}: OnboardingPageProps) {
  const isAr = language === 'ar';
  const [step, setStep] = useState<1 | 2>(1);
  const [search, setSearch] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState<Faculty>(
    faculties.find((f) => f.id === initialFacultyId) || faculties[0]
  );
  const [department, setDepartment] = useState(
    initialDepartment || selectedFaculty.departments[0] || ''
  );
  const [saving, setSaving] = useState(false);

  const filteredFaculties = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return faculties;
    return faculties.filter(
      (f) =>
        f.nameAr.toLowerCase().includes(q) ||
        f.nameEn.toLowerCase().includes(q) ||
        f.departments.some((d) => d.toLowerCase().includes(q))
    );
  }, [faculties, search]);

  const handleSelectFaculty = (fac: Faculty) => {
    setSelectedFaculty(fac);
    setDepartment(fac.departments[0] || '');
    setStep(2);
  };

  const resolveAutoCourses = (): string[] => {
    if (selectedFaculty.id === 'thanaweya') {
      const match = THANAWEya_TRACKS.find((t) =>
        department.includes('علوم') ? t.id === 'sci-bio'
        : department.includes('رياضة') ? t.id === 'sci-math'
        : department.includes('أدبي') && department.includes('3') ? t.id === 'literary'
        : department.includes('الثاني') && department.includes('علمي') ? t.id === 'sec2-sci'
        : department.includes('الثاني') && department.includes('أدبي') ? t.id === 'sec2-lit'
        : department.includes('الأول') ? t.id === 'sec1'
        : false
      );
      if (match) return match.coreSubjects;
    }
    return selectedFaculty.defaultCourses || [];
  };

  const finish = async (chosenDept?: string) => {
    const finalDept = chosenDept || department || selectedFaculty.departments[0] || 'عام';
    setSaving(true);
    try {
      await onComplete({
        stage: selectedFaculty.id === 'thanaweya' ? 'secondary' : 'university',
        faculty: selectedFaculty,
        department: finalDept,
        year: initialYear,
        courses: resolveAutoCourses(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#04090d] text-white p-4 sm:p-6 lg:p-10 flex flex-col items-center">
      <div className="w-full max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <EDRAKLogo compact />
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <ATHARLogo size={32} />
            <span>{isAr ? 'اختر الكلية والقسم فقط — أثَر يجهز الباقي تلقائيًا' : 'Pick Faculty & Department — ATHAR sets up the rest'}</span>
          </div>
        </div>

        {/* Simple 2-Step Indicator */}
        <div className="edrak-glass rounded-2xl p-3 flex items-center justify-center gap-3 text-xs font-bold">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`px-4 py-2 rounded-xl flex items-center gap-2 cursor-pointer transition ${
              step === 1 ? 'bg-emerald-500/20 text-[#5eead4] border border-[#14f1c6]/40' : 'text-emerald-400'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>1. {isAr ? 'الكلية أو الثانوية العامة' : 'Faculty / High School'}</span>
          </button>
          <span className="text-slate-600">—</span>
          <div
            className={`px-4 py-2 rounded-xl flex items-center gap-2 ${
              step === 2 ? 'bg-emerald-500/20 text-[#5eead4] border border-[#14f1c6]/40' : 'text-slate-500'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>2. {isAr ? 'القسم / الشعبة' : 'Department / Track'}</span>
          </div>
        </div>

        <div className="edrak-glass rounded-2xl p-5 sm:p-7 space-y-5">
          {step === 1 ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold">
                    {isAr ? 'اختر كليتك أو الثانوية العامة' : 'Choose Your Faculty or High School'}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {isAr
                      ? `يضم الدليل ${faculties.length} كلية ومسارًا معتمدًا في مصر بمناهج الوزارة الرسمية.`
                      : `${faculties.length} Egyptian faculties & tracks with official Ministry subjects.`}
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={isAr ? 'ابحث باسم الكلية أو القسم...' : 'Search faculty or dept...'}
                    className="w-full bg-black/50 border border-white/15 focus:border-[#14f1c6]/60 rounded-xl ps-9 pe-3 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[58vh] overflow-y-auto pe-1">
                {filteredFaculties.map((fac) => {
                  const selected = selectedFaculty.id === fac.id;
                  return (
                    <button
                      key={fac.id}
                      type="button"
                      onClick={() => handleSelectFaculty(fac)}
                      className={`p-4 rounded-xl text-start border transition cursor-pointer ${
                        selected
                          ? 'bg-emerald-500/18 border-[#14f1c6] text-white'
                          : 'bg-white/[0.03] border-white/10 text-slate-200 hover:border-[#14f1c6]/45 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="font-bold text-sm">{isAr ? fac.nameAr : fac.nameEn}</div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {fac.departments.length} {isAr ? 'قسم / شعبة' : 'departments'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-[#14f1c6] font-semibold">
                    {isAr ? selectedFaculty.nameAr : selectedFaculty.nameEn}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold mt-0.5">
                    {selectedFaculty.id === 'thanaweya'
                      ? isAr ? 'اختر الشعبة / الصف' : 'Choose Your Track'
                      : isAr ? 'اختر القسم فقط' : 'Choose Your Department'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold cursor-pointer"
                >
                  {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                  {isAr ? 'تغيير الكلية' : 'Change Faculty'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[48vh] overflow-y-auto pe-1">
                {selectedFaculty.departments.map((dept) => {
                  const active = department === dept;
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => setDepartment(dept)}
                      className={`p-4 rounded-xl text-start border font-semibold text-sm flex items-center justify-between gap-2 transition cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 border-[#14f1c6] text-white shadow-[0_0_20px_rgba(20,241,198,0.16)]'
                          : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <span>{dept}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-[#14f1c6] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Show automatic official Ministry subjects preview */}
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-[#14f1c6]/25 space-y-2">
                <div className="text-xs font-bold text-[#5eead4]">
                  {isAr ? 'المواد التي سيعرفها أثَر تلقائيًا حسب مقررات الوزارة:' : 'Subjects ATHAR automatically knows:'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {resolveAutoCourses().map((c) => (
                    <span key={c} className="px-2.5 py-1 rounded-lg bg-black/35 border border-white/10 text-[11px] text-slate-200">
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => finish()}
                  disabled={saving}
                  className="edrak-btn-primary inline-flex items-center gap-2 px-7 py-3 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? isAr ? 'جارٍ التجهيز...' : 'Setting up...'
                    : isAr ? 'دخول وبدء الشرح مع أثَر' : 'Enter & Start with ATHAR'}
                  {!saving && (isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />)}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
