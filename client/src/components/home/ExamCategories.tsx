import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Award, 
  Train, 
  ShieldAlert, 
  Landmark, 
  Target, 
  Compass, 
  ArrowRight,
  BookOpen
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const ExamCategories: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const exams = [
    {
      id: 'ssc',
      icon: Award,
      title: t.exams.sscTitle,
      desc: t.exams.sscDesc,
      tags: t.exams.sscTags,
      badge: 'High Priority',
      badgeColor: 'bg-purple-100 text-deepPurple',
      accentColor: 'text-primaryPurple',
      iconBg: 'bg-lavender',
    },
    {
      id: 'railway',
      icon: Train,
      title: t.exams.railwayTitle,
      desc: t.exams.railwayDesc,
      tags: t.exams.railwayTags,
      badge: 'RRB 2026',
      badgeColor: 'bg-blue-100 text-blue-800',
      accentColor: 'text-blue-700',
      iconBg: 'bg-blue-50',
    },
    {
      id: 'police',
      icon: ShieldAlert,
      title: t.exams.policeTitle,
      desc: t.exams.policeDesc,
      tags: t.exams.policeTags,
      badge: 'State & Central',
      badgeColor: 'bg-emerald-100 text-emerald-800',
      accentColor: 'text-emerald-700',
      iconBg: 'bg-emerald-50',
    },
    {
      id: 'state-gov',
      icon: Landmark,
      title: t.exams.stateTitle,
      desc: t.exams.stateDesc,
      tags: t.exams.stateTags,
      badge: 'KPSC & Others',
      badgeColor: 'bg-amber-100 text-amber-800',
      accentColor: 'text-amber-700',
      iconBg: 'bg-amber-50',
    },
    {
      id: 'defence',
      icon: Target,
      title: t.exams.defenceTitle,
      desc: t.exams.defenceDesc,
      tags: t.exams.defenceTags,
      badge: 'UPSC / CDS',
      badgeColor: 'bg-rose-100 text-rose-800',
      accentColor: 'text-rose-700',
      iconBg: 'bg-rose-50',
    },
    {
      id: 'more',
      icon: Compass,
      title: t.exams.moreTitle,
      desc: t.exams.moreDesc,
      tags: t.exams.moreTags,
      badge: 'Expanding',
      badgeColor: 'bg-slate-100 text-slate-800',
      accentColor: 'text-slate-700',
      iconBg: 'bg-slate-100',
    },
  ];

  return (
    <section id="exams" className="py-20 sm:py-24 bg-[#F8F7FC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <span className="px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-lavender text-primaryPurple border border-brand-200">
            {t.exams.badge}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-darkText tracking-tight">
            {t.exams.title}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 font-normal">
            {t.exams.subtitle}
          </p>
        </div>

        {/* 6 Exam Category Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {exams.map((exam) => {
            const Icon = exam.icon;
            return (
              <div
                key={exam.id}
                className="group bg-white rounded-3xl p-7 border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft-xl transition-all duration-300 flex flex-col justify-between hover:-translate-y-1.5"
              >
                <div>
                  {/* Top Bar with Icon & Badge */}
                  <div className="flex items-center justify-between mb-5">
                    <div className={`w-13 h-13 p-3.5 rounded-2xl ${exam.iconBg} ${exam.accentColor} shadow-soft-sm group-hover:scale-105 transition-transform`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className={`text-[11px] font-bold px-3 py-1 rounded-full ${exam.badgeColor}`}>
                      {exam.badge}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-lg sm:text-xl font-bold text-darkText group-hover:text-primaryPurple transition-colors mb-2.5">
                    {exam.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-5">
                    {exam.desc}
                  </p>

                  {/* Syllabus / Sub-exam tags */}
                  <div className="flex flex-wrap gap-1.5 mb-6">
                    {exam.tags.map((tag, tIdx) => (
                      <span
                        key={tIdx}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-lavender/70 text-deepPurple border border-brand-100"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Explore Action Button */}
                <button
                  onClick={() => navigate(`/exams/${exam.id}`)}
                  className="w-full mt-2 py-3 px-4 rounded-xl text-xs font-bold bg-[#FAF9FD] group-hover:bg-primaryPurple text-darkText group-hover:text-white border border-surface-border group-hover:border-transparent flex items-center justify-center gap-2 transition-all duration-200"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{t.exams.explore}</span>
                  <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
