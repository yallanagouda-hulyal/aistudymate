import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Gift } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const FreeBetaBanner: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="relative rounded-3xl bg-gradient-to-r from-deepPurple via-primaryPurple to-brand-800 p-8 sm:p-10 text-white shadow-soft-xl overflow-hidden">
        
        {/* Background glow effects */}
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute left-1/3 -top-12 w-48 h-48 bg-brand-400/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6 text-center lg:text-left">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 text-white text-xs font-bold backdrop-blur-md border border-white/20">
              <Gift className="w-3.5 h-3.5 text-brand-200" />
              <span>{t.betaBanner.badge}</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {t.betaBanner.title}
            </h3>
            <p className="text-xs sm:text-sm text-brand-100 leading-relaxed font-normal">
              {t.betaBanner.desc}
            </p>
          </div>

          <div className="shrink-0 w-full sm:w-auto">
            <button
              onClick={() => navigate('/register')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl text-xs sm:text-sm font-black bg-white text-deepPurple hover:bg-lavender shadow-soft hover:shadow-soft-lg transition-all duration-200 transform hover:-translate-y-0.5"
            >
              <span>{t.betaBanner.cta}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
