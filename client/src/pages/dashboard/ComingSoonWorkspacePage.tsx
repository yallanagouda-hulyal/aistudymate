import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Sparkles, 
  ArrowLeft, 
  Clock, 
  CheckCircle2, 
  FolderKanban, 
  FileText, 
  Layers, 
  GraduationCap, 
  Timer, 
  CalendarDays, 
  BarChart3, 
  BookMarked, 
  Newspaper 
} from 'lucide-react';

interface ComingSoonModuleConfig {
  title: string;
  tagline: string;
  phase: string;
  icon: typeof FolderKanban;
  description: string;
  features: string[];
}

const MODULE_CONFIGS: Record<string, ComingSoonModuleConfig> = {
  library: {
    title: 'My Study Library',
    tagline: 'Private Document Vault & Curated Exam Materials',
    phase: 'Phase 4',
    icon: FolderKanban,
    description:
      'Upload your personal textbook PDFs (up to 20 MB / 50 pages) and browse verified platform materials for SSC, Railway, and Police examinations.',
    features: [
      'Private PDF storage with strict ownership checks',
      'Selectable text extraction & page chunking without OCR delay',
      'StudyMate library filters: Exam, Subject, Topic, English/Kannada',
      'Bookmark and manage personal study materials',
    ],
  },
  notes: {
    title: 'AI Notes Maker',
    tagline: 'Structured Chapter Notes from Study Documents',
    phase: 'Phase 5',
    icon: FileText,
    description:
      'Transform heavy textbook PDFs into organized revision notes with chapter summaries, key takeaways, and mathematical formulas.',
    features: [
      'Short notes for quick revision and detailed notes for deep study',
      'Automated extraction of definitions, laws, and formulas',
      'Preserved source page number citations for every fact',
      'Bilingual support in English and Kannada',
    ],
  },
  summaries: {
    title: 'AI Summarizer',
    tagline: 'Rapid Chapter & Topic Revision Summaries',
    phase: 'Phase 5',
    icon: Sparkles,
    description:
      'Generate condensed takeaways and chapter summaries to drastically accelerate your revision velocity before exam day.',
    features: [
      'Chapter-level and topic-level summaries',
      'Bullet points of high-yield concepts',
      'Downloadable revision cards in Kannada and English',
    ],
  },
  quizzes: {
    title: 'AI Practice Quiz Generator',
    tagline: 'Exam-Pattern MCQ Generation from Your Notes',
    phase: 'Phase 5',
    icon: GraduationCap,
    description:
      'Generate 4-option multiple choice questions strictly grounded in your study PDFs with full server-side scoring and rationales.',
    features: [
      'Selectable question counts: 5, 10, or 20 questions',
      'Difficulty tiers: Easy, Medium, Hard',
      'Timed quiz player with mark-for-review and question navigator',
      'Source-referenced explanations for every correct answer',
    ],
  },
  'mock-tests': {
    title: 'Full Mock Tests',
    tagline: 'Timed Indian Competitive Examination Simulations',
    phase: 'Version 1.2',
    icon: Timer,
    description:
      'Experience authentic exam simulation with section cutoffs, timer countdowns, and negative marking (0.25 / 0.50 marks per incorrect response).',
    features: [
      'SSC CGL, CHSL, MTS Tier-1 mock tests',
      'Railway RRB NTPC & Group D full papers',
      'Police PSI & Constable recruitment drills',
      'Detailed percentile and rank benchmarks',
    ],
  },
  flashcards: {
    title: 'AI Flashcards & Spaced Repetition',
    tagline: 'Active Recall Cards with Spaced Review Intervals',
    phase: 'Version 1.1',
    icon: Layers,
    description:
      'Master formula memorization, GK facts, and vocabulary through automated flashcard decks using the SM-2 spaced repetition algorithm.',
    features: [
      'Automatic front/back cards generated from notes',
      'Spaced repetition schedules based on memory retention ease',
      'Quick daily 5-minute review sessions',
    ],
  },
  planner: {
    title: 'Smart Study Planner',
    tagline: 'Target-Driven Study Schedules & Exam Countdowns',
    phase: 'Version 1.1',
    icon: CalendarDays,
    description:
      'Build tailored daily and weekly study targets aligned with your exam notification dates and target score requirements.',
    features: [
      'Exam countdown clocks and milestones',
      'Daily subject target allocations',
      'Revision slot scheduling based on weak areas',
    ],
  },
  performance: {
    title: 'Performance & Weak Topic Analytics',
    tagline: 'Deep Insights into Your Exam Readiness',
    phase: 'Version 1.2',
    icon: BarChart3,
    description:
      'Pinpoint your recurring errors across Quantitative Aptitude, Reasoning, General Studies, and Kannada grammar.',
    features: [
      'Subject-wise accuracy and speed analytics',
      'Weak-topic diagnosis with targeted remediation links',
      'Retention curve metrics and consistency tracking',
    ],
  },
  'previous-papers': {
    title: 'Previous-Year Question Bank',
    tagline: 'Verified Historical Examination Papers',
    phase: 'Version 1.2',
    icon: BookMarked,
    description:
      'Practice authentic past questions from official SSC, RRB, and Police recruitment shifts with verified official answer keys.',
    features: [
      'Exam, year, and shift-wise filtering',
      'Distinguished from AI-generated questions',
      'Detailed step-by-step verified solutions',
    ],
  },
  'current-affairs': {
    title: 'Current Affairs & Daily GK',
    tagline: 'Dated News Summaries & Daily Practice MCQs',
    phase: 'Version 2.0',
    icon: Newspaper,
    description:
      'Stay updated with national, international, and Karnataka state current affairs curated for competitive examinations.',
    features: [
      'Daily dated summaries with source attribution',
      'Daily 10-question practice MCQs',
      'Monthly compilation PDFs in English and Kannada',
    ],
  },
};

interface ComingSoonWorkspacePageProps {
  moduleKey: string;
}

export const ComingSoonWorkspacePage: React.FC<ComingSoonWorkspacePageProps> = ({ moduleKey }) => {
  const config = MODULE_CONFIGS[moduleKey] || {
    title: 'Upcoming Workspace Module',
    tagline: 'Under active engineering for AI StudyMate',
    phase: 'Upcoming Phase',
    icon: Sparkles,
    description: 'This module is scheduled for release in an upcoming project phase.',
    features: ['Integrates directly into your student study workspace'],
  };

  const Icon = config.icon;

  return (
    <div className="max-w-4xl mx-auto py-6 sm:py-10 space-y-8 animate-in fade-in duration-200">
      
      {/* Top back navigation */}
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primaryPurple transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard Overview</span>
        </Link>
      </div>

      {/* Main Roadmap Card */}
      <div className="bg-white rounded-3xl p-8 sm:p-12 border border-surface-border shadow-soft-lg space-y-8 relative overflow-hidden">
        
        {/* Decorative corner tag */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-surface-border">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center shadow-soft shrink-0">
              <Icon className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  {config.phase} Scheduled
                </span>
                <span className="text-xs font-bold text-primaryPurple flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Coming Soon</span>
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-darkText tracking-tight">
                {config.title}
              </h1>
              <p className="text-xs font-semibold text-slate-400 mt-0.5">
                {config.tagline}
              </p>
            </div>
          </div>

          <Link
            to="/dashboard"
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors text-center"
          >
            Return to Dashboard
          </Link>
        </div>

        {/* Detailed Description */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-darkText">Module Purpose</h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
            {config.description}
          </p>
        </div>

        {/* Upcoming Capabilities */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-darkText">Planned Capabilities in {config.phase}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {config.features.map((feat, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-[#FAFAFE] border border-surface-border flex items-start gap-3"
              >
                <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs text-slate-700 font-medium leading-relaxed">
                  {feat}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Notice Box */}
        <div className="p-4 rounded-2xl bg-lavender/60 border border-brand-200 text-xs text-slate-600 leading-relaxed flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-primaryPurple shrink-0" />
          <span>
            This module is being built in the designated phase as part of the modular monolith architecture.
            No fake mock generators or dummy APIs are active in this workspace.
          </span>
        </div>

      </div>

    </div>
  );
};
