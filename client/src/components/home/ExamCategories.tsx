import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Train,
  Building2,
  Target,
  ShieldAlert,
  Landmark,
  BookMarked,
  ArrowRight,
} from 'lucide-react';

interface ExamCard {
  id: string;
  routeId: string;
  title: string;
  desc: string;
  tags: string[];
  icon: React.FC<{ className?: string }>;
  topBar: string;
  iconStyle: string;
  tagStyle: string;
}

const EXAM_LIST: ExamCard[] = [
  {
    id: 'ssc',
    routeId: 'ssc',
    title: 'SSC Exams',
    desc: 'Quantitative aptitude, reasoning, general awareness, and English comprehension aligned to Staff Selection Commission tiers.',
    tags: ['SSC CGL', 'SSC CHSL', 'SSC MTS', 'SSC CPO'],
    icon: Award,
    topBar: 'bg-brand-700',
    iconStyle: 'bg-brand-100 text-brand-700',
    tagStyle: 'bg-brand-50 text-brand-800 border-brand-200',
  },
  {
    id: 'railway',
    routeId: 'railway',
    title: 'Railway Exams',
    desc: 'General science, arithmetic, reasoning, and railway awareness practice for RRB and RRC recruitment stages.',
    tags: ['RRB NTPC', 'Group D', 'RRB ALP', 'RRB JE'],
    icon: Train,
    topBar: 'bg-blue-600',
    iconStyle: 'bg-blue-100 text-blue-700',
    tagStyle: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  {
    id: 'banking',
    routeId: 'more',
    title: 'Banking Exams',
    desc: 'Timed reasoning puzzles, data interpretation, banking awareness, and comprehension drills for public sector bank exams.',
    tags: ['IBPS PO', 'IBPS Clerk', 'SBI PO', 'RBI'],
    icon: Building2,
    topBar: 'bg-teal-600',
    iconStyle: 'bg-teal-100 text-teal-700',
    tagStyle: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    id: 'defence',
    routeId: 'defence',
    title: 'Defence Exams',
    desc: 'Conceptual mathematics, general knowledge, and defence awareness modules tailored for officer entry examinations.',
    tags: ['NDA', 'CDS', 'AFCAT', 'CAPF AC'],
    icon: Target,
    topBar: 'bg-rose-600',
    iconStyle: 'bg-rose-100 text-rose-700',
    tagStyle: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  {
    id: 'police',
    routeId: 'police',
    title: 'Police Examinations',
    desc: 'Constitution basics, mental ability, state history, and comprehension practice for Sub-Inspector and Constable recruitments.',
    tags: ['PSI', 'Civil Constable', 'Armed Reserve'],
    icon: ShieldAlert,
    topBar: 'bg-amber-600',
    iconStyle: 'bg-amber-100 text-amber-700',
    tagStyle: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    id: 'state-gov',
    routeId: 'state-gov',
    title: 'State Government Exams',
    desc: 'State history, polity, rural development, and general studies preparation for state public service commissions.',
    tags: ['KPSC KAS', 'FDA / SDA', 'Group C', 'PDO'],
    icon: Landmark,
    topBar: 'bg-orange-600',
    iconStyle: 'bg-orange-100 text-orange-700',
    tagStyle: 'bg-orange-50 text-orange-800 border-orange-200',
  },
];

export const ExamCategories: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section id="exams" className="py-20 sm:py-24 bg-[#F5F3FF] border-b border-brand-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider bg-white text-brand-800 border border-brand-200 shadow-2xs">
            Competitive Exam Categories
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Prepare for the Exams That Matter
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Organise your syllabus notes, mock test marking schemes, and daily practice around your
            target examination category.
          </p>
        </div>

        {/* 6 Core Exam Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {EXAM_LIST.map((exam) => {
            const Icon = exam.icon;
            return (
              <div
                key={exam.id}
                className="group rounded-2xl bg-white border border-slate-200/90 shadow-soft hover:shadow-soft-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className={`h-1.5 w-full ${exam.topBar}`} />
                  <div className="p-6 sm:p-7 space-y-4">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${exam.iconStyle}`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <h3 className="text-xl font-extrabold text-slate-900 group-hover:text-brand-700 transition-colors">
                        {exam.title}
                      </h3>
                    </div>

                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      {exam.desc}
                    </p>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {exam.tags.map((tag) => (
                        <span
                          key={tag}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${exam.tagStyle}`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-6 sm:px-7 pb-6">
                  <button
                    type="button"
                    onClick={() => navigate(`/exams/${exam.routeId}`)}
                    className="w-full py-3 px-4 rounded-xl text-sm font-bold text-slate-800 bg-slate-50 border border-slate-200 group-hover:bg-brand-700 group-hover:text-white group-hover:border-brand-700 flex items-center justify-center gap-2 transition-all duration-200"
                  >
                    <span>Explore Exam</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* 7th Category: Civil Services Wide Featured Card */}
        <div className="mt-7 rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#4C1D95] text-white p-7 sm:p-9 shadow-soft-lg flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-3xl">
            <div className="w-13 h-13 p-3.5 rounded-xl bg-white/15 border border-white/20 text-brand-200 shrink-0">
              <BookMarked className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                  Civil Services Examinations
                </h3>
                <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-white/15 text-brand-100 border border-white/20">
                  UPSC CSE &middot; State PCS &middot; Prelims &amp; Mains GS
                </span>
              </div>
              <p className="text-sm sm:text-base text-indigo-100 leading-relaxed">
                Handle long multi-chapter PDFs with source-referenced study notes, structured
                summaries, concept mind maps, and document-grounded AI Tutor explanations.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/exams/state-gov')}
            className="w-full lg:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold bg-white text-indigo-950 hover:bg-brand-50 shadow-soft transition-all hover:-translate-y-0.5"
          >
            <span>Explore Civil Services</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
