import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  Sparkles, 
  Menu, 
  X, 
  Languages, 
  ArrowRight,
  Check,
  LogOut,
  LayoutDashboard
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';

export const Navbar: React.FC = () => {
  const { t, language, setLanguage } = useLanguage();
  const { student, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState<boolean>(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (location.pathname !== '/') {
      navigate(`/#${sectionId}`);
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-300 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-md shadow-soft border-b border-surface-border'
          : 'bg-white/80 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link 
            to="/" 
            className="flex items-center space-x-3 group focus:outline-none"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-deepPurple via-primaryPurple to-brand-500 flex items-center justify-center text-white shadow-soft group-hover:scale-105 transition-transform duration-200">
              <Sparkles className="h-6 w-6 text-brand-200" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-xl sm:text-2xl font-black tracking-tight text-darkText">
                  AI StudyMate
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-lavender text-primaryPurple border border-brand-200/80">
                  {t.nav.betaTag}
                </span>
              </div>
              <span className="text-[10px] font-medium text-slate-500 -mt-0.5 tracking-wider hidden sm:block">
                Learn Smarter &bull; Practice Better
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-1 xl:space-x-2 text-sm font-semibold text-slate-600">
            <button
              onClick={() => scrollToSection('hero')}
              className="px-3 py-2 rounded-lg hover:text-primaryPurple hover:bg-lavender/60 transition-colors"
            >
              {t.nav.home}
            </button>
            <button
              onClick={() => scrollToSection('features')}
              className="px-3 py-2 rounded-lg hover:text-primaryPurple hover:bg-lavender/60 transition-colors"
            >
              {t.nav.features}
            </button>
            <button
              onClick={() => scrollToSection('exams')}
              className="px-3 py-2 rounded-lg hover:text-primaryPurple hover:bg-lavender/60 transition-colors"
            >
              {t.nav.exams}
            </button>
            <button
              onClick={() => scrollToSection('how-it-works')}
              className="px-3 py-2 rounded-lg hover:text-primaryPurple hover:bg-lavender/60 transition-colors"
            >
              {t.nav.howItWorks}
            </button>
            <button
              onClick={() => scrollToSection('pricing')}
              className="px-3 py-2 rounded-lg hover:text-primaryPurple hover:bg-lavender/60 transition-colors"
            >
              {t.nav.pricing}
            </button>
            <button
              onClick={() => scrollToSection('faq')}
              className="px-3 py-2 rounded-lg hover:text-primaryPurple hover:bg-lavender/60 transition-colors"
            >
              {t.nav.faq}
            </button>
          </nav>

          {/* Right Action Buttons */}
          <div className="hidden lg:flex items-center space-x-3">
            {/* Language Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-lavender hover:bg-brand-100 border border-brand-200 transition-colors"
                title="Switch Language / ಭಾಷೆ ಬದಲಾಯಿಸಿ"
              >
                <Languages className="w-4 h-4 text-primaryPurple" />
                <span>{language === 'en' ? 'English' : 'ಕನ್ನಡ'}</span>
              </button>

              {langDropdownOpen && (
                <div className="absolute right-0 mt-2 w-36 bg-white rounded-xl shadow-soft-lg border border-surface-border py-1.5 z-50">
                  <button
                    onClick={() => {
                      setLanguage('en');
                      setLangDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs font-semibold flex items-center justify-between hover:bg-lavender transition-colors ${
                      language === 'en' ? 'text-primaryPurple font-bold bg-lavender/40' : 'text-slate-700'
                    }`}
                  >
                    <span>English</span>
                    {language === 'en' && <Check className="w-3.5 h-3.5 text-primaryPurple" />}
                  </button>
                  <button
                    onClick={() => {
                      setLanguage('kn');
                      setLangDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs font-semibold flex items-center justify-between hover:bg-lavender transition-colors ${
                      language === 'kn' ? 'text-primaryPurple font-bold bg-lavender/40' : 'text-slate-700'
                    }`}
                  >
                    <span>ಕನ್ನಡ (Kannada)</span>
                    {language === 'kn' && <Check className="w-3.5 h-3.5 text-primaryPurple" />}
                  </button>
                </div>
              )}
            </div>

            {/* Login / Dashboard Buttons */}
            {student ? (
              <div className="flex items-center space-x-2">
                <Link
                  to={student.onboardingCompleted ? '/app/dashboard' : '/onboarding'}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-darkText bg-lavender/70 hover:bg-lavender border border-brand-200 transition-colors"
                >
                  <div className="w-5 h-5 rounded-full bg-primaryPurple text-white flex items-center justify-center text-[10px]">
                    {student.name.charAt(0).toUpperCase()}
                  </div>
                  <span>{student.name.split(' ')[0]}</span>
                </Link>

                <Link
                  to={student.onboardingCompleted ? '/app/dashboard' : '/onboarding'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft transition-all"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>Dashboard</span>
                </Link>

                <button
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  title="Logout"
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                {/* Login Button */}
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-xs font-bold text-darkText hover:text-primaryPurple transition-colors"
                >
                  {t.nav.login}
                </Link>

                {/* Sign Up Free CTA */}
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft hover:shadow-soft-lg transition-all duration-200 transform hover:-translate-y-0.5"
                >
                  <span>{t.nav.signUpFree}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu & Language Toggle Button */}
          <div className="flex items-center space-x-2 lg:hidden">
            <button
              onClick={() => setLanguage(language === 'en' ? 'kn' : 'en')}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-lavender text-primaryPurple border border-brand-200 flex items-center gap-1"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'ಕನ್ನಡ' : 'EN'}</span>
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-slate-700 hover:text-primaryPurple hover:bg-lavender transition-colors focus:outline-none"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-surface-border px-4 pt-3 pb-6 space-y-3 shadow-soft-lg animate-in slide-in-from-top-2 duration-200">
          <div className="flex flex-col space-y-1 text-sm font-semibold text-slate-700">
            <button
              onClick={() => scrollToSection('hero')}
              className="text-left py-2.5 px-3 rounded-lg hover:bg-lavender hover:text-primaryPurple"
            >
              {t.nav.home}
            </button>
            <button
              onClick={() => scrollToSection('features')}
              className="text-left py-2.5 px-3 rounded-lg hover:bg-lavender hover:text-primaryPurple"
            >
              {t.nav.features}
            </button>
            <button
              onClick={() => scrollToSection('exams')}
              className="text-left py-2.5 px-3 rounded-lg hover:bg-lavender hover:text-primaryPurple"
            >
              {t.nav.exams}
            </button>
            <button
              onClick={() => scrollToSection('how-it-works')}
              className="text-left py-2.5 px-3 rounded-lg hover:bg-lavender hover:text-primaryPurple"
            >
              {t.nav.howItWorks}
            </button>
            <button
              onClick={() => scrollToSection('pricing')}
              className="text-left py-2.5 px-3 rounded-lg hover:bg-lavender hover:text-primaryPurple"
            >
              {t.nav.pricing}
            </button>
            <button
              onClick={() => scrollToSection('faq')}
              className="text-left py-2.5 px-3 rounded-lg hover:bg-lavender hover:text-primaryPurple"
            >
              {t.nav.faq}
            </button>
          </div>

          <div className="pt-3 border-t border-surface-border flex flex-col gap-2.5">
            {student ? (
              <>
                <Link
                  to={student.onboardingCompleted ? '/app/dashboard' : '/onboarding'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>Go to Dashboard</span>
                </Link>
                <button
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await logout();
                    navigate('/');
                  }}
                  className="w-full text-center py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50"
                >
                  Log Out ({student.name.split(' ')[0]})
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl text-xs font-bold text-darkText bg-surface-subtle border border-surface-border"
                >
                  {t.nav.login}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft flex items-center justify-center gap-1.5"
                >
                  <span>{t.nav.signUpFree}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
