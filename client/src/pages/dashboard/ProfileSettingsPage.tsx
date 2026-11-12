import React, { useState } from 'react';
import { 
  User, 
  Mail, 
  Languages, 
  Target, 
  BookOpen, 
  LogOut, 
  Save, 
  CheckCircle2, 
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { studentApi } from '../../services/studentApi';

const AVAILABLE_EXAMS = [
  { id: 'ssc', nameEn: 'SSC (CGL, CHSL, MTS)', nameKn: 'ಎಸ್.ಎಸ್.ಸಿ (SSC)' },
  { id: 'railway', nameEn: 'Railway (RRB NTPC, Group D)', nameKn: 'ರೈಲ್ವೆ (RRB)' },
  { id: 'police', nameEn: 'Police (PSI, Constable)', nameKn: 'ಪೊಲೀಸ್ (PSI & ಕಾನ್‌ಸ್ಟೇಬಲ್)' },
  { id: 'state-gov', nameEn: 'State Govt (KPSC KAS, FDA, SDA)', nameKn: 'ಕರ್ನಾಟಕ ಸರಕಾರಿ (KPSC KAS, FDA)' },
  { id: 'defence', nameEn: 'Defence (NDA, CDS, AFCAT)', nameKn: 'ರಕ್ಷಣಾ ಪರೀಕ್ಷೆಗಳು (NDA, CDS)' },
  { id: 'more', nameEn: 'Banking & Teaching (IBPS, TET)', nameKn: 'ಬ್ಯಾಂಕಿಂಗ್ & ಶಿಕ್ಷಕರ ಪರೀಕ್ಷೆ (TET)' },
];

const AVAILABLE_SUBJECTS = [
  { id: 'gen_studies', nameEn: 'General Studies & GK', nameKn: 'ಸಾಮಾನ್ಯ ಅಧ್ಯಯನ & ಜ್ಞಾನ' },
  { id: 'quant', nameEn: 'Quantitative Aptitude / Math', nameKn: 'ಗಣಿತ & ಸಂಖ್ಯಾತ್ಮಕ ಸಾಮರ್ಥ್ಯ' },
  { id: 'reasoning', nameEn: 'Reasoning & Mental Ability', nameKn: 'ತಾರ್ಕಿಕ & ಮಾನಸಿಕ ಸಾಮರ್ಥ್ಯ' },
  { id: 'science', nameEn: 'General Science (Physics/Chem/Bio)', nameKn: 'ಸಾಮಾನ್ಯ ವಿಜ್ಞಾನ' },
  { id: 'kannada', nameEn: 'General Kannada (ಸಾಮಾನ್ಯ ಕನ್ನಡ)', nameKn: 'ಸಾಮಾನ್ಯ ಕನ್ನಡ' },
  { id: 'english', nameEn: 'English Comprehension & Grammar', nameKn: 'ಇಂಗ್ಲಿಷ್ ಭಾಷೆ & ವ್ಯಾಕರಣ' },
  { id: 'current_affairs', nameEn: 'Current Affairs', nameKn: 'ಪ್ರಚಲಿತ ಘಟನೆಗಳು' },
];

const GOAL_OPTIONS = [30, 45, 60, 90, 120];

export const ProfileSettingsPage: React.FC = () => {
  const { student, refreshStudent, logout } = useAuth();
  const { language: uiLang } = useLanguage();

  const [name, setName] = useState<string>(student?.name || '');
  const [preferredLanguage, setPreferredLanguage] = useState<'English' | 'Kannada'>(
    student?.preferredLanguage || 'English'
  );
  const [targetExams, setTargetExams] = useState<string[]>(student?.targetExams || ['ssc']);
  const [subjects, setSubjects] = useState<string[]>(student?.subjects || ['gen_studies']);
  const [dailyStudyGoal, setDailyStudyGoal] = useState<number>(student?.dailyStudyGoal || 45);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isKn = uiLang === 'kn';

  const toggleExam = (id: string) => {
    if (targetExams.includes(id)) {
      if (targetExams.length === 1) return; // Keep at least 1
      setTargetExams(targetExams.filter((e) => e !== id));
    } else {
      setTargetExams([...targetExams, id]);
    }
  };

  const toggleSubject = (id: string) => {
    if (subjects.includes(id)) {
      if (subjects.length === 1) return; // Keep at least 1
      setSubjects(subjects.filter((s) => s !== id));
    } else {
      setSubjects([...subjects, id]);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const res = await studentApi.updateProfile({
        name: name.trim(),
        preferredLanguage,
        targetExams,
        subjects,
        dailyStudyGoal,
      });

      if (res.success) {
        setSuccessMessage('Your profile and study preferences were updated in MongoDB successfully.');
        await refreshStudent();
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to update profile.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!student) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-200">
      
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-black text-darkText tracking-tight">
          {isKn ? 'ವಿದ್ಯಾರ್ಥಿ ಪ್ರೊಫೈಲ್ & ಸೆಟ್ಟಿಂಗ್ಸ್' : 'Student Profile & Study Settings'}
        </h1>
        <p className="text-xs text-slate-500">
          Manage your account information, competitive exams, preferred language, and daily study targets.
        </p>
      </div>

      {/* Alerts */}
      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="space-y-8">
        
        {/* Section 1: Account Information (Read-only + Editable Name) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-surface-border shadow-soft-sm space-y-6">
          <div className="flex items-center space-x-3 pb-4 border-b border-surface-border">
            <div className="w-10 h-10 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-darkText">Account Credentials</h3>
              <p className="text-[11px] text-slate-400">Your student identity and verified login</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-xs text-darkText focus:outline-none focus:border-primaryPurple focus:ring-1 focus:ring-primaryPurple"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={student.email}
                  disabled
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500 cursor-not-allowed"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Primary verified email (used for HttpOnly cookie authentication)
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Study Preferences */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-surface-border shadow-soft-sm space-y-6">
          <div className="flex items-center space-x-3 pb-4 border-b border-surface-border">
            <div className="w-10 h-10 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center font-bold">
              <Languages className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-darkText">Study & Exam Language</h3>
              <p className="text-[11px] text-slate-400">Questions and notes will be framed in this language</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
            <button
              type="button"
              onClick={() => setPreferredLanguage('English')}
              className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between transition-all ${
                preferredLanguage === 'English'
                  ? 'bg-lavender text-primaryPurple border-primaryPurple shadow-soft-sm'
                  : 'bg-slate-50 border-surface-border text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>English</span>
              {preferredLanguage === 'English' && <CheckCircle2 className="w-4 h-4 text-primaryPurple" />}
            </button>

            <button
              type="button"
              onClick={() => setPreferredLanguage('Kannada')}
              className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between transition-all ${
                preferredLanguage === 'Kannada'
                  ? 'bg-lavender text-primaryPurple border-primaryPurple shadow-soft-sm'
                  : 'bg-slate-50 border-surface-border text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>ಕನ್ನಡ (Kannada)</span>
              {preferredLanguage === 'Kannada' && <CheckCircle2 className="w-4 h-4 text-primaryPurple" />}
            </button>
          </div>
        </div>

        {/* Section 3: Target Competitive Exams */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-surface-border shadow-soft-sm space-y-5">
          <div className="flex items-center space-x-3 pb-4 border-b border-surface-border">
            <div className="w-10 h-10 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center font-bold">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-darkText">Target Competitive Exams</h3>
              <p className="text-[11px] text-slate-400">Choose all examinations you are preparing for</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {AVAILABLE_EXAMS.map((exam) => {
              const isSelected = targetExams.includes(exam.id);
              return (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => toggleExam(exam.id)}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                    isSelected
                      ? 'bg-lavender text-primaryPurple border-primaryPurple shadow-soft-sm font-bold'
                      : 'bg-slate-50 border-surface-border text-slate-700 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <span className="text-xs">{isKn ? exam.nameKn : exam.nameEn}</span>
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                      isSelected ? 'bg-primaryPurple text-white' : 'border border-slate-300'
                    }`}
                  >
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 4: Focus Subjects & Daily Goal */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-surface-border shadow-soft-sm space-y-6">
          <div className="flex items-center space-x-3 pb-4 border-b border-surface-border">
            <div className="w-10 h-10 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center font-bold">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-darkText">Focus Subjects & Daily Goal</h3>
              <p className="text-[11px] text-slate-400">Curriculum prioritization and study commitment</p>
            </div>
          </div>

          {/* Subjects */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Focus Study Subjects
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AVAILABLE_SUBJECTS.map((sub) => {
                const isSelected = subjects.includes(sub.id);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => toggleSubject(sub.id)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-lavender text-primaryPurple border-primaryPurple shadow-soft-sm font-bold'
                        : 'bg-slate-50 border-surface-border text-slate-700 hover:bg-slate-100 font-medium'
                    }`}
                  >
                    <span className="text-xs">{isKn ? sub.nameKn : sub.nameEn}</span>
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center text-xs ${
                        isSelected ? 'bg-primaryPurple text-white' : 'border border-slate-300'
                      }`}
                    >
                      {isSelected && <CheckCircle2 className="w-3 h-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily Goal */}
          <div className="space-y-2 pt-2">
            <label className="block text-xs font-bold text-slate-700">
              Daily Study Goal (Minutes)
            </label>
            <div className="grid grid-cols-5 gap-2 max-w-md">
              {GOAL_OPTIONS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setDailyStudyGoal(min)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                    dailyStudyGoal === min
                      ? 'bg-primaryPurple text-white border-primaryPurple shadow-soft'
                      : 'bg-slate-50 border-surface-border text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {min}m
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft hover:shadow-soft-lg transition-all disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving changes...' : 'Save Profile Changes'}</span>
          </button>

          <button
            type="button"
            onClick={logout}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-2xl text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out of AI StudyMate</span>
          </button>
        </div>

      </form>

    </div>
  );
};
