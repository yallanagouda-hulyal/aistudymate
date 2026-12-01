import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  GraduationCap,
  Home,
  Layers,
  Rocket,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandMark } from '../common/Navbar';

const QUIZ_BARS = [
  { label: 'Q1', height: '42%' },
  { label: 'Q2', height: '58%' },
  { label: 'Q3', height: '72%' },
  { label: 'Q4', height: '84%' },
  { label: 'Q5', height: '96%' },
];

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { student } = useAuth();

  const handleGetStarted = () => {
    if (student) {
      navigate(student.onboardingCompleted ? '/dashboard' : '/onboarding');
    } else {
      navigate('/register');
    }
  };

  const handleExploreFeatures = () => {
    const el = document.getElementById('features');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-gradient-to-br from-[#F7F4FF] via-[#FCFBFD] to-[#F2ECFF] pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24 border-b border-brand-200/60"
    >
      {/* Subtle decorative ambient glow */}
      <div
        className="pointer-events-none absolute -top-24 right-[8%] h-[420px] w-[520px] rounded-full bg-gradient-to-br from-brand-300/35 via-indigo-200/30 to-transparent blur-3xl animate-soft-glow"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 left-[5%] h-[300px] w-[360px] rounded-full bg-gradient-to-tr from-brand-200/30 to-transparent blur-3xl"
        aria-hidden="true"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 xl:gap-10 items-center">
          {/* ============================================================== */}
          {/* LEFT COLUMN: Headline, Copy, CTAs & Trust Points               */}
          {/* ============================================================== */}
          <div className="lg:col-span-5 space-y-6">
            {/* Eyebrow Pill */}
            <div className="animate-fade-in-up inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-100/90 border border-brand-200/90 text-brand-700 text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.08em]">
              <Sparkles className="w-3.5 h-3.5 text-brand-700 shrink-0" />
              <span>AI-Powered Competitive Exam Companion</span>
            </div>

            {/* 3-Line Display Headline */}
            <h1 className="animate-fade-in-up-delay-1 text-[40px] sm:text-5xl xl:text-[56px] font-black text-[#13112B] tracking-[-0.025em] leading-[1.06]">
              <span className="block">Learn Smarter.</span>
              <span className="block">Practice Better.</span>
              <span className="relative inline-block italic bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#A21CAF] bg-clip-text text-transparent pr-1 pb-1">
                Achieve More.
                <svg
                  viewBox="0 0 210 12"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-[82%] h-2.5 pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 8.5C52 2.5 138 2 207 7.5"
                    stroke="url(#achieveUnderline)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  <defs>
                    <linearGradient id="achieveUnderline" x1="3" y1="6" x2="207" y2="6" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#7C3AED" />
                      <stop offset="1" stopColor="#C026D3" />
                    </linearGradient>
                  </defs>
                </svg>
              </span>
            </h1>

            {/* Supporting Description */}
            <p className="animate-fade-in-up-delay-2 text-base sm:text-lg text-slate-600 leading-relaxed max-w-lg">
              Your AI-powered companion for competitive exam preparation. Turn study materials into
              notes, quizzes and personalised revision experiences.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="animate-fade-in-up-delay-2 pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <button
                type="button"
                onClick={handleGetStarted}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl text-base font-bold text-white bg-gradient-to-r from-brand-700 to-brand-600 hover:from-brand-800 hover:to-brand-700 shadow-[0_10px_24px_-6px_rgba(109,40,217,0.48)] hover:shadow-[0_14px_28px_-6px_rgba(109,40,217,0.58)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleExploreFeatures}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-base font-bold text-[#13112B] bg-white hover:bg-brand-50/50 border border-slate-300 hover:border-brand-300 shadow-xs transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                <span>Explore Features</span>
              </button>
            </div>

            {/* Compact Trust Points */}
            <div className="animate-fade-in-up-delay-3 pt-4 flex flex-wrap items-center gap-y-2.5 text-xs sm:text-[13px] font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1.5 pr-4 sm:border-r sm:border-slate-300/80">
                <Rocket className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Free Beta Access</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-0 sm:px-4 sm:border-r sm:border-slate-300/80 mr-4 sm:mr-0">
                <FileText className="w-4 h-4 text-brand-700 shrink-0" />
                <span>Upload Your Own PDFs</span>
              </span>
              <span className="inline-flex items-center gap-1.5 sm:pl-4">
                <Layers className="w-4 h-4 text-indigo-700 shrink-0" />
                <span>Source-Referenced Learning</span>
              </span>
            </div>
          </div>

          {/* ============================================================== */}
          {/* RIGHT COLUMN: Unified 3D Student + Live AI StudyMate Workspace */}
          {/* ============================================================== */}
          <div className="lg:col-span-7 relative">
            <div className="relative mx-auto max-w-2xl lg:max-w-none">
              {/* Integrated AI StudyMate Workspace Frame (Background/Right) */}
              <div
                aria-label="AI StudyMate workspace preview"
                className="animate-fade-in-up-delay-1 relative lg:ml-14 rounded-2xl bg-white/95 backdrop-blur-sm border-2 border-brand-200/80 shadow-[0_24px_64px_-20px_rgba(76,29,149,0.24)] overflow-hidden"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {/* Mini Workspace Sidebar */}
                  <div className="hidden sm:flex sm:col-span-4 flex-col bg-[#FAF9FE] border-r border-slate-200/80 p-3.5 space-y-3">
                    <div className="flex items-center gap-2 px-1">
                      <BrandMark className="w-6 h-6" />
                      <span className="text-xs font-extrabold text-[#13112B]">AI StudyMate</span>
                    </div>

                    <div className="space-y-1 text-[11px] font-semibold">
                      <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-gradient-to-r from-brand-700 to-brand-600 text-white shadow-xs">
                        <Home className="w-3.5 h-3.5" />
                        <span>Dashboard</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600">
                        <Bot className="w-3.5 h-3.5 text-brand-600" />
                        <span>AI Tutor</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600">
                        <FileText className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Study Materials</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600">
                        <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Practice Tests</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600">
                        <Layers className="w-3.5 h-3.5 text-amber-600" />
                        <span>Flashcards</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600">
                        <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
                        <span>My Progress</span>
                      </div>
                    </div>

                    {/* Study Material Preview */}
                    <div className="mt-auto pt-3 border-t border-slate-200/80">
                      <div className="rounded-lg bg-white border border-brand-200/80 p-2 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-brand-700">
                          <BookOpen className="w-3 h-3 shrink-0" />
                          <span className="truncate">Indian_Polity_Ch3.pdf</span>
                        </div>
                        <p className="text-[10px] text-slate-500">24 pages &middot; Indexed</p>
                      </div>
                    </div>
                  </div>

                  {/* Workspace Main Widgets */}
                  <div className="sm:col-span-8 p-4 sm:p-5 space-y-3.5 bg-white">
                    {/* Workspace Greeting Row */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-[#13112B]">
                          Good Morning, Aspirant!
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Let&apos;s make progress on your exam preparation.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 border border-brand-200 text-[11px] font-bold text-brand-800 shrink-0">
                        <span>SSC CGL</span>
                        <ChevronDown className="w-3 h-3 text-brand-600" />
                      </span>
                    </div>

                    {/* Progress & Today's Tasks Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Study Progress Card */}
                      <div className="rounded-xl bg-[#FAF9FE] border border-slate-200/90 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-700">
                            Study Progress
                          </span>
                          <span className="text-[10px] font-semibold text-emerald-700">
                            On Track
                          </span>
                        </div>
                        <p className="text-2xl font-black text-[#13112B] leading-none">72%</p>
                        <div className="h-2 w-full rounded-full bg-slate-200/90 overflow-hidden">
                          <div className="h-full w-[72%] rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 animate-progress-fill" />
                        </div>
                      </div>

                      {/* Today's Tasks Card */}
                      <div className="rounded-xl bg-[#FAF9FE] border border-slate-200/90 p-3.5 space-y-2">
                        <span className="block text-[11px] font-bold text-slate-700">
                          Today&apos;s Tasks (3)
                        </span>
                        <ul className="space-y-1.5 text-[11px]">
                          <li className="flex items-center gap-2 text-slate-600">
                            <span className="w-3.5 h-3.5 rounded bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                            <span className="truncate">Revise Polity &ndash; 30 min</span>
                          </li>
                          <li className="flex items-center gap-2 text-slate-800 font-medium">
                            <span className="w-3.5 h-3.5 rounded border border-slate-300 bg-white shrink-0" />
                            <span className="truncate">Solve 20 MCQs</span>
                          </li>
                          <li className="flex items-center gap-2 text-slate-800 font-medium">
                            <span className="w-3.5 h-3.5 rounded border border-slate-300 bg-white shrink-0" />
                            <span className="truncate">Make short notes</span>
                          </li>
                        </ul>
                      </div>
                    </div>

                    {/* Quiz Performance Mini Bar Chart */}
                    <div className="rounded-xl bg-[#FAF9FE] border border-slate-200/90 p-3.5 flex items-end justify-between gap-4">
                      <div>
                        <span className="block text-[11px] font-bold text-slate-700">
                          Quiz Performance
                        </span>
                        <p className="text-xl font-black text-[#13112B] mt-1 leading-none">85%</p>
                        <span className="text-[10px] font-medium text-slate-500">
                          Last 5 Quizzes
                        </span>
                      </div>

                      <div className="flex items-end gap-1.5 h-12 pr-1" aria-hidden="true">
                        {QUIZ_BARS.map((bar) => (
                          <div
                            key={bar.label}
                            style={{ height: bar.height }}
                            className="w-3.5 rounded-t-md bg-gradient-to-t from-brand-700 to-brand-400 animate-bar-grow"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Foreground Showcase Strip: 3D Student Illustration + AI Tutor Preview */}
              <div className="relative mt-5 lg:-mt-16 z-10 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                {/* AI Tutor Conversation Preview Card */}
                <div className="animate-fade-in-up-delay-3 sm:col-span-5 lg:col-span-4 rounded-2xl bg-white border border-brand-200/90 shadow-soft-lg p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-extrabold text-[#13112B]">AI Tutor</span>
                    <span className="ml-auto text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      Page 14
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Ask a question from your PDF and get clear, source-cited explanations instantly.
                  </p>
                </div>

                {/* Custom 3D Student at Laptop Illustration */}
                <div className="animate-fade-in-up-delay-2 sm:col-span-7 lg:col-span-8">
                  <div className="relative rounded-2xl overflow-hidden bg-white border-2 border-white shadow-[0_20px_48px_-14px_rgba(49,46,129,0.28)] animate-gentle-float">
                    <img
                      src="/images/hero-student-3d.jpg"
                      alt="3D illustration of a focused competitive exam student studying on a laptop with books and notes"
                      className="w-full h-auto object-cover aspect-[16/10]"
                      loading="eager"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
