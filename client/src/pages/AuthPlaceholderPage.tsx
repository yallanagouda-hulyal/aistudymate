import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sparkles, ArrowLeft, Mail, Lock, User, ArrowRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const AuthPlaceholderPage: React.FC = () => {
  const { language } = useLanguage();
  const location = useLocation();
  const isRegister = location.pathname.includes('register');

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-16 px-4 sm:px-6">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 sm:p-10 border border-surface-border shadow-soft-xl space-y-6">
        
        {/* Top Back to Home */}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primaryPurple transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === 'kn' ? 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Home'}</span>
        </Link>

        {/* Heading */}
        <div className="space-y-2">
          <div className="h-10 w-10 rounded-xl bg-lavender flex items-center justify-center text-primaryPurple mb-3">
            <Sparkles className="w-5 h-5" />
          </div>
          <h2 className="text-2xl font-black text-darkText tracking-tight">
            {isRegister
              ? language === 'kn' ? 'ಉಚಿತ ಖಾತೆ ರಚಿಸಿ' : 'Create Free Student Account'
              : language === 'kn' ? 'ವಿದ್ಯಾರ್ಥಿ ಲಾಗಿನ್' : 'Welcome Back, Student'}
          </h2>
          <p className="text-xs text-slate-500">
            {isRegister
              ? language === 'kn' ? 'ಉಚಿತ ಬೀಟಾ ಪ್ರವೇಶ ಪಡೆಯಿರಿ ಮತ್ತು ತಕ್ಷಣವೇ ಅಭ್ಯಾಸ ಆರಂಭಿಸಿ' : 'Get instant Free Beta access for SSC, Railway, and Police exams'
              : language === 'kn' ? 'ನಿಮ್ಮ ಖಾತೆಗೆ ಲಾಗಿನ್ ಆಗಿ ನಿಮ್ಮ ಅಧ್ಯಯನ ಮುಂದುವರಿಸಿ' : 'Sign in to access your saved quizzes, notes, and progress analytics'}
          </p>
        </div>

        {/* Form fields visual */}
        <div className="space-y-4 text-xs font-semibold text-slate-700">
          {isRegister && (
            <div>
              <label className="block mb-1.5 text-slate-700">
                {language === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು' : 'Full Name'}
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="e.g. Ramesh Patil"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border focus:border-primaryPurple focus:ring-1 focus:ring-primaryPurple outline-none"
                  readOnly
                  value=""
                />
                <User className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              </div>
            </div>
          )}

          <div>
            <label className="block mb-1.5 text-slate-700">
              {language === 'kn' ? 'ಇಮೇಲ್ ವಿಳಾಸ' : 'Email Address'}
            </label>
            <div className="relative">
              <input
                type="email"
                placeholder="student@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border focus:border-primaryPurple focus:ring-1 focus:ring-primaryPurple outline-none"
                readOnly
                value=""
              />
              <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block mb-1.5 text-slate-700">
              {language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್' : 'Password'}
            </label>
            <div className="relative">
              <input
                type="password"
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border focus:border-primaryPurple focus:ring-1 focus:ring-primaryPurple outline-none"
                readOnly
                value=""
              />
              <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            </div>
          </div>

          {/* Phase Notice */}
          <div className="p-3.5 rounded-xl bg-lavender border border-brand-200 text-deepPurple text-[11px] leading-relaxed">
            <span className="font-bold block mb-0.5">
              {language === 'kn' ? 'ಮುಂದಿನ ಹಂತ: ಹಂತ 3 (Phase 3)' : 'Ready for Phase 3 Authentication:'}
            </span>
            {language === 'kn'
              ? 'ಪೂರ್ಣ ಬ್ಯಾಕೆಂಡ್ HttpOnly ಕುಕೀ ಹಾಗೂ MongoDB ಪ್ರೊಫೈಲ್ ದೃಢೀಕರಣವನ್ನು ಹಂತ 3 ರಲ್ಲಿ ಸಂಪರ್ಕಿಸಲಾಗುವುದು.'
              : 'Secure backend HttpOnly cookie authentication & Mongo student profiles will be connected in Phase 3.'}
          </div>

          <button
            onClick={() => alert(isRegister ? 'Full authentication arrives in Phase 3! Explore the completed homepage and interactive demo.' : 'Student Login backend authentication arrives in Phase 3!')}
            className="w-full py-3.5 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft transition-all flex items-center justify-center gap-2"
          >
            <span>
              {isRegister
                ? language === 'kn' ? 'ಉಚಿತ ನೋಂದಣಿ ಮುಂದುವರಿಸಿ' : 'Complete Registration'
                : language === 'kn' ? 'ಲಾಗಿನ್ ಮಾಡಿ' : 'Sign In'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Switch Link */}
        <div className="pt-2 text-center text-xs text-slate-500">
          {isRegister ? (
            <p>
              {language === 'kn' ? 'ಈಗಾಗಲೇ ಖಾತೆ ಹೊಂದಿದ್ದೀರಾ?' : 'Already have an account?'}{' '}
              <Link to="/login" className="font-bold text-primaryPurple hover:underline">
                {language === 'kn' ? 'ಲಾಗಿನ್ ಮಾಡಿ' : 'Sign In'}
              </Link>
            </p>
          ) : (
            <p>
              {language === 'kn' ? 'ಹೊಸ ವಿದ್ಯಾರ್ಥಿಯೇ?' : "Don't have an account yet?"}{' '}
              <Link to="/register" className="font-bold text-primaryPurple hover:underline">
                {language === 'kn' ? 'ಉಚಿತವಾಗಿ ನೋಂದಾಯಿಸಿ' : 'Sign Up Free'}
              </Link>
            </p>
          )}
        </div>

      </div>
    </div>
  );
};
