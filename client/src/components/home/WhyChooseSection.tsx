import React from 'react';
import {
  FolderKanban,
  ShieldCheck,
  RotateCcw,
  Target,
} from 'lucide-react';

const BENEFITS = [
  {
    icon: FolderKanban,
    title: 'All Study Resources in One Place',
    desc: 'Keep your uploaded PDFs, AI-generated notes, summaries, mind maps, flashcards, and tutor conversations organized in a single focused workspace.',
    accentBg: 'bg-brand-100 text-brand-700',
    borderAccent: 'border-t-brand-600',
  },
  {
    icon: ShieldCheck,
    title: 'Source-Referenced Learning',
    desc: 'Every note, quiz rationale, and AI Tutor explanation traces directly back to exact page numbers in your uploaded study PDFs so you can verify facts with confidence.',
    accentBg: 'bg-emerald-100 text-emerald-700',
    borderAccent: 'border-t-emerald-600',
  },
  {
    icon: RotateCcw,
    title: 'Better Revision Organisation',
    desc: 'Replace passive re-reading with structured spaced-repetition flashcard queues, bookmarked cards, and saved topic histories across your library.',
    accentBg: 'bg-blue-100 text-blue-700',
    borderAccent: 'border-t-blue-600',
  },
  {
    icon: Target,
    title: 'Focused Exam Preparation & Tracking',
    desc: 'Practise with timed quizzes and competitive mock tests featuring configurable negative marking, review markers, and complete attempt history tracking.',
    accentBg: 'bg-amber-100 text-amber-700',
    borderAccent: 'border-t-amber-600',
  },
];

export const WhyChooseSection: React.FC = () => {
  return (
    <section className="py-20 sm:py-24 bg-white border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-200">
            Why AI StudyMate
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Designed for Focused Exam Preparation
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Built for Indian competitive exam aspirants who need clarity, speed, and dependable
            revision workflows without distractions.
          </p>
        </div>

        {/* High-Contrast 2x2 Benefit Blocks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {BENEFITS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className={`rounded-2xl bg-slate-50/70 hover:bg-white border border-slate-200 border-t-4 ${item.borderAccent} p-7 sm:p-8 shadow-soft-sm hover:shadow-soft-lg transition-all duration-200 flex items-start gap-5`}
              >
                <div
                  className={`w-13 h-13 p-3.5 rounded-xl flex items-center justify-center shrink-0 ${item.accentBg}`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-extrabold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="text-base text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
