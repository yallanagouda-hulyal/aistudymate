import React from 'react';
import { 
  BrainCircuit, 
  BookOpenCheck, 
  LineChart, 
  Languages, 
  ArrowUpRight 
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const FeatureHighlights: React.FC = () => {
  const { t } = useLanguage();

  const features = [
    {
      icon: BrainCircuit,
      title: t.features.card1Title,
      desc: t.features.card1Desc,
      tag: 'Smart AI',
      color: 'from-purple-500 to-primaryPurple',
      bgLight: 'bg-lavender',
      iconColor: 'text-primaryPurple',
    },
    {
      icon: BookOpenCheck,
      title: t.features.card2Title,
      desc: t.features.card2Desc,
      tag: 'Curated Notes',
      color: 'from-brand-600 to-deepPurple',
      bgLight: 'bg-purple-50',
      iconColor: 'text-brand-700',
    },
    {
      icon: LineChart,
      title: t.features.card3Title,
      desc: t.features.card3Desc,
      tag: 'Deep Analytics',
      color: 'from-indigo-500 to-primaryPurple',
      bgLight: 'bg-indigo-50',
      iconColor: 'text-indigo-600',
    },
    {
      icon: Languages,
      title: t.features.card4Title,
      desc: t.features.card4Desc,
      tag: 'English & ಕನ್ನಡ',
      color: 'from-violet-500 to-brand-800',
      bgLight: 'bg-violet-50',
      iconColor: 'text-violet-700',
    },
  ];

  return (
    <section id="features" className="py-20 sm:py-24 bg-white border-y border-surface-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <span className="px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-lavender text-primaryPurple border border-brand-200">
            {t.features.badge}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-darkText tracking-tight">
            {t.features.title}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 font-normal">
            {t.features.subtitle}
          </p>
        </div>

        {/* 4 Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, idx) => {
            const IconComponent = feature.icon;
            return (
              <div
                key={idx}
                className="group relative bg-[#FAFAFE] rounded-3xl p-7 border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft-xl transition-all duration-300 flex flex-col justify-between hover:-translate-y-1.5"
              >
                <div>
                  {/* Top Icon and Tag */}
                  <div className="flex items-center justify-between mb-6">
                    <div className={`w-14 h-14 rounded-2xl ${feature.bgLight} flex items-center justify-center ${feature.iconColor} shadow-soft-sm group-hover:scale-110 transition-transform duration-300`}>
                      <IconComponent className="w-7 h-7" />
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600">
                      {feature.tag}
                    </span>
                  </div>

                  {/* Card Title & Description */}
                  <h3 className="text-lg font-bold text-darkText group-hover:text-primaryPurple transition-colors mb-2.5">
                    {feature.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {feature.desc}
                  </p>
                </div>

                {/* Bottom link indication */}
                <div className="pt-6 mt-6 border-t border-slate-200/60 flex items-center justify-between text-xs font-bold text-primaryPurple">
                  <span>{t.features.learnMore}</span>
                  <ArrowUpRight className="w-4 h-4 transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
