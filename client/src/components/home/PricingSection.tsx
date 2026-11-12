import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Sparkles, ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const PricingSection: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <section id="pricing" className="py-20 sm:py-24 bg-white border-y border-surface-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <span className="px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-lavender text-primaryPurple border border-brand-200">
            {t.pricing.badge}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-darkText tracking-tight">
            {t.pricing.title}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 font-normal">
            {t.pricing.subtitle}
          </p>
        </div>

        {/* Pricing Card Showcase */}
        <div className="max-w-2xl mx-auto">
          <div className="relative rounded-3xl bg-[#FAFAFE] border-2 border-primaryPurple p-8 sm:p-10 shadow-soft-xl overflow-hidden">
            
            {/* Top Ribbon */}
            <div className="absolute top-0 right-0 bg-primaryPurple text-white px-5 py-1.5 rounded-bl-2xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-soft-sm">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.pricing.currentPlan}</span>
            </div>

            {/* Plan Header */}
            <div className="space-y-3 pb-6 border-b border-slate-200">
              <span className="text-xs font-bold text-primaryPurple uppercase tracking-wider">
                Full Student Access
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black text-darkText tracking-tight">
                  {t.pricing.freePrice}
                </span>
                <span className="text-sm font-semibold text-slate-500">
                  / {t.pricing.freeSub}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 font-normal">
                {t.pricing.freeDesc}
              </p>
            </div>

            {/* Included features list */}
            <div className="py-6 space-y-3.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {t.pricing.featuresIncluded}
              </h4>
              <ul className="space-y-3 text-xs sm:text-sm text-slate-700 font-medium">
                {t.pricing.featureList.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5" />
                    </div>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Primary CTA */}
            <div className="pt-4 border-t border-slate-200 space-y-3 text-center">
              <button
                onClick={() => navigate('/register')}
                className="w-full py-4 px-6 rounded-2xl text-sm font-black bg-primaryPurple text-white hover:bg-deepPurple shadow-soft hover:shadow-soft-lg transition-all duration-200 flex items-center justify-center gap-2 transform hover:-translate-y-0.5"
              >
                <span>{t.pricing.freeBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-slate-500">
                {t.pricing.note}
              </p>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
};
