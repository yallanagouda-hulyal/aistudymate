import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandMark } from './Navbar';

export const Footer: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const scrollTo = (id: string) => {
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="bg-white border-t border-slate-200 text-slate-600">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-slate-200">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <Link
              to="/"
              className="inline-flex items-center gap-3 focus:outline-none"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              <BrandMark className="w-9 h-9" />
              <span className="text-xl font-extrabold tracking-tight text-slate-900">
                AI StudyMate
              </span>
            </Link>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
              Learn Smarter. Practice Better. Achieve More. An AI-powered study companion built for
              Indian competitive examination aspirants.
            </p>
            <p className="text-sm font-medium text-slate-500">
              Support: contact@aistudymate.internal
            </p>
          </div>

          {/* Product Links */}
          <div className="lg:col-span-2 space-y-3.5">
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Product
            </h4>
            <ul className="space-y-2.5 text-sm font-medium">
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('features')}
                  className="hover:text-brand-700 transition-colors"
                >
                  Features
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('how-it-works')}
                  className="hover:text-brand-700 transition-colors"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('pricing')}
                  className="hover:text-brand-700 transition-colors"
                >
                  Beta Pricing
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('faq')}
                  className="hover:text-brand-700 transition-colors"
                >
                  FAQ
                </button>
              </li>
            </ul>
          </div>

          {/* Exam Categories */}
          <div className="lg:col-span-3 space-y-3.5">
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Exam Categories
            </h4>
            <ul className="space-y-2.5 text-sm font-medium">
              <li>
                <Link to="/exams/ssc" className="hover:text-brand-700 transition-colors">
                  SSC Exams
                </Link>
              </li>
              <li>
                <Link to="/exams/railway" className="hover:text-brand-700 transition-colors">
                  Railway Exams
                </Link>
              </li>
              <li>
                <Link to="/exams/more" className="hover:text-brand-700 transition-colors">
                  Banking Exams
                </Link>
              </li>
              <li>
                <Link to="/exams/defence" className="hover:text-brand-700 transition-colors">
                  Defence Exams
                </Link>
              </li>
              <li>
                <Link to="/exams/police" className="hover:text-brand-700 transition-colors">
                  Police Examinations
                </Link>
              </li>
              <li>
                <Link to="/exams/state-gov" className="hover:text-brand-700 transition-colors">
                  State Government &amp; Civil Services
                </Link>
              </li>
            </ul>
          </div>

          {/* Account & Legal */}
          <div className="lg:col-span-3 space-y-3.5">
            <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Account &amp; Legal
            </h4>
            <ul className="space-y-2.5 text-sm font-medium">
              <li>
                <Link to="/register" className="hover:text-brand-700 transition-colors">
                  Create Free Account
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-brand-700 transition-colors">
                  Student Login
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('faq')}
                  className="hover:text-brand-700 transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollTo('pricing')}
                  className="hover:text-brand-700 transition-colors"
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <p>&copy; {new Date().getFullYear()} AI StudyMate. All rights reserved.</p>
          <p className="font-semibold text-slate-700">
            Learn Smarter. Practice Better. Achieve More.
          </p>
        </div>
      </div>
    </footer>
  );
};
