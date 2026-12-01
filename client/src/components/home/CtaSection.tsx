import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const CtaSection: React.FC = () => {
  const navigate = useNavigate();
  const { student } = useAuth();

  const handleGetStarted = () => {
    if (student) {
      navigate(student.onboardingCompleted ? '/dashboard' : '/onboarding');
    } else {
      navigate('/register');
    }
  };

  const scrollToExams = () => {
    const el = document.getElementById('exams');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="py-16 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-gradient-to-r from-[#2E1065] via-[#5B21B6] to-[#312E81] px-6 py-14 sm:px-14 sm:py-16 text-center text-white shadow-soft-xl overflow-hidden">
          <div className="relative z-10 max-w-3xl mx-auto space-y-6">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Make Every Study Session Count.
            </h2>

            <p className="text-base sm:text-xl text-indigo-100 max-w-2xl mx-auto leading-relaxed">
              Build a consistent study routine and move closer to your exam goals with AI StudyMate.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={handleGetStarted}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl text-base font-extrabold bg-white text-indigo-950 hover:bg-brand-50 shadow-soft-lg transition-all duration-200 hover:-translate-y-0.5"
              >
                <span>Get Started</span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={scrollToExams}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl text-base font-bold bg-white/15 hover:bg-white/25 text-white border border-white/25 transition-all duration-200"
              >
                <BookOpen className="w-4 h-4" />
                <span>Explore Exams</span>
              </button>
            </div>

            <p className="text-sm text-indigo-200 font-medium">
              Free Beta Access &middot; No Credit Card Required
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
