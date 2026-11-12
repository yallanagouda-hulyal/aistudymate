import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  LogOut, 
  BookOpen, 
  Target, 
  Clock, 
  CheckCircle2, 
  FileUp, 
  BrainCircuit, 
  Award 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export const DashboardPlaceholderPage: React.FC = () => {
  const { student, logout } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  if (!student) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Top Welcome & Session Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-surface-border shadow-soft flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-deepPurple to-primaryPurple text-white flex items-center justify-center font-black text-xl shadow-soft">
            {student.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-darkText tracking-tight">
                {language === 'kn' ? `ನಮಸ್ಕಾರ, ${student.name}!` : `Welcome back, ${student.name}!`}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                Active Student
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {student.email} &bull; Preferred Language: <strong className="text-primaryPurple">{student.preferredLanguage}</strong>
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={() => navigate('/onboarding')}
            className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-50 border border-surface-border hover:bg-slate-100 transition-colors"
          >
            Edit Preferences
          </button>
          <button
            onClick={handleLogout}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Onboarding Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        
        {/* Metric 1: Target Exams */}
        <div className="bg-white rounded-3xl p-6 border border-surface-border shadow-soft-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Target Exams</span>
            <div className="p-2 rounded-xl bg-lavender text-primaryPurple">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {student.targetExams.map((exam, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-lavender text-deepPurple border border-brand-200"
              >
                {exam.toUpperCase()}
              </span>
            ))}
          </div>
        </div>

        {/* Metric 2: Daily Study Goal */}
        <div className="bg-white rounded-3xl p-6 border border-surface-border shadow-soft-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Daily Goal</span>
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="pt-1">
            <span className="text-2xl font-black text-darkText">{student.dailyStudyGoal} mins</span>
            <span className="text-xs text-slate-500 block mt-0.5">Recommended daily practice routine</span>
          </div>
        </div>

        {/* Metric 3: Focus Subjects */}
        <div className="bg-white rounded-3xl p-6 border border-surface-border shadow-soft-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Focus Subjects</span>
            <div className="p-2 rounded-xl bg-blue-100 text-blue-700">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {student.subjects.map((sub, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200"
              >
                {sub.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>

      </div>

      {/* Phase 3 Milestone Banner & Next Steps Preview */}
      <div className="rounded-3xl bg-gradient-to-r from-deepPurple via-primaryPurple to-brand-800 p-8 text-white shadow-soft-xl relative overflow-hidden">
        <div className="relative z-10 space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/15 backdrop-blur-md border border-white/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-brand-200" />
            <span>Phase 3 Completed: Authentication & Onboarding Active</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
            Your Student Profile is Verified & Ready!
          </h2>
          <p className="text-xs sm:text-sm text-brand-100 leading-relaxed font-normal">
            Your session is secured via HttpOnly JWT cookies. Next in Phase 4: Study Material Library, PDF Uploads & Text Extraction, followed by AI Quiz Generation in Phase 5.
          </p>
        </div>

        <div className="mt-6 pt-6 border-t border-white/20 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-semibold">
          <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 flex items-center gap-3">
            <FileUp className="w-5 h-5 text-brand-200 shrink-0" />
            <span>Phase 4: PDF Upload & Extraction</span>
          </div>
          <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 flex items-center gap-3">
            <BrainCircuit className="w-5 h-5 text-brand-200 shrink-0" />
            <span>Phase 5: AI Quiz Engine</span>
          </div>
          <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 flex items-center gap-3">
            <Award className="w-5 h-5 text-brand-200 shrink-0" />
            <span>Phase 6: Timed Quiz Player & Results</span>
          </div>
        </div>
      </div>

    </div>
  );
};
