import React from 'react';
import { 
  FileUp, 
  Sliders, 
  PlayCircle, 
  Award, 
  ChevronRight 
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const HowItWorks: React.FC = () => {
  const { t } = useLanguage();

  const steps = [
    {
      num: '01',
      icon: FileUp,
      title: t.howItWorks.step1Title,
      desc: t.howItWorks.step1Desc,
      tag: 'Step 1: Input',
    },
    {
      num: '02',
      icon: Sliders,
      title: t.howItWorks.step2Title,
      desc: t.howItWorks.step2Desc,
      tag: 'Step 2: Customize',
    },
    {
      num: '03',
      icon: PlayCircle,
      title: t.howItWorks.step3Title,
      desc: t.howItWorks.step3Desc,
      tag: 'Step 3: Test',
    },
    {
      num: '04',
      icon: Award,
      title: t.howItWorks.step4Title,
      desc: t.howItWorks.step4Desc,
      tag: 'Step 4: Master',
    },
  ];

  return (
    <section id="how-it-works" className="py-20 sm:py-24 bg-white border-y border-surface-border relative overflow-hidden">
      
      {/* Decorative background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-lavender/50 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <span className="px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-lavender text-primaryPurple border border-brand-200">
            {t.howItWorks.badge}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-darkText tracking-tight">
            {t.howItWorks.title}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 font-normal">
            {t.howItWorks.subtitle}
          </p>
        </div>

        {/* 4 Steps Grid with connecting elements */}
        <div className="relative">
          
          {/* Connecting line on desktop */}
          <div className="hidden lg:block absolute top-1/2 left-8 right-8 h-0.5 bg-gradient-to-r from-brand-200 via-primaryPurple to-brand-200 -translate-y-12 -z-0 opacity-40" />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 relative z-10">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <div
                  key={idx}
                  className="bg-[#FAFAFE] rounded-3xl p-7 border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft-lg transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1"
                >
                  <div>
                    {/* Top Row: Step Number & Icon */}
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-13 h-13 p-3.5 rounded-2xl bg-white text-primaryPurple border border-brand-200 shadow-soft-sm group-hover:bg-primaryPurple group-hover:text-white transition-colors duration-200">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-2xl font-black tracking-tight text-brand-300 group-hover:text-primaryPurple transition-colors">
                        {step.num}
                      </span>
                    </div>

                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                      {step.tag}
                    </span>

                    {/* Step Title & Description */}
                    <h3 className="text-base sm:text-lg font-bold text-darkText mb-2.5">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>

                  {/* Indicator arrow */}
                  <div className="pt-4 mt-6 border-t border-slate-200/60 flex items-center gap-1.5 text-xs font-semibold text-primaryPurple">
                    <span>{idx === 3 ? 'Completed' : 'Proceed'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              );
            })}
          </div>

        </div>

      </div>
    </section>
  );
};
