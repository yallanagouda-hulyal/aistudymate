import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  ArrowRight,
  LogOut,
  LayoutGrid,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="smHeroBrandGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#5B21B6" />
        <stop offset="55%" stopColor="#6D28D9" />
        <stop offset="100%" stopColor="#7C3AED" />
      </linearGradient>
    </defs>
    <rect width="40" height="40" rx="11" fill="url(#smHeroBrandGrad)" />
    <path
      d="M10.5 13C10.5 12.1716 11.1716 11.5 12 11.5H18C19.1046 11.5 20 12.3954 20 13.5V28C20 27.1716 19.3284 26.5 18.5 26.5H12C11.1716 26.5 10.5 25.8284 10.5 25V13Z"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M29.5 13C29.5 12.1716 28.8284 11.5 28 11.5H22C20.8954 11.5 20 12.3954 20 13.5V28C20 27.1716 20.6716 26.5 21.5 26.5H28C28.8284 26.5 29.5 25.8284 29.5 25V13Z"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path d="M23.5 11.5V17.5L25.5 16.1L27.5 17.5V11.5" fill="#DDD6FE" />
  </svg>
);

const EXAM_MENU_ITEMS = [
  { label: 'SSC Exams', to: '/exams/ssc', sub: 'CGL, CHSL, MTS, CPO' },
  { label: 'Railway Exams', to: '/exams/railway', sub: 'RRB NTPC, Group D, ALP' },
  { label: 'Banking Exams', to: '/exams/more', sub: 'IBPS PO, Clerk, SBI' },
  { label: 'Defence Exams', to: '/exams/defence', sub: 'NDA, CDS, AFCAT' },
  { label: 'Police Examinations', to: '/exams/police', sub: 'PSI, Civil Constable' },
  { label: 'State Govt & Civil Services', to: '/exams/state-gov', sub: 'KPSC, UPSC, State PCS' },
];

export const Navbar: React.FC = () => {
  const { student, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [examsOpen, setExamsOpen] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const examsDropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setExamsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (examsDropdownRef.current && !examsDropdownRef.current.contains(e.target as Node)) {
        setExamsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExamsOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    setExamsOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_4px_20px_-6px_rgba(30,27,75,0.08)]'
          : 'bg-white/95 backdrop-blur-sm border-b border-slate-200/70'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[74px] sm:h-20">
          {/* Left: Logo + Brand + Tagline */}
          <div className="flex items-center">
            <Link
              to="/"
              className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded-xl pr-5 lg:border-r lg:border-slate-200/90"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <BrandMark className="w-10 h-10 shrink-0 shadow-soft-sm transition-transform duration-200 group-hover:scale-105" />
              <div className="flex flex-col">
                <span className="text-lg sm:text-[20px] font-extrabold tracking-tight text-[#13112B] leading-tight">
                  AI StudyMate
                </span>
                <span className="text-[11px] sm:text-xs font-medium text-slate-500 hidden sm:block">
                  Learn Smarter &middot; Practice Better
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop Navigation Links */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="px-3.5 py-2 rounded-lg text-[15px] font-semibold text-slate-700 hover:text-brand-700 hover:bg-brand-50/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              Features
            </button>

            {/* Exams Dropdown */}
            <div ref={examsDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setExamsOpen((prev) => !prev)}
                aria-expanded={examsOpen}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-[15px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                  examsOpen
                    ? 'text-brand-700 bg-brand-50'
                    : 'text-slate-700 hover:text-brand-700 hover:bg-brand-50/70'
                }`}
              >
                <span>Exams</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    examsOpen ? 'rotate-180 text-brand-700' : 'text-slate-500'
                  }`}
                />
              </button>

              {examsOpen && (
                <div
                  role="menu"
                  className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-soft-xl p-2 z-50"
                >
                  {EXAM_MENU_ITEMS.map((item) => (
                    <Link
                      key={item.label}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setExamsOpen(false)}
                      className="block px-3.5 py-2.5 rounded-xl hover:bg-brand-50/80 transition-colors group"
                    >
                      <span className="block text-sm font-bold text-slate-900 group-hover:text-brand-700">
                        {item.label}
                      </span>
                      <span className="block text-xs text-slate-500 mt-0.5">{item.sub}</span>
                    </Link>
                  ))}
                  <div className="mt-1 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => scrollToSection('exams')}
                      className="w-full text-left px-3.5 py-2 rounded-xl text-xs font-bold text-brand-700 hover:bg-brand-50 transition-colors"
                    >
                      Browse all exam categories &rarr;
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="px-3.5 py-2 rounded-lg text-[15px] font-semibold text-slate-700 hover:text-brand-700 hover:bg-brand-50/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              How It Works
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="px-3.5 py-2 rounded-lg text-[15px] font-semibold text-slate-700 hover:text-brand-700 hover:bg-brand-50/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              Pricing
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="px-3.5 py-2 rounded-lg text-[15px] font-semibold text-slate-700 hover:text-brand-700 hover:bg-brand-50/70 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              FAQ
            </button>
          </nav>

          {/* Right: Dashboard / Login / Logout Actions */}
          <div className="hidden lg:flex items-center gap-3">
            {student ? (
              <div className="flex items-center gap-2.5">
                <Link
                  to={student.onboardingCompleted ? '/dashboard' : '/onboarding'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-brand-700 to-brand-600 hover:from-brand-800 hover:to-brand-700 shadow-[0_6px_18px_-4px_rgba(109,40,217,0.45)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>Dashboard</span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-2.5 rounded-xl text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2.5 rounded-xl text-[15px] font-semibold text-slate-800 hover:text-brand-700 hover:bg-brand-50/60 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[15px] font-bold text-white bg-gradient-to-r from-brand-700 to-brand-600 hover:from-brand-800 hover:to-brand-700 shadow-[0_6px_18px_-4px_rgba(109,40,217,0.45)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex items-center lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="p-2.5 rounded-xl text-slate-800 hover:bg-brand-50 hover:text-brand-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 pt-3 pb-6 space-y-4 shadow-lg">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="text-left py-3 px-3 rounded-xl text-base font-semibold text-slate-800 hover:bg-brand-50 hover:text-brand-700 transition-colors"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('exams')}
              className="text-left py-3 px-3 rounded-xl text-base font-semibold text-slate-800 hover:bg-brand-50 hover:text-brand-700 transition-colors"
            >
              Exams
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="text-left py-3 px-3 rounded-xl text-base font-semibold text-slate-800 hover:bg-brand-50 hover:text-brand-700 transition-colors"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="text-left py-3 px-3 rounded-xl text-base font-semibold text-slate-800 hover:bg-brand-50 hover:text-brand-700 transition-colors"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="text-left py-3 px-3 rounded-xl text-base font-semibold text-slate-800 hover:bg-brand-50 hover:text-brand-700 transition-colors"
            >
              FAQ
            </button>
          </nav>

          <div className="pt-3 border-t border-slate-200 flex flex-col gap-3">
            {student ? (
              <>
                <Link
                  to={student.onboardingCompleted ? '/dashboard' : '/onboarding'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-3 px-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-brand-700 to-brand-600 flex items-center justify-center gap-2 shadow-soft"
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>Dashboard</span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await logout();
                    navigate('/');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors"
                >
                  Sign Out ({student.name.split(' ')[0]})
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-3 px-4 rounded-xl text-base font-semibold text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-center py-3 px-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-brand-700 to-brand-600 flex items-center justify-center gap-2 shadow-soft"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
