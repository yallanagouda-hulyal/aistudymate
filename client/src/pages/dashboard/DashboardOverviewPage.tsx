import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Sparkles, 
  Clock, 
  BookOpen, 
  FileText, 
  FileUp, 
  GraduationCap, 
  TrendingUp, 
  Calendar, 
  ArrowRight, 
  AlertCircle, 
  RefreshCw,
  FolderKanban,
  Award,
  Inbox
} from 'lucide-react';
import { studentApi } from '../../services/studentApi';
import { DashboardOverviewData } from '../../types/dashboard';
import { QuickActionModal, QuickActionDetails } from '../../components/dashboard/QuickActionModal';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export const DashboardOverviewPage: React.FC = () => {
  const { student: authStudent } = useAuth();
  const { language } = useLanguage();
  const [dashboardData, setDashboardData] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeModalAction, setActiveModalAction] = useState<QuickActionDetails | null>(null);

  const isKn = language === 'kn';

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await studentApi.getDashboardOverview();
      if (res.success) {
        setDashboardData(res.data);
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to load dashboard data.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const student = dashboardData?.student || authStudent;
  const stats = dashboardData?.statistics;
  const todayProgress = dashboardData?.todayProgress;
  const weeklyActivity = dashboardData?.weeklyActivity || [];
  const recentActivities = dashboardData?.recentActivities || [];

  const handleQuickAction = (actionKey: 'notes' | 'summaries' | 'quiz' | 'upload') => {
    switch (actionKey) {
      case 'notes':
        setActiveModalAction({
          title: 'AI Notes Maker',
          phase: 'Phase 5',
          description:
            'Automatically extracts structured chapter notes, important definitions, formulas, and bullet points directly from your uploaded study PDFs.',
          upcomingFeatures: [
            'Short & detailed note formats',
            'Syllabus-aligned key point extraction',
            'Formulas and definitions table with source page references',
            'Export to Markdown & PDF',
          ],
          routePath: '/dashboard/notes',
        });
        break;
      case 'summaries':
        setActiveModalAction({
          title: 'AI Summarizer',
          phase: 'Phase 5',
          description:
            'Generates rapid chapter summaries, topic overviews, and high-yield takeaway lists for last-minute revision before exams.',
          upcomingFeatures: [
            'Chapter and topic-level summaries',
            'Key takeaway cards with source citations',
            'Quick-revision points in English and Kannada',
          ],
          routePath: '/dashboard/summaries',
        });
        break;
      case 'quiz':
        setActiveModalAction({
          title: 'AI Practice Quiz Generator',
          phase: 'Phase 5',
          description:
            'Creates 4-option MCQs tailored to Indian competitive exams (SSC, Railway, Police) with customizable question counts and difficulty tiers.',
          upcomingFeatures: [
            '5, 10, or 20 questions per quiz',
            'Easy, Medium, Hard difficulty tiers',
            'English and Kannada language selection',
            'Server-side grading & line-by-line explanations',
          ],
          routePath: '/dashboard/quizzes',
        });
        break;
      case 'upload':
        setActiveModalAction({
          title: 'Study Material & PDF Ingestion',
          phase: 'Phase 4',
          description:
            'Allows you to upload your personal textbook PDFs (up to 5 MB / 25 pages) and organize them into your private learning vault.',
          upcomingFeatures: [
            'Secure private PDF storage',
            'Text-selectable extraction without OCR delay',
            'Reusable page chunking across all AI modules',
          ],
          routePath: '/dashboard/library',
        });
        break;
    }
  };

  if (loading && !dashboardData) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
        <RefreshCw className="w-6 h-6 text-primaryPurple animate-spin" />
        <span className="text-xs font-semibold text-slate-500">Loading your student dashboard...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      
      {/* ========================================================= */}
      {/* 1. HERO WELCOME CARD */}
      {/* ========================================================= */}
      <div className="relative rounded-3xl bg-gradient-to-r from-deepPurple via-primaryPurple to-brand-700 p-6 sm:p-8 text-white shadow-soft-xl overflow-hidden">
        {/* Decorative circle glow */}
        <div className="absolute right-0 top-0 -mr-10 -mt-10 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white/15 backdrop-blur-md border border-white/20">
              <Sparkles className="w-3.5 h-3.5 text-brand-200" />
              <span>{isKn ? 'ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷಾ ಸಿದ್ಧತೆ' : 'Competitive Exam Preparation'}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {isKn ? `ಸ್ವಾಗತ, ${student?.name}!` : `Welcome back, ${student?.name}!`}
            </h1>

            <p className="text-xs sm:text-sm text-brand-100 font-normal leading-relaxed">
              {isKn
                ? 'ನಿಮ್ಮ ದೈನಂದಿನ ಅಧ್ಯಯನ ಗುರಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ಇಂದೇ ಅಭ್ಯಾಸ ಆರಂಭಿಸಿ. ನಿಮ್ಮ ಪ್ರಗತಿ ಇಲ್ಲಿ ದಾಖಲಾಗುತ್ತದೆ.'
                : 'Track your daily study streak, manage your exam notes, and build exam-ready mastery with AI.'}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-white/90">Target:</span>
              {student?.targetExams.map((exam, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-lg text-[11px] font-black uppercase bg-white text-deepPurple shadow-soft-sm"
                >
                  {exam}
                </span>
              ))}
              <span className="text-xs font-medium text-brand-200 ml-2">
                &bull; Language: <strong>{student?.preferredLanguage}</strong>
              </span>
            </div>
          </div>

          {/* Today Goal Progress Widget */}
          <div className="shrink-0 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 w-full md:w-64 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-brand-200" />
                <span>Today's Goal</span>
              </span>
              <span className="font-extrabold text-brand-100">
                {todayProgress?.minutesSpent || 0} / {student?.dailyStudyGoal || 45} mins
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-white/20 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-brand-300 h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${todayProgress?.percentage || 0}%` }}
              />
            </div>

            <span className="text-[10px] text-brand-200 block text-right">
              {todayProgress?.percentage === 0
                ? 'Start studying today to track streak'
                : `${todayProgress?.percentage}% of daily goal met`}
            </span>
          </div>
        </div>
      </div>

      {/* Error alert if any */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchDashboard}
            className="text-xs font-bold text-rose-700 underline hover:text-rose-900"
          >
            Retry
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. REAL LEARNING METRICS STATS GRID */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Stat 1: Uploaded PDFs */}
        <div className="bg-white rounded-3xl p-6 border border-surface-border shadow-soft-sm hover:shadow-soft transition-all space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">My Library</span>
            <div className="p-2.5 rounded-xl bg-purple-50 text-primaryPurple">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="pt-1">
            <span className="text-2xl sm:text-3xl font-black text-darkText tracking-tight">
              {stats?.documentsUploaded || 0}
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">
              Study PDFs uploaded
            </span>
          </div>
        </div>

        {/* Stat 2: AI Notes & Summaries */}
        <div className="bg-white rounded-3xl p-6 border border-surface-border shadow-soft-sm hover:shadow-soft transition-all space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">AI Notes & Summaries</span>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="pt-1">
            <span className="text-2xl sm:text-3xl font-black text-darkText tracking-tight">
              {(stats?.notesGenerated || 0) + (stats?.summariesCreated || 0)}
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">
              Structured study sets
            </span>
          </div>
        </div>

        {/* Stat 3: Quizzes Completed */}
        <div className="bg-white rounded-3xl p-6 border border-surface-border shadow-soft-sm hover:shadow-soft transition-all space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Quizzes Attempted</span>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <div className="pt-1">
            <span className="text-2xl sm:text-3xl font-black text-darkText tracking-tight">
              {stats?.totalQuizzesAttempted || 0}
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">
              Practice sessions completed
            </span>
          </div>
        </div>

        {/* Stat 4: Average Score */}
        <div className="bg-white rounded-3xl p-6 border border-surface-border shadow-soft-sm hover:shadow-soft transition-all space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Average Retention</span>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="pt-1">
            <span className="text-2xl sm:text-3xl font-black text-darkText tracking-tight">
              {stats && stats.totalQuizzesAttempted > 0 ? `${stats.averageScorePercentage}%` : '0%'}
            </span>
            <span className="text-xs text-slate-500 block mt-0.5">
              {stats && stats.totalQuizzesAttempted > 0 ? 'Across all tests' : 'Complete a quiz to measure'}
            </span>
          </div>
        </div>

      </div>

      {/* ========================================================= */}
      {/* 3. QUICK ACTIONS GRID */}
      {/* ========================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-darkText">
              {isKn ? 'ತ್ವರಿತ ಕ್ರಿಯೆಗಳು (Quick Actions)' : 'Quick Study Actions'}
            </h3>
            <p className="text-xs text-slate-500">
              Turn study materials into practice drills and revision packs.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Action 1: Upload Study Material */}
          <button
            onClick={() => handleQuickAction('upload')}
            className="group p-5 rounded-3xl bg-white border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft-lg text-left transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                <FileUp className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-darkText group-hover:text-primaryPurple transition-colors">
                Upload Study Material
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Add PDF notes up to 25 pages to your private library.
              </p>
            </div>
            <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-primaryPurple">
              <span>Upload Document</span>
              <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          {/* Action 2: Generate AI Notes */}
          <button
            onClick={() => handleQuickAction('notes')}
            className="group p-5 rounded-3xl bg-white border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft-lg text-left transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                <FileText className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-darkText group-hover:text-primaryPurple transition-colors">
                Generate AI Notes
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Extract chapter notes, formulas, and key points with citations.
              </p>
            </div>
            <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-primaryPurple">
              <span>Create Notes</span>
              <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          {/* Action 3: Summarize Material */}
          <button
            onClick={() => handleQuickAction('summaries')}
            className="group p-5 rounded-3xl bg-white border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft-lg text-left transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-deepPurple flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                <Sparkles className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-darkText group-hover:text-primaryPurple transition-colors">
                Summarize Material
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Quick takeaways and high-yield revision bullet points.
              </p>
            </div>
            <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-primaryPurple">
              <span>Generate Summary</span>
              <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          {/* Action 4: Create AI Quiz */}
          <button
            onClick={() => handleQuickAction('quiz')}
            className="group p-5 rounded-3xl bg-white border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft-lg text-left transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-darkText group-hover:text-primaryPurple transition-colors">
                Create AI Quiz
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Exam-pattern MCQs with timers, review markers & scoring.
              </p>
            </div>
            <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-primaryPurple">
              <span>Start Quiz</span>
              <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

        </div>
      </div>

      {/* ========================================================= */}
      {/* 4. WEEKLY ACTIVITY & FOCUS SUBJECTS */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Weekly Activity Tracker (2 cols on desktop) */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-7 border border-surface-border shadow-soft-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-darkText flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primaryPurple" />
                <span>Weekly Study Activity</span>
              </h3>
              <p className="text-xs text-slate-500">
                Consistency is key to clearing high-cutoff exams.
              </p>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              {stats?.studyStreakDays || 0} day streak
            </span>
          </div>

          {/* 7-day visual bar grid */}
          <div className="pt-3 grid grid-cols-7 gap-2 text-center">
            {weeklyActivity.map((d, idx) => (
              <div key={idx} className="flex flex-col items-center space-y-2">
                <div
                  className={`w-full h-16 rounded-xl flex items-end justify-center pb-2 transition-all ${
                    d.isToday
                      ? 'bg-lavender border-2 border-primaryPurple'
                      : d.hasActivity
                        ? 'bg-emerald-100 border border-emerald-300'
                        : 'bg-slate-50 border border-slate-100'
                  }`}
                >
                  <span className={`text-[10px] font-bold ${d.isToday ? 'text-primaryPurple' : 'text-slate-400'}`}>
                    {d.activityCount > 0 ? `${d.activityCount} drills` : '-'}
                  </span>
                </div>
                <span className={`text-xs font-bold ${d.isToday ? 'text-primaryPurple' : 'text-slate-500'}`}>
                  {d.day}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 text-xs text-slate-400 text-center">
            Daily goal: {student?.dailyStudyGoal} minutes per session.
          </div>
        </div>

        {/* Selected Focus Subjects */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-surface-border shadow-soft-sm space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-darkText flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primaryPurple" />
                <span>Selected Focus Subjects</span>
              </h3>
              <Link
                to="/dashboard/profile"
                className="text-xs font-bold text-primaryPurple hover:underline"
              >
                Edit
              </Link>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Your syllabus practice questions will be generated around these areas.
            </p>

            <div className="flex flex-wrap gap-2">
              {student?.subjects.map((sub, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-lavender/70 text-deepPurple border border-brand-200"
                >
                  {sub.replace('_', ' ')}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <span className="text-[11px] text-slate-400 block">
              Exam Language: <strong className="text-primaryPurple">{student?.preferredLanguage}</strong>
            </span>
          </div>
        </div>

      </div>

      {/* ========================================================= */}
      {/* 5. RECENT ACTIVITY LOG (Honest Empty State) */}
      {/* ========================================================= */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-surface-border shadow-soft-sm space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-surface-border">
          <div>
            <h3 className="text-sm font-bold text-darkText">Recent Learning Activities</h3>
            <p className="text-xs text-slate-500">Live activity log from your practice sessions.</p>
          </div>
        </div>

        {recentActivities.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto shadow-soft-sm">
              <Inbox className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-darkText">No recent activity yet</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Start learning to see your study progress, quiz results, and generated revision notes here.
              </p>
            </div>
            <button
              onClick={() => handleQuickAction('quiz')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft transition-all"
            >
              <span>Explore AI Quiz Practice</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentActivities.map((act) => (
              <div key={act.id} className="py-3.5 flex items-center justify-between text-xs">
                <div className="flex items-center space-x-3">
                  <div className="p-2 rounded-xl bg-lavender text-primaryPurple">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-darkText block">{act.title}</span>
                    {act.details && <span className="text-[11px] text-slate-500">{act.details}</span>}
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(act.timestamp).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Action Modal */}
      <QuickActionModal
        action={activeModalAction}
        onClose={() => setActiveModalAction(null)}
      />

    </div>
  );
};
