import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  X, 
  FileText, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  BrainCircuit, 
  Clock, 
  Award,
  ChevronRight,
  Languages
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface DemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DemoModal: React.FC<DemoModalProps> = ({ isOpen, onClose }) => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<number>(1);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showAnswer, setShowAnswer] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleStartNow = () => {
    onClose();
    navigate('/register');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-darkText/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-surface-border overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-deepPurple via-primaryPurple to-brand-700 p-6 text-white flex items-center justify-between relative">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
              <Sparkles className="h-5 w-5 text-brand-200" />
            </div>
            <div>
              <h3 className="text-xl font-bold">{t.demoModal.title}</h3>
              <p className="text-xs text-brand-100">{t.demoModal.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab navigation */}
        <div className="flex border-b border-surface-border bg-lavender/50 px-6 pt-3 gap-2 sm:gap-4 overflow-x-auto text-xs font-semibold">
          <button
            onClick={() => setActiveTab(1)}
            className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 1
                ? 'border-primaryPurple text-primaryPurple font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-brand-100 text-primaryPurple flex items-center justify-center text-[11px]">1</span>
            <span>{language === 'kn' ? 'PDF ಅಪ್‌ಲೋಡ್' : 'PDF Extraction'}</span>
          </button>
          <button
            onClick={() => setActiveTab(2)}
            className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 2
                ? 'border-primaryPurple text-primaryPurple font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-brand-100 text-primaryPurple flex items-center justify-center text-[11px]">2</span>
            <span>{language === 'kn' ? 'ಎಐ ಪ್ರಶ್ನೆ ರಚನೆ' : 'AI Generation'}</span>
          </button>
          <button
            onClick={() => setActiveTab(3)}
            className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 3
                ? 'border-primaryPurple text-primaryPurple font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-brand-100 text-primaryPurple flex items-center justify-center text-[11px]">3</span>
            <span>{language === 'kn' ? 'ಪರೀಕ್ಷಾ ಅಭ್ಯಾಸ' : 'Interactive Practice'}</span>
          </button>
        </div>

        {/* Interactive content based on active tab */}
        <div className="p-6 sm:p-8">
          {activeTab === 1 && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-lavender border border-brand-200/60 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-3 bg-white rounded-xl shadow-soft text-primaryPurple">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-darkText">SSC_General_Science_Notes.pdf</h4>
                    <p className="text-xs text-slate-500">14 pages • 2.4 MB • Text selectable</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{language === 'kn' ? 'ಪರಿಶೀಲಿಸಲಾಗಿದೆ' : 'Ready'}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="font-semibold text-darkText block mb-1">
                    {language === 'kn' ? 'ಪುಟಗಳ ಮಿತಿ' : 'Page Range'}
                  </span>
                  <span className="text-slate-600">Pages 1 to 14 parsed cleanly without OCR delay</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="font-semibold text-darkText block mb-1">
                    {language === 'kn' ? 'ಪಠ್ಯಕ್ರಮ ವಿಭಾಗ' : 'Exam Topic'}
                  </span>
                  <span className="text-slate-600">Physics: Laws of Motion, Energy & Optics</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="font-semibold text-darkText block mb-1">
                    {language === 'kn' ? 'ಖಾಸಗಿತನ' : 'Privacy'}
                  </span>
                  <span className="text-slate-600">Isolated to your student vault</span>
                </div>
              </div>

              <div className="text-right pt-2">
                <button
                  onClick={() => setActiveTab(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple transition-all"
                >
                  <span>{language === 'kn' ? 'ಮುಂದಿನ ಹಂತ: ಪ್ರಶ್ನೆ ರಚಿಸಿ' : 'Next: Generate Questions'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 2 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-brand-50 to-white border border-brand-200">
                <div className="flex items-center justify-between mb-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-primaryPurple">
                    <BrainCircuit className="w-4 h-4 text-primaryPurple" />
                    <span>AI Model: Structured Exam-Grounded Engine</span>
                  </span>
                  <span className="text-slate-400">10 Questions • Medium</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-slate-200/80">
                    <span className="font-medium text-slate-700">1. Target Exam:</span>
                    <span className="font-bold text-darkText">SSC CGL 2026 Tier-1</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-slate-200/80">
                    <span className="font-medium text-slate-700">2. Output Language:</span>
                    <span className="font-bold text-primaryPurple flex items-center gap-1">
                      <Languages className="w-3.5 h-3.5" />
                      {language === 'kn' ? 'ಕನ್ನಡ & English' : 'English & Kannada'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-white border border-slate-200/80">
                    <span className="font-medium text-slate-700">3. Backend Job State:</span>
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">Completed (1.4s)</span>
                  </div>
                </div>
              </div>

              <div className="text-right pt-2 flex justify-between items-center">
                <button
                  onClick={() => setActiveTab(1)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Back
                </button>
                <button
                  onClick={() => setActiveTab(3)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple transition-all"
                >
                  <span>{language === 'kn' ? 'ಪ್ರಶ್ನೆ ಪರಿಹರಿಸಿ ನೋಡಿ' : 'Try Interactive Quiz'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 3 && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-soft">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs text-slate-500">
                  <span className="font-semibold text-primaryPurple">Question 1 of 10</span>
                  <span className="flex items-center gap-1 text-slate-600">
                    <Clock className="w-3.5 h-3.5" />
                    <span>00:45 remaining</span>
                  </span>
                </div>

                <p className="mt-3 text-sm font-bold text-darkText">
                  {language === 'kn' 
                    ? 'ಕೆಳಗಿನವುಗಳಲ್ಲಿ ಯಾವುದು ನ್ಯೂಟನ್‌ನ ಚಲನೆಯ ಮೂರನೇ ನಿಯಮವನ್ನು ವಿವರಿಸುತ್ತದೆ?' 
                    : 'Which of the following phenomena directly illustrates Newton’s Third Law of Motion?'}
                </p>

                <div className="mt-4 space-y-2">
                  {[
                    language === 'kn' ? 'A. ಜಡತ್ವದಿಂದ ಬಸ್ಸಿನಲ್ಲಿ ಮುಂದೆ ವಾಲುವುದು' : 'A. A passenger lunging forward when a bus brakes suddenly',
                    language === 'kn' ? 'B. ರಾಕೆಟ್ ಮುನ್ನುಗ್ಗುವಿಕೆ ಮತ್ತು ನಿಷ್ಕಾಸ ಅನಿಲಗಳು' : 'B. Rocket propulsion propelled by high-velocity exhaust gases',
                    language === 'kn' ? 'C. ಕ್ರಿಕೆಟ್ ಚೆಂಡನ್ನು ಕ್ಯಾಚ್ ಮಾಡುವಾಗ ಕೈ ಹಿಂದೆ ಎಳೆಯುವುದು' : 'C. Pulling hands backward while catching a fast cricket ball',
                    language === 'kn' ? 'D. ವಕ್ರ ರಸ್ತೆಯಲ್ಲಿ ವಾಹನದ ಜಾರುವಿಕೆ' : 'D. Skidding of a vehicle on a curved friction-free road',
                  ].map((option, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSelectedAnswer(idx);
                        setShowAnswer(true);
                      }}
                      className={`w-full text-left p-3 rounded-xl border text-xs font-medium transition-all ${
                        selectedAnswer === idx
                          ? idx === 1
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold'
                            : 'bg-rose-50 border-rose-500 text-rose-900'
                          : showAnswer && idx === 1
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                            : 'bg-slate-50 border-slate-200 hover:border-brand-300 text-slate-700'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>

                {showAnswer && (
                  <div className="mt-4 p-3.5 rounded-xl bg-brand-50 border border-brand-200 text-xs space-y-1">
                    <span className="font-bold text-primaryPurple flex items-center gap-1">
                      <Award className="w-4 h-4 text-primaryPurple" />
                      <span>{language === 'kn' ? 'ವಿವರಣೆ & ಆಧಾರ' : 'Explanation & Source Reference:'}</span>
                    </span>
                    <p className="text-slate-700">
                      {language === 'kn'
                        ? 'ಸರಿಯಾದ ಉತ್ತರ: B. ಪ್ರತಿಯೊಂದು ಕ್ರಿಯೆಗೂ ಸಮಾನ ಮತ್ತು ವಿರುದ್ಧವಾದ ಪ್ರತಿಕ್ರಿಯೆ ಇರುತ್ತದೆ (Page 4, Paragraph 2).'
                        : 'Correct: B. Every action has an equal and opposite reaction; backward gas expulsion exerts forward thrust (Source: Page 4, Section 2.1).'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer / CTA in modal */}
        <div className="bg-lavender/60 border-t border-surface-border p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-slate-500 text-center sm:text-left">
            {t.hero.trust1} &bull; {t.hero.trust3}
          </span>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-white transition-colors"
            >
              {t.demoModal.close}
            </button>
            <button
              onClick={handleStartNow}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft transition-all"
            >
              <span>{t.demoModal.startNow}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
