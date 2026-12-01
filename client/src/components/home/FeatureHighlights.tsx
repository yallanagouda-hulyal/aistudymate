import React from 'react';
import {
  FileText,
  BookOpen,
  GraduationCap,
  Network,
  Layers,
  RotateCcw,
  CheckCircle2,
  Clock,
} from 'lucide-react';

export const FeatureHighlights: React.FC = () => {
  return (
    <section id="features" className="py-20 sm:py-24 bg-white border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider bg-brand-100 text-brand-800 border border-brand-200">
            Learning Tools
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Everything You Need to Study Smarter
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Upload your syllabus PDF once and unlock six connected AI tools built to turn passive
            reading into structured exam mastery.
          </p>
        </div>

        {/* Asymmetric Visually Varied Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-7">
          {/* 1. AI Notes Maker (Wide 7 cols) */}
          <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-white to-[#F7F5FF] border border-brand-200/80 p-6 sm:p-8 shadow-soft hover:shadow-soft-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-brand-700 text-white flex items-center justify-center shadow-soft-sm">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                AI Notes Maker
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Transform dense textbook chapters into clean, exam-focused study notes organized
                with headings, definitions, and verified PDF page citations.
              </p>
            </div>

            {/* Mini Interface Preview */}
            <div className="rounded-xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-sm font-bold text-slate-900">
                  Fundamental Rights &mdash; Articles 14 to 22
                </span>
                <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-md border border-brand-200">
                  pp. 11&ndash;16
                </span>
              </div>
              <div className="space-y-2 text-sm text-slate-700">
                <p>
                  <strong className="text-slate-900">Article 14:</strong> Equality before law &amp;
                  equal protection; permits reasonable classification.{' '}
                  <span className="text-xs font-bold text-brand-700">[Page 12]</span>
                </p>
                <p>
                  <strong className="text-slate-900">Article 21:</strong> Procedure established by
                  law must be just, fair, and reasonable.{' '}
                  <span className="text-xs font-bold text-brand-700">[Page 14]</span>
                </p>
              </div>
            </div>
          </div>

          {/* 2. AI Summarizer (5 cols) */}
          <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#1E1B4B] to-[#312E81] text-white p-6 sm:p-8 shadow-soft-lg hover:shadow-soft-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-white/15 border border-white/20 text-brand-200 flex items-center justify-center">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                AI Summarizer
              </h3>
              <p className="text-base text-indigo-100 leading-relaxed">
                Condense lengthy chapters into crisp executive and quick-revision briefs so you can
                review high-yield points in minutes before an exam.
              </p>
            </div>

            {/* Mini Interface Preview */}
            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-2.5 text-sm text-indigo-50">
              <div className="flex items-center justify-between text-xs font-bold text-brand-200 uppercase tracking-wider">
                <span>Quick Revision Brief</span>
                <span>18 pages &rarr; 3 min</span>
              </div>
              <ul className="space-y-2">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Repo Rate controls short-term bank liquidity.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>CRR &amp; SLR regulate commercial credit creation.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* 3. AI Quiz Generator (5 cols) */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-soft hover:shadow-soft-xl hover:border-brand-300 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                AI Quiz Generator
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Create syllabus-aligned practice quizzes and timed competitive mock tests with
                negative marking, keyboard shortcuts, and source explanations.
              </p>
            </div>

            {/* Mini Quiz Preview */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-brand-700">Question 04 / 20</span>
                <span className="inline-flex items-center gap-1 text-slate-700">
                  <Clock className="w-3.5 h-3.5 text-brand-600" />
                  14:22
                </span>
              </div>
              <p className="text-sm font-semibold text-slate-900">
                Which writ commands a public official to perform an official duty?
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                <div className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-700">
                  A. Habeas Corpus
                </div>
                <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-500 text-emerald-900 flex items-center justify-between">
                  <span>B. Mandamus</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                </div>
              </div>
            </div>
          </div>

          {/* 4. AI Mind Maps (Wide 7 cols) */}
          <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#F5F3FF] via-white to-[#EEF2FF] border border-indigo-200/80 p-6 sm:p-8 shadow-soft hover:shadow-soft-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-indigo-700 text-white flex items-center justify-center shadow-xs">
                <Network className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                AI Mind Maps
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Visualise complex chapters as interactive hierarchical concept trees. Inspect any
                branch for source page citations and export as Markdown, SVG, or PNG.
              </p>
            </div>

            {/* Mini Mind Map Preview */}
            <div className="rounded-xl bg-white border border-indigo-200/70 p-5 flex flex-col items-center space-y-3 shadow-xs">
              <div className="px-4 py-2 rounded-xl bg-indigo-900 text-white text-sm font-bold shadow-xs">
                Constitutional Writs (Article 32)
              </div>
              <div className="w-0.5 h-4 bg-indigo-300" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full text-center text-xs sm:text-sm">
                <div className="p-3 rounded-xl bg-brand-50 border border-brand-200">
                  <p className="font-bold text-brand-900">Personal Liberty</p>
                  <p className="text-slate-600 mt-0.5">Habeas Corpus</p>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <p className="font-bold text-blue-900">Public Duty</p>
                  <p className="text-slate-600 mt-0.5">Mandamus</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="font-bold text-emerald-900">Judicial Control</p>
                  <p className="text-slate-600 mt-0.5">Certiorari &middot; Prohibition</p>
                </div>
              </div>
            </div>
          </div>

          {/* 5. AI Flashcards (6 cols) */}
          <div className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-soft hover:shadow-soft-xl hover:border-amber-300 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                AI Flashcards
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Convert key definitions, dates, and formulas from your uploaded PDFs into
                active-recall flashcard decks organized by subject and difficulty.
              </p>
            </div>

            {/* Mini Flashcard Preview */}
            <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-4 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Active Recall Card &middot; Modern History
              </p>
              <p className="text-sm font-bold text-slate-900">
                Q: Which Act introduced dyarchy in the Indian provinces?
              </p>
              <p className="text-sm text-slate-700 pt-2 border-t border-amber-200/80">
                <strong className="text-emerald-800">Answer:</strong> Government of India Act, 1919
                (Montagu&ndash;Chelmsford Reforms).
              </p>
            </div>
          </div>

          {/* 6. Smart Revision (6 cols) */}
          <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-white to-[#EFF6FF] border border-blue-200/80 p-6 sm:p-8 shadow-soft hover:shadow-soft-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-xl bg-blue-700 text-white flex items-center justify-center shadow-xs">
                <RotateCcw className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Smart Revision
              </h3>
              <p className="text-base text-slate-600 leading-relaxed">
                Spaced-repetition scheduling adapts to your recall confidence so difficult topics
                reappear sooner while mastered concepts stay fresh with less effort.
              </p>
            </div>

            {/* Mini SM-2 Rating Preview */}
            <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                <span>Spaced Repetition Confidence Rating</span>
                <span className="text-blue-700">SM-2 Engine</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-xs font-bold">
                <div className="py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                  Again
                  <span className="block text-[11px] font-medium opacity-80">1 day</span>
                </div>
                <div className="py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                  Hard
                  <span className="block text-[11px] font-medium opacity-80">2 days</span>
                </div>
                <div className="py-2 rounded-lg bg-brand-100 border border-brand-300 text-brand-900">
                  Good
                  <span className="block text-[11px] font-medium opacity-80">4 days</span>
                </div>
                <div className="py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                  Easy
                  <span className="block text-[11px] font-medium opacity-80">7 days</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
