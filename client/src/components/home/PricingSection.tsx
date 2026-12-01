import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Sparkles, ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const PricingSection: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <section id="pricing" className="py-20 sm:py-24 bg-[#F5F3FF] border-b border-brand-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-14">
          <span className="inline-block px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-wider bg-white text-brand-800 border border-brand-200 shadow-2xs">
            {t.pricing.badge}
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-tight">
            {t.pricing.title}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            {t.pricing.subtitle}
          </p>
        </div>

        {/* High-Contrast Split Pricing Card */}
        <div className="max-w-4xl mx-auto rounded-2xl bg-white border-2 border-brand-600 shadow-soft-xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Price Column */}
            <div className="lg:col-span-5 p-8 sm:p-10 bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#5B21B6] text-white flex flex-col justify-between space-y-8">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-bold uppercase tracking-wider text-brand-100">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t.pricing.currentPlan}
                </span>

                <div className="flex items-baseline gap-2.5 pt-2">
                  <span className="text-5xl sm:text-6xl font-extrabold text-white tracking-tight">
                    {t.pricing.freePrice}
                  </span>
                  <span className="text-base font-semibold text-indigo-200">
                    / {t.pricing.freeSub}
                  </span>
                </div>

                <p className="text-sm sm:text-base text-indigo-100 leading-relaxed">
                  {t.pricing.freeDesc}
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="w-full py-4 px-6 rounded-xl text-base font-extrabold bg-white text-indigo-950 hover:bg-brand-50 shadow-soft-lg transition-all duration-200 hover:-translate-y-0.5 flex items-center justify-center gap-2"
                >
                  <span>{t.pricing.freeBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-xs text-indigo-200 text-center">
                  No credit card required. {t.pricing.note}
                </p>
              </div>
            </div>

            {/* Right Included Features Column */}
            <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center space-y-5 bg-white">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                {t.pricing.featuresIncluded}
              </h3>

              <ul className="space-y-3.5 text-sm sm:text-base text-slate-700 font-medium">
                {t.pricing.featureList.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
