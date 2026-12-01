import React, { useState } from 'react';
import {
  MessageSquare,
  FileText,
  GraduationCap,
  Layers,
  BookOpen,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Flag,
} from 'lucide-react';

type ShowcaseTabId = 'grounded' | 'resources' | 'quiz' | 'flashcards';

interface ShowcaseTab {
  id: ShowcaseTabId;
  label: string;
  title: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}

const SHOWCASE_TABS: ShowcaseTab[] = [
  {
    id: 'grounded',
    label: 'Source-Grounded AI',
    title: 'Answers Grounded Strictly in Your PDFs',
    desc: 'Ask the AI Study Tutor anything from your uploaded chapters. Every answer is retrieved from your document pages and paired with clickable page citations that jump the PDF reader straight to the source.',
    icon: MessageSquare,
  },
  {
    id: 'resources',
    label: 'Study Resources',
    title: 'Notes, Summaries & Mind Maps in One Workspace',
    desc: 'Generate detailed chapter notes, quick-revision summaries, and interactive concept mind maps from the same uploaded PDF without re-uploading or switching apps.',
    icon: FileText,
  },
  {
    id: 'quiz',
    label: 'Quiz Practice',
    title: 'Timed Practice & Competitive Mock Tests',
    desc: 'Practise in an authentic exam interface with countdown timers, configurable negative marking, keyboard shortcuts (A–D / 1–4), mark-for-review flags, and instant graded explanations.',
    icon: GraduationCap,
  },
  {
    id: 'flashcards',
    label: 'Flashcard Revision',
    title: 'Spaced-Repetition Decks That Adapt to You',
    desc: 'Turn dense syllabus facts into active-recall flashcards. Rate each card after revealing the answer so the SM-2 engine schedules reviews right when your memory needs reinforcement.',
    icon: Layers,
  },
];

export const DetailedFeatures: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ShowcaseTabId>('grounded');
  const current = SHOWCASE_TABS.find((t) => t.id === activeTab) || SHOWCASE_TABS[0];

  return (
    <section className="py-20 sm:py-24 bg-[#F8F7FC] border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-14">
          <span className="inline-block px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider bg-brand-100 text-brand-800 border border-brand-200">
            Inside AI StudyMate
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Built Around How Aspirants Actually Study
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Explore how your uploaded syllabus PDF connects seamlessly across tutoring, study
            resources, timed quizzes, and spaced revision.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div
          role="tablist"
          aria-label="Product showcase views"
          className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 mb-10"
        >
          {SHOWCASE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-brand-700 to-indigo-700 text-white shadow-soft-lg'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-brand-300 hover:text-brand-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Showcase Panel: Left Visual Artwork + Right Live Interface Mockup */}
        <div
          role="tabpanel"
          className="rounded-2xl bg-white border border-slate-200 shadow-soft-xl p-6 sm:p-8 lg:p-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Column: Description + Bespoke Concept Illustration */}
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-3">
                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                  {current.title}
                </h3>
                <p className="text-base text-slate-600 leading-relaxed">
                  {current.desc}
                </p>
              </div>

              <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#F8F7FC] p-2">
                <img
                  src="/images/ai-learning-visual.jpg"
                  alt="Study document transforming into structured notes, mind maps, flashcards, and quiz practice"
                  className="w-full h-auto rounded-lg object-cover aspect-[16/10]"
                  loading="lazy"
                />
              </div>
            </div>

            {/* Right Column: Dynamic Realistic Product Mockup */}
            <div className="lg:col-span-7">
              {activeTab === 'grounded' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <span className="text-sm font-bold text-slate-900">
                      Split-Screen PDF Reader &amp; AI Study Tutor
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Zero-Fabrication Citations
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* PDF Excerpt Side */}
                    <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                        <span>Indian_Polity_Ch3.pdf</span>
                        <span className="text-brand-700">Page 14</span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed border-l-3 border-brand-600 pl-3 bg-brand-50/40 py-2 rounded-r-lg">
                        &ldquo;Article 21 declares that no person shall be deprived of life or
                        personal liberty except according to procedure established by law.&rdquo;
                      </p>
                    </div>

                    {/* Tutor Answer Side */}
                    <div className="rounded-xl bg-white border border-brand-200 p-4 space-y-3">
                      <span className="text-xs font-bold text-brand-700 uppercase tracking-wider">
                        Grounded Tutor Reply
                      </span>
                      <p className="text-sm text-slate-800 leading-relaxed">
                        Article 21 protects both citizens and non-citizens against arbitrary executive
                        and legislative action.
                      </p>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-50 border border-brand-200 text-xs font-bold text-brand-700">
                        <BookOpen className="w-3.5 h-3.5" />
                        Verified: Page 14
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'resources' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <span className="text-sm font-bold text-slate-900">
                      Generated Study Resources &mdash; Modern History PDF
                    </span>
                    <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200">
                      3 Formats Ready
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-slate-900">Detailed Chapter Notes</h4>
                        <p className="text-sm text-slate-600">
                          Key constitutional acts (1909, 1919, 1935) with timeline bullets and
                          source page markers.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-lg shrink-0">
                        pp. 1&ndash;18
                      </span>
                    </div>

                    <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-slate-900">Quick Revision Summary</h4>
                        <p className="text-sm text-slate-600">
                          High-yield facts condensed into a 3-minute pre-exam checklist.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg shrink-0">
                        Ready
                      </span>
                    </div>

                    <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-slate-900">Interactive Mind Map</h4>
                        <p className="text-sm text-slate-600">
                          Hierarchical visual tree with node inspector and PNG / SVG export.
                        </p>
                      </div>
                      <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg shrink-0">
                        24 Nodes
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'quiz' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <span className="text-sm font-bold text-slate-900">
                      SSC CGL Mock Test &middot; +2.0 / &minus;0.5 Marking
                    </span>
                    <div className="flex items-center gap-3 text-xs font-bold">
                      <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                        <Flag className="w-3.5 h-3.5" />
                        Marked: 2
                      </span>
                      <span className="inline-flex items-center gap-1 text-brand-800 bg-brand-50 border border-brand-200 px-2.5 py-1 rounded-lg">
                        <Clock className="w-3.5 h-3.5" />
                        24:18
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
                    <p className="text-base font-bold text-slate-900 leading-snug">
                      Q12. Which Article of the Indian Constitution is described by Dr. B.R.
                      Ambedkar as the &ldquo;heart and soul of the Constitution&rdquo;?
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm font-semibold">
                      <div className="px-4 py-3 rounded-xl border border-slate-200 text-slate-700">
                        A. Article 14
                      </div>
                      <div className="px-4 py-3 rounded-xl border border-slate-200 text-slate-700">
                        B. Article 19
                      </div>
                      <div className="px-4 py-3 rounded-xl border-2 border-emerald-500 bg-emerald-50 text-emerald-950 flex items-center justify-between">
                        <span>C. Article 32</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="px-4 py-3 rounded-xl border border-slate-200 text-slate-700">
                        D. Article 44
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'flashcards' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <span className="text-sm font-bold text-slate-900">
                      Spaced-Repetition Session &middot; General Science
                    </span>
                    <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-full border border-brand-200">
                      Card 09 of 20
                    </span>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Front
                      </span>
                      <p className="text-base font-bold text-slate-900 mt-1">
                        What is the SI unit of electrical resistance, and how is it defined by
                        Ohm&apos;s Law?
                      </p>
                    </div>
                    <div className="pt-3 border-t border-slate-200">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Back (Answer Revealed)
                      </span>
                      <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                        The SI unit is the <strong className="text-slate-900">Ohm (&Omega;)</strong>.
                        By Ohm&apos;s Law, resistance is the ratio of potential difference to
                        current (<strong className="text-slate-900">R = V / I</strong>).
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
