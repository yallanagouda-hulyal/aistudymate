import React from 'react';
import { 
  Languages, 
  Zap, 
  BrainCircuit,
  GraduationCap
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const WhyChooseSection: React.FC = () => {
  const { t } = useLanguage();

  const points = [
    {
      icon: Languages,
      title: t.whyChoose.point1Title,
      desc: t.whyChoose.point1Desc,
    },
    {
      icon: GraduationCap,
      title: t.whyChoose.point2Title,
      desc: t.whyChoose.point2Desc,
    },
    {
      icon: Zap,
      title: t.whyChoose.point3Title,
      desc: t.whyChoose.point3Desc,
    },
    {
      icon: BrainCircuit,
      title: t.whyChoose.point4Title,
      desc: t.whyChoose.point4Desc,
    },
  ];

  return (
    <section className="py-20 sm:py-24 bg-[#F8F7FC] border-y border-surface-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <span className="px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-lavender text-primaryPurple border border-brand-200">
            {t.whyChoose.badge}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-darkText tracking-tight">
            {t.whyChoose.title}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 font-normal">
            {t.whyChoose.subtitle}
          </p>
        </div>

        {/* 4 Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {points.map((point, idx) => {
            const Icon = point.icon;
            return (
              <div
                key={idx}
                className="bg-white rounded-3xl p-7 sm:p-8 border border-surface-border shadow-soft-sm hover:shadow-soft-lg hover:border-brand-200 transition-all duration-300 flex items-start gap-5"
              >
                <div className="w-12 h-12 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center shrink-0 shadow-soft-sm mt-1">
                  <Icon className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-darkText">
                    {point.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                    {point.desc}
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
