import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Sparkles, 
  ArrowRight, 
  Play, 
  CheckCircle2, 
  FileUp, 
  BrainCircuit, 
  TrendingUp, 
  GraduationCap,
  ShieldCheck,
  Languages,
  BookMarked
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface HeroSectionProps {
  onOpenDemo: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenDemo }) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  return (
    <section id="hero" className="relative pt-6 pb-20 sm:pt-10 sm:pb-28 overflow-hidden">
      {/* Background radial gradient highlights */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[450px] bg-gradient-to-tr from-brand-200/40 via-lavender to-transparent rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Column: Hero Content */}
          <div className="lg:col-span-7 text-center lg:text-left space-y-6">
            
            {/* Top Pill Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-lavender border border-brand-200/80 shadow-soft-sm">
              <span className="flex h-2 w-2 rounded-full bg-primaryPurple animate-ping" />
              <Sparkles className="w-4 h-4 text-primaryPurple" />
              <span className="text-xs sm:text-sm font-bold text-deepPurple">
                {t.hero.badge}
              </span>
            </div>

            {/* Main Heading */}
            <h1 className="text-4xl sm:text-5xl xl:text-6xl font-black text-darkText tracking-tight leading-[1.12]">
              {t.hero.heading}{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primaryPurple via-brand-600 to-deepPurple block sm:inline">
                {t.hero.headingHighlight}
              </span>
            </h1>

            {/* Subtitle / Description */}
            <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-normal">
              {t.hero.description}
            </p>

            {/* CTA Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4">
              <button
                onClick={() => navigate('/register')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl text-sm font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft hover:shadow-soft-lg transform hover:-translate-y-0.5 transition-all duration-200"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onOpenDemo}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold bg-white text-darkText hover:text-primaryPurple border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft transition-all duration-200"
              >
                <div className="w-6 h-6 rounded-full bg-lavender flex items-center justify-center text-primaryPurple">
                  <Play className="w-3 h-3 fill-current ml-0.5" />
                </div>
                <span>{t.hero.secondaryCta}</span>
              </button>
            </div>

            {/* Trust Indicators */}
            <div className="pt-4 border-t border-surface-border/70 flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-6 text-xs font-semibold text-slate-600">
              <div className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{t.hero.trust1}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-primaryPurple" />
                <span>{t.hero.trust2}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <Languages className="w-4 h-4 text-brand-600" />
                <span>{t.hero.trust3}</span>
              </div>
            </div>

          </div>

          {/* Right Column: Hero Visual & Floating Interactive UI Cards */}
          <div className="lg:col-span-5 relative">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              
              {/* Central Study Workspace Mockup Card */}
              <div className="relative rounded-3xl bg-white border border-brand-200/90 shadow-soft-xl p-6 sm:p-7 z-10 overflow-hidden">
                
                {/* Header of mockup */}
                <div className="flex items-center justify-between pb-4 border-b border-surface-border">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-3 h-3 rounded-full bg-rose-400" />
                    <div className="w-3 h-3 rounded-full bg-amber-400" />
                    <div className="w-3 h-3 rounded-full bg-emerald-400" />
                    <span className="ml-2 text-xs font-bold text-slate-400">AI StudyMate Workspace</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-lavender text-primaryPurple">
                    SSC CGL 2026
                  </span>
                </div>

                {/* Visual Workspace Content: Student & Quiz Card */}
                <div className="mt-5 space-y-4">
                  {/* Active Question Preview */}
                  <div className="p-4 rounded-2xl bg-lavender/60 border border-brand-200">
                    <div className="flex items-center justify-between text-xs font-bold text-primaryPurple mb-2">
                      <span className="flex items-center gap-1.5">
                        <BrainCircuit className="w-4 h-4" />
                        <span>AI Generated Question #4</span>
                      </span>
                      <span className="text-slate-500 font-normal">Quantitative Aptitude</span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-darkText mb-3">
                      {language === 'kn'
                        ? 'ಒಬ್ಬ ವ್ಯಕ್ತಿಯು ಒಂದು ವಸ್ತುವನ್ನು 20% ಲಾಭಕ್ಕೆ ಮಾರಾಟ ಮಾಡಿದರೆ, ಆ ವಸ್ತುವಿನ ಕೊಂಡ ಬೆಲೆಯ ಶೇಕಡಾವಾರು ಅನುಪಾತ ಎಷ್ಟು?'
                        : 'If an article is sold at 20% profit, what is the ratio of cost price to selling price?'}
                    </p>

                    {/* Options list */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-700">
                        A. 4 : 5
                      </div>
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-400 text-emerald-900 font-bold flex items-center justify-between">
                        <span>B. 5 : 6</span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      </div>
                      <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-700">
                        C. 6 : 7
                      </div>
                      <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-700">
                        D. 5 : 4
                      </div>
                    </div>
                  </div>

                  {/* Explanatory Note bar */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-[11px] text-slate-600">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>
                      {language === 'kn'
                        ? 'ಸ್ಪಷ್ಟ ವಿವರಣೆ: ಕೊಂಡ ಬೆಲೆ ₹100, ಮಾರಿದ ಬೆಲೆ ₹120. ಅನುಪಾತ 100/120 = 5:6.'
                        : 'Explanation: CP = ₹100, SP = ₹120. Ratio = 100:120 = 5:6.'}
                    </span>
                  </div>
                </div>

                {/* Mockup footer */}
                <div className="mt-4 pt-4 border-t border-surface-border flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1.5 font-medium">
                    <GraduationCap className="w-4 h-4 text-primaryPurple" />
                    <span>Indian Exams Pattern Verified</span>
                  </span>
                  <span className="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                    Score: 9/10
                  </span>
                </div>
              </div>

              {/* Floating Card 1: Upload PDF (Top Left) */}
              <div className="hidden sm:flex absolute -top-6 -left-6 z-20 p-3.5 rounded-2xl bg-white border border-brand-200 shadow-soft-lg items-center gap-3 animate-float-slow">
                <div className="p-2.5 bg-lavender rounded-xl text-primaryPurple">
                  <FileUp className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-darkText">{t.hero.floatingUpload}</h4>
                  <p className="text-[10px] text-slate-500">{t.hero.floatingUploadSub}</p>
                </div>
              </div>

              {/* Floating Card 2: AI Quiz Generation (Bottom Right) */}
              <div className="hidden sm:flex absolute -bottom-6 -right-6 z-20 p-3.5 rounded-2xl bg-white border border-brand-200 shadow-soft-lg items-center gap-3 animate-float-medium">
                <div className="p-2.5 bg-emerald-100 rounded-xl text-emerald-700">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-darkText">{t.hero.floatingProgress}</h4>
                  <p className="text-[10px] text-slate-500">{t.hero.floatingProgressSub}</p>
                </div>
              </div>

              {/* Floating Badge (Bottom Center for mobile/tablet) */}
              <div className="mt-4 sm:hidden flex justify-center">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-brand-200 shadow-soft text-xs font-semibold text-primaryPurple">
                  <TrendingUp className="w-4 h-4" />
                  <span>92% Accuracy in Exam Practice</span>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
