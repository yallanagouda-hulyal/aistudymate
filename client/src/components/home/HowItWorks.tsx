import React from 'react';
import {
  Target,
  FileUp,
  Sparkles,
  GraduationCap,
  TrendingUp,
} from 'lucide-react';

const JOURNEY_STEPS = [
  {
    num: '01',
    title: 'Choose your exam',
    desc: 'Select your target competitive examination and core subjects to tailor your workspace.',
    icon: Target,
    accent: 'from-brand-700 to-indigo-700',
  },
  {
    num: '02',
    title: 'Upload or explore study materials',
    desc: 'Upload text-selectable PDFs (up to 50 pages / 20 MB) into your private study library.',
    icon: FileUp,
    accent: 'from-indigo-700 to-blue-700',
  },
  {
    num: '03',
    title: 'Learn using AI-powered tools',
    desc: 'Generate structured notes, summaries, concept mind maps, and ask the AI Study Tutor.',
    icon: Sparkles,
    accent: 'from-brand-600 to-purple-700',
  },
  {
    num: '04',
    title: 'Practise and revise',
    desc: 'Attempt timed quizzes, competitive mock tests, and spaced-repetition flashcard sessions.',
    icon: GraduationCap,
    accent: 'from-emerald-600 to-teal-700',
  },
  {
    num: '05',
    title: 'Track your progress',
    desc: 'Review attempt history, inspect answer rationales, and stay on top of due revision queues.',
    icon: TrendingUp,
    accent: 'from-amber-600 to-orange-600',
  },
];

export const HowItWorks: React.FC = () => {
  return (
    <section id="how-it-works" className="py-20 sm:py-24 bg-white border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider bg-brand-100 text-brand-800 border border-brand-200">
            5-Step Learning Journey
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-tight">
            How AI StudyMate Works
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            A clear, repeatable workflow that takes you from raw study material to confident exam
            performance.
          </p>
        </div>

        {/* Connected Visual Timeline */}
        <div className="relative">
          {/* Desktop Gradient Connecting Track */}
          <div
            className="hidden lg:block absolute top-8 left-12 right-12 h-1 rounded-full bg-gradient-to-r from-brand-200 via-indigo-400 to-brand-200"
            aria-hidden="true"
          />

          {/* Mobile Vertical Connecting Track */}
          <div
            className="lg:hidden absolute top-6 bottom-6 left-7 w-0.5 bg-gradient-to-b from-brand-300 via-indigo-300 to-brand-200"
            aria-hidden="true"
          />

          <ol className="grid grid-cols-1 lg:grid-cols-5 gap-6 sm:gap-5 relative z-10">
            {JOURNEY_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.num}
                  className="relative pl-16 lg:pl-0 flex flex-col lg:items-center lg:text-center group"
                >
                  {/* Number + Icon Node */}
                  <div
                    className={`absolute left-0 top-0 lg:static w-14 h-14 rounded-2xl bg-gradient-to-br ${step.accent} text-white flex items-center justify-center shadow-soft-lg ring-4 ring-white group-hover:scale-105 transition-transform duration-200`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>

                  {/* Step Card */}
                  <div className="w-full lg:mt-6 rounded-2xl bg-slate-50 border border-slate-200/90 p-5 sm:p-6 group-hover:bg-white group-hover:border-brand-300 group-hover:shadow-soft transition-all duration-200 flex-1 flex flex-col">
                    <span className="text-xs font-extrabold font-mono text-brand-700 tracking-wider mb-1.5">
                      STEP {step.num}
                    </span>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
};
