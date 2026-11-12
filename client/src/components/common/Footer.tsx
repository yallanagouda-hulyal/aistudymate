import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Heart, Languages } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const Footer: React.FC = () => {
  const { t } = useLanguage();

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="bg-white border-t border-surface-border pt-16 pb-12 text-slate-600">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-surface-border">
          
          {/* Brand Info (Col 1-2) */}
          <div className="lg:col-span-2 space-y-4">
            <Link 
              to="/" 
              className="flex items-center space-x-3 group"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-deepPurple via-primaryPurple to-brand-500 flex items-center justify-center text-white shadow-soft">
                <Sparkles className="h-5 w-5 text-brand-200" />
              </div>
              <span className="text-xl font-black text-darkText tracking-tight">
                AI StudyMate
              </span>
            </Link>

            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-sm">
              {t.footer.aboutText}
            </p>

            <div className="pt-1 flex items-center gap-2 text-xs font-semibold text-primaryPurple">
              <Languages className="w-4 h-4" />
              <span>{t.footer.kannadaTag}</span>
            </div>

            <div className="pt-2 text-xs text-slate-400">
              <p>{t.footer.contact}</p>
            </div>
          </div>

          {/* Target Exams (Col 3) */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-darkText">
              {t.footer.examsHeader}
            </h4>
            <ul className="space-y-2 text-xs font-medium">
              <li>
                <Link to="/exams/ssc" className="hover:text-primaryPurple transition-colors">
                  SSC CGL, CHSL, MTS
                </Link>
              </li>
              <li>
                <Link to="/exams/railway" className="hover:text-primaryPurple transition-colors">
                  Railway RRB NTPC & Group D
                </Link>
              </li>
              <li>
                <Link to="/exams/police" className="hover:text-primaryPurple transition-colors">
                  Police PSI & Constable
                </Link>
              </li>
              <li>
                <Link to="/exams/state-gov" className="hover:text-primaryPurple transition-colors">
                  KPSC KAS, FDA, SDA
                </Link>
              </li>
              <li>
                <Link to="/exams/defence" className="hover:text-primaryPurple transition-colors">
                  Defence NDA & CDS
                </Link>
              </li>
            </ul>
          </div>

          {/* Platform Features (Col 4) */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-darkText">
              {t.footer.featuresHeader}
            </h4>
            <ul className="space-y-2 text-xs font-medium">
              <li>
                <button onClick={() => scrollTo('features')} className="hover:text-primaryPurple transition-colors text-left">
                  AI Quiz Generation
                </button>
              </li>
              <li>
                <button onClick={() => scrollTo('features')} className="hover:text-primaryPurple transition-colors text-left">
                  PDF Text Extraction
                </button>
              </li>
              <li>
                <button onClick={() => scrollTo('how-it-works')} className="hover:text-primaryPurple transition-colors text-left">
                  Timed Quiz Player
                </button>
              </li>
              <li>
                <button onClick={() => scrollTo('features')} className="hover:text-primaryPurple transition-colors text-left">
                  Weak Area Analytics
                </button>
              </li>
              <li>
                <button onClick={() => scrollTo('features')} className="hover:text-primaryPurple transition-colors text-left">
                  Bilingual Support (ಕನ್ನಡ)
                </button>
              </li>
            </ul>
          </div>

          {/* Quick Links & Legal (Col 5) */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-darkText">
              {t.footer.resourcesHeader}
            </h4>
            <ul className="space-y-2 text-xs font-medium">
              <li>
                <button onClick={() => scrollTo('pricing')} className="hover:text-primaryPurple transition-colors text-left">
                  Free Beta Plan
                </button>
              </li>
              <li>
                <button onClick={() => scrollTo('faq')} className="hover:text-primaryPurple transition-colors text-left">
                  FAQ & Guide
                </button>
              </li>
              <li>
                <Link to="/login" className="hover:text-primaryPurple transition-colors">
                  Student Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-primaryPurple transition-colors">
                  Create Free Account
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            &copy; {new Date().getFullYear()} AI StudyMate. {t.footer.rights}
          </p>
          <div className="flex items-center space-x-6">
            <span className="hover:text-primaryPurple cursor-pointer">{t.footer.privacy}</span>
            <span className="hover:text-primaryPurple cursor-pointer">{t.footer.terms}</span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              Made with <Heart className="w-3 h-3 text-rose-500 fill-current inline" /> for Indian Aspirants
            </span>
          </div>
        </div>

      </div>
    </footer>
  );
};
