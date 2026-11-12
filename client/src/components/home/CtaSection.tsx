import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const CtaSection: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const scrollToExams = () => {
    const el = document.getElementById('exams');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="py-20 sm:py-24 bg-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-gradient-to-tr from-deepPurple via-primaryPurple to-brand-700 p-8 sm:p-14 text-white shadow-soft-xl text-center overflow-hidden">
          
          {/* Background decorative circles */}
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 bg-brand-400/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 max-w-3xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 text-white text-xs font-bold backdrop-blur-md border border-white/20">
              <Sparkles className="w-3.5 h-3.5 text-brand-200" />
              <span>Free Beta Access Open</span>
            </div>

            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white leading-tight">
              {t.cta.title}
            </h2>

            <p className="text-sm sm:text-base text-brand-100 max-w-2xl mx-auto leading-relaxed font-normal">
              {t.cta.subtitle}
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
              <button
                onClick={() => navigate('/register')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl text-xs sm:text-sm font-black bg-white text-deepPurple hover:bg-lavender shadow-soft hover:shadow-soft-lg transition-all duration-200 transform hover:-translate-y-0.5"
              >
                <span>{t.cta.primaryBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={scrollToExams}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl text-xs sm:text-sm font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm transition-all duration-200"
              >
                <BookOpen className="w-4 h-4" />
                <span>{t.cta.secondaryBtn}</span>
              </button>
            </div>

            <p className="pt-2 text-[11px] sm:text-xs text-brand-200 font-medium">
              {t.cta.note}
            </p>
          </div>

        </div>
      </div>
    </section>
  );
};
