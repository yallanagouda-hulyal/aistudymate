import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Sparkles, 
  Check, 
  ArrowRight, 
  BookOpen, 
  Languages, 
  Clock, 
  Target, 
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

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

const GOAL_OPTIONS = [
  { minutes: 30, label: '30 mins/day', descEn: 'Light practice', descKn: 'ಲಘು ಅಭ್ಯಾಸ' },
  { minutes: 45, label: '45 mins/day', descEn: 'Standard goal (Recommended)', descKn: 'ಪ್ರಮಾಣಿತ ಗುರಿ (ಶಿಫಾರಸು)' },
  { minutes: 60, label: '1 hour/day', descEn: 'Focused preparation', descKn: 'ಗಂಭೀರ ಸಿದ್ಧತೆ' },
  { minutes: 90, label: '1.5 hours/day', descEn: 'Intensive practice', descKn: 'ತೀವ್ರ ಅಭ್ಯಾಸ' },
  { minutes: 120, label: '2 hours/day', descEn: 'Exam sprint', descKn: 'ಪೂರ್ಣಾವಧಿ ಸಿದ್ಧತೆ' },
];

export const OnboardingPage: React.FC = () => {
  const { student, updateOnboarding } = useAuth();
  const { language: currentLang } = useLanguage();
  const navigate = useNavigate();

  const [name, setName] = useState<string>(student?.name || '');
  const [preferredLanguage, setPreferredLanguage] = useState<'English' | 'Kannada'>(
    student?.preferredLanguage || (currentLang === 'kn' ? 'Kannada' : 'English')
  );
  const [selectedExams, setSelectedExams] = useState<string[]>(
    student?.targetExams && student.targetExams.length > 0 ? student.targetExams : ['ssc']
  );
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    student?.subjects && student.subjects.length > 0
      ? student.subjects
      : ['gen_studies', 'quant', 'reasoning']
  );
  const [dailyGoal, setDailyGoal] = useState<number>(student?.dailyStudyGoal || 45);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const toggleExam = (id: string) => {
    if (selectedExams.includes(id)) {
      if (selectedExams.length === 1) return; // keep at least 1
      setSelectedExams(selectedExams.filter((e) => e !== id));
    } else {
      setSelectedExams([...selectedExams, id]);
    }
  };

  const toggleSubject = (id: string) => {
    if (selectedSubjects.includes(id)) {
      if (selectedSubjects.length === 1) return; // keep at least 1
      setSelectedSubjects(selectedSubjects.filter((s) => s !== id));
    } else {
      setSelectedSubjects([...selectedSubjects, id]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide your full name.');
      return;
    }
    if (selectedExams.length === 0) {
      setError('Please select at least one target examination.');
      return;
    }
    if (selectedSubjects.length === 0) {
      setError('Please select at least one study subject.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await updateOnboarding({
        name: name.trim(),
        preferredLanguage,
        targetExams: selectedExams,
        subjects: selectedSubjects,
        dailyStudyGoal: dailyGoal,
      });

      // Redirect to dashboard
      navigate('/app/dashboard', { replace: true });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { error?: { message?: string } } } };
        setError(axiosErr.response?.data?.error?.message || 'Failed to save onboarding settings.');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isKn = preferredLanguage === 'Kannada';

  return (
    <div className="min-h-[85vh] py-12 px-4 sm:px-6 max-w-3xl mx-auto">
      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-surface-border shadow-soft-xl space-y-8">
        
        {/* Header */}
        <div className="space-y-2 border-b border-surface-border pb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-lavender text-primaryPurple border border-brand-200">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isKn ? 'ಹಂತ 1: ವೈಯಕ್ತಿಕ ಕಲಿಕಾ ಸೆಟ್ಟಿಂಗ್‌ಗಳು' : 'Step 1 of 1: Personalize Your Workspace'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-darkText tracking-tight">
            {isKn ? 'ನಿಮ್ಮ ಅಧ್ಯಯನ ಆದ್ಯತೆಗಳನ್ನು ಹೊಂದಿಸಿ' : 'Set Up Your AI Study Profile'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {isKn
              ? 'ನಿಮ್ಮ ಪರೀಕ್ಷೆಗಳು, ಭಾಷೆ ಮತ್ತು ಗುರಿಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ, ನಿಮ್ಮ ಅಧ್ಯಯನ ಸ್ಪೇಸ್ ಸಿದ್ಧಪಡಿಸುತ್ತೇವೆ.'
              : 'Select your target examinations, study language, and subjects so we can tailor AI quizzes and notes.'}
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block mb-0.5">Please check your inputs:</strong>
              <span>{error}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* Section 1: Name & Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {isKn ? 'ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು' : 'Your Full Name'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ramesh Kumar"
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-xs text-darkText focus:outline-none focus:border-primaryPurple focus:ring-1 focus:ring-primaryPurple"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {isKn ? 'ಪ್ರಾಥಮಿಕ ಭಾಷೆ' : 'Primary Study Language'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPreferredLanguage('English')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                    preferredLanguage === 'English'
                      ? 'bg-lavender text-primaryPurple border-primaryPurple shadow-soft-sm'
                      : 'bg-white text-slate-600 border-surface-border hover:bg-slate-50'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>English</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredLanguage('Kannada')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                    preferredLanguage === 'Kannada'
                      ? 'bg-lavender text-primaryPurple border-primaryPurple shadow-soft-sm'
                      : 'bg-white text-slate-600 border-surface-border hover:bg-slate-50'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>ಕನ್ನಡ (Kannada)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Section 2: Target Exams */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-primaryPurple" />
                <span>{isKn ? 'ಉದ್ದೇಶಿತ ಪರೀಕ್ಷೆಗಳು (ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಆಯ್ಕೆಮಾಡಬಹುದು)' : 'Target Competitive Exams (Select all that apply)'}</span>
              </label>
              <span className="text-[11px] text-slate-400 font-medium">
                {selectedExams.length} selected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AVAILABLE_EXAMS.map((exam) => {
                const isSelected = selectedExams.includes(exam.id);
                return (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => toggleExam(exam.id)}
                    className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-lavender/80 border-primaryPurple text-deepPurple shadow-soft-sm font-bold'
                        : 'bg-slate-50/70 border-surface-border text-slate-700 hover:bg-slate-100/70 font-medium'
                    }`}
                  >
                    <span className="text-xs">
                      {isKn ? exam.nameKn : exam.nameEn}
                    </span>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                        isSelected ? 'bg-primaryPurple text-white' : 'border border-slate-300'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Study Subjects */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-primaryPurple" />
                <span>{isKn ? 'ಅಧ್ಯಯನ ವಿಷಯಗಳು' : 'Focus Study Subjects'}</span>
              </label>
              <span className="text-[11px] text-slate-400 font-medium">
                {selectedSubjects.length} selected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AVAILABLE_SUBJECTS.map((sub) => {
                const isSelected = selectedSubjects.includes(sub.id);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => toggleSubject(sub.id)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-lavender/80 border-primaryPurple text-deepPurple shadow-soft-sm font-bold'
                        : 'bg-slate-50/70 border-surface-border text-slate-700 hover:bg-slate-100/70 font-medium'
                    }`}
                  >
                    <span className="text-xs">
                      {isKn ? sub.nameKn : sub.nameEn}
                    </span>
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center text-xs ${
                        isSelected ? 'bg-primaryPurple text-white' : 'border border-slate-300'
                      }`}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 4: Daily Study Goal */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-primaryPurple" />
              <span>{isKn ? 'ದೈನಂದಿನ ಅಧ್ಯಯನ ಗುರಿ' : 'Daily Study Goal'}</span>
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {GOAL_OPTIONS.map((opt) => {
                const isSelected = dailyGoal === opt.minutes;
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => setDailyGoal(opt.minutes)}
                    className={`p-3 rounded-2xl border text-center transition-all ${
                      isSelected
                        ? 'bg-primaryPurple text-white border-primaryPurple shadow-soft font-bold'
                        : 'bg-slate-50 border-surface-border text-slate-700 hover:bg-slate-100 font-medium'
                    }`}
                  >
                    <span className="text-xs block font-bold">{opt.label}</span>
                    <span className={`text-[10px] block mt-0.5 ${isSelected ? 'text-brand-200' : 'text-slate-400'}`}>
                      {isKn ? opt.descKn : opt.descEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-4 border-t border-surface-border flex items-center justify-between">
            <span className="text-xs text-slate-500">
              {isKn ? 'ನೀವು ನಂತರ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಬದಲಾಯಿಸಬಹುದು.' : 'You can update these preferences anytime.'}
            </span>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft hover:shadow-soft-lg transition-all duration-200 disabled:opacity-60"
            >
              {isSubmitting ? (
                <span>Setting up workspace...</span>
              ) : (
                <>
                  <span>{isKn ? 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಪ್ರವೇಶಿಸಿ' : 'Launch Study Workspace'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
