import React from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Award, 
  Train, 
  ShieldAlert, 
  Landmark, 
  Target, 
  Compass, 
  BookOpen, 
  CheckCircle2, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const ExamDetailsPlaceholderPage: React.FC = () => {
  const { examId } = useParams<{ examId: string }>();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const examDataMap: Record<string, {
    titleEn: string;
    titleKn: string;
    category: string;
    icon: typeof Award;
    descEn: string;
    descKn: string;
    subjects: string[];
    topics: string[];
  }> = {
    ssc: {
      titleEn: 'SSC Examination Preparation',
      titleKn: 'ಎಸ್.ಎಸ್.ಸಿ (SSC) ಪರೀಕ್ಷಾ ಸಿದ್ಧತೆ',
      category: 'Staff Selection Commission',
      icon: Award,
      descEn: 'Covers SSC Combined Graduate Level (CGL), CHSL (10+2), MTS (Multi-Tasking Staff), and CPO Sub-Inspector recruitments.',
      descKn: 'SSC CGL, CHSL, MTS ಮತ್ತು CPO ಸಬ್-ಇನ್ಸ್‌ಪೆಕ್ಟರ್ ಪರೀಕ್ಷೆಗಳ ಸಂಪೂರ್ಣ ಪಠ್ಯಕ್ರಮ.',
      subjects: ['Quantitative Aptitude', 'General Intelligence & Reasoning', 'General Awareness & Current Affairs', 'English Comprehension'],
      topics: ['Percentages, Profit & Loss, SI/CI', 'Coding-Decoding, Analogies, Syllogisms', 'Indian Polity, Modern History, Science', 'Grammar, Vocabulary, Reading Passages'],
    },
    railway: {
      titleEn: 'Railway Recruitment Board (RRB) Prep',
      titleKn: 'ರೈಲ್ವೆ (RRB) ನೇಮಕಾತಿ ಪರೀಕ್ಷಾ ಸಿದ್ಧತೆ',
      category: 'Indian Railways (RRB / RRC)',
      icon: Train,
      descEn: 'Preparation for RRB NTPC (Non-Technical Popular Categories), Group D, Assistant Loco Pilot (ALP), and Junior Engineer (JE).',
      descKn: 'RRB NTPC, Group D, ಅಸಿಸ್ಟೆಂಟ್ ಲೊಕೊ ಪೈಲಟ್ (ALP) ಮತ್ತು ಜೂನಿಯರ್ ಇಂಜಿನಿಯರ್ ಪರೀಕ್ಷೆಗಳು.',
      subjects: ['General Science (Physics, Chem, Bio)', 'Mathematics & Arithmetic', 'General Intelligence & Reasoning', 'General Awareness on Railways'],
      topics: ['Newtonian Mechanics, Light & Electricity', 'Time & Work, Speed, Ratio & Proportion', 'Venn Diagrams, Series, Number Puzzles', 'History of Railways, Current Schemes'],
    },
    police: {
      titleEn: 'Police Recruitment Examinations',
      titleKn: 'ಪೊಲೀಸ್ ನೇಮಕಾತಿ ಪರೀಕ್ಷಾ ಸಿದ್ಧತೆ',
      category: 'State & Central Police Services',
      icon: ShieldAlert,
      descEn: 'Targeted preparation for Sub-Inspector (PSI), Armed Reserve Police, and Civil Police Constable recruitments.',
      descKn: 'ಸಬ್-ಇನ್ಸ್‌ಪೆಕ್ಟರ್ (PSI), ಸಿವಿಲ್ ಪೊಲೀಸ್ ಕಾನ್‌ಸ್ಟೇಬಲ್ ಮತ್ತು ರಿಸರ್ವ್ ಪೊಲೀಸ್ ನೇಮಕಾತಿ ಪರೀಕ್ಷೆಗಳು.',
      subjects: ['Indian Constitution & Law Basics', 'General Studies & Karnataka History', 'Mental Ability & Analytical Reasoning', 'Kannada & English Essay / Translation'],
      topics: ['Fundamental Rights, Directive Principles', 'Vijayanagara Empire, Modern Karnataka', 'Blood Relations, Directions, Series', 'Official Language Grammar & Comprehension'],
    },
    'state-gov': {
      titleEn: 'State Public Service & Group C Exams',
      titleKn: 'ರಾಜ್ಯ ಲೋಕಸೇವಾ ಆಯೋಗ ಮತ್ತು ಗ್ರೂಪ್ ಸಿ ಪರೀಕ್ಷೆಗಳು',
      category: 'KPSC & State Boards',
      icon: Landmark,
      descEn: 'Specialized syllabus for KPSC KAS Prelims, FDA, SDA, Village Administrative Officer (VAO), and Panchayat PDO.',
      descKn: 'KPSC KAS, FDA, SDA, ಗ್ರಾಮ ಆಡಳಿತಾಧಿಕಾರಿ (VAO) ಮತ್ತು ಪಂಚಾಯತ್ ಅಭಿವೃದ್ಧಿ ಅಧಿಕಾರಿ (PDO).',
      subjects: ['Karnataka History, Heritage & Geography', 'Indian Economy & Rural Development', 'General Mental Ability', 'General Kannada (ಸಾಮಾನ್ಯ ಕನ್ನಡ)'],
      topics: ['Karnataka River Systems, Agriculture', 'Panchayati Raj 73rd Amendment, Schemes', 'Data Interpretation, Logical Deduction', 'Kannada Sandhi, Samasa, Tatsama Tadbhava'],
    },
    defence: {
      titleEn: 'Defence Services Examinations',
      titleKn: 'ರಕ್ಷಣಾ ಸೇವೆಗಳ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳು',
      category: 'UPSC & Armed Forces',
      icon: Target,
      descEn: 'Comprehensive question modules for Combined Defence Services (CDS), NDA, AFCAT, and CAPF Assistant Commandant.',
      descKn: 'CDS, NDA, AFCAT ಮತ್ತು CAPF ಅಸಿಸ್ಟೆಂಟ್ ಕಮಾಂಡೆಂಟ್ ಪರೀಕ್ಷೆಗಳ ಪ್ರಶ್ನೆಗಳು.',
      subjects: ['Elementary Mathematics', 'General Knowledge & Defence Awareness', 'English Language', 'General Science Fundamentals'],
      topics: ['Trigonometry, Geometry, Mensuration', 'Indian Geopolitics, Defence Technology', 'Error Spotting, Jumbled Sentences', 'Thermodynamics, Organic Basics'],
    },
    more: {
      titleEn: 'More Competitive Examination Categories',
      titleKn: 'ಇತರ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷಾ ವಿಭಾಗಗಳು',
      category: 'Banking, Teaching & Entrance',
      icon: Compass,
      descEn: 'Banking (IBPS, SBI PO/Clerk), State Teacher Eligibility Test (TET/K-TET), and Central CET recruitments.',
      descKn: 'ಬ್ಯಾಂಕಿಂಗ್ (IBPS, SBI), ಶಿಕ್ಷಕರ ಅರ್ಹತಾ ಪರೀಕ್ಷೆ (TET/CTET) ಮತ್ತು ಇತರ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳು.',
      subjects: ['Reasoning & Problem Solving', 'Quantitative Skills', 'Language Proficiency', 'Educational Psychology & Pedagogy'],
      topics: ['Puzzles, Seating Arrangements, Coding', 'Data Sufficiency, Quadratic Equations', 'Reading Comprehension, Fillers', 'Child Development, Learning Theories'],
    },
  };

  const current = examDataMap[examId || 'ssc'] || examDataMap.ssc;
  const Icon = current.icon;

  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      {/* Back button */}
      <div className="mb-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primaryPurple transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{language === 'kn' ? 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Home'}</span>
        </Link>
      </div>

      {/* Main Exam Header Card */}
      <div className="bg-white rounded-3xl p-8 sm:p-10 border border-surface-border shadow-soft-lg space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-surface-border">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center shadow-soft">
              <Icon className="w-8 h-8" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primaryPurple">
                {current.category}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-darkText tracking-tight">
                {language === 'kn' ? current.titleKn : current.titleEn}
              </h1>
            </div>
          </div>
          <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
            {language === 'kn' ? 'ಉಚಿತ ಬೀಟಾದಲ್ಲಿ ಲಭ್ಯ' : 'Free Beta Included'}
          </span>
        </div>

        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          {language === 'kn' ? current.descKn : current.descEn}
        </p>

        {/* Subjects Grid */}
        <div className="space-y-4 pt-2">
          <h3 className="text-base font-bold text-darkText flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primaryPurple" />
            <span>{language === 'kn' ? 'ಪಠ್ಯಕ್ರಮದ ವಿಷಯಗಳು' : 'Key Syllabus Subjects:'}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {current.subjects.map((sub, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-xs font-semibold text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{sub}</span>
              </div>
            ))}
          </div>
        </div>

        {/* High-Yield Topics */}
        <div className="space-y-4 pt-2">
          <h3 className="text-base font-bold text-darkText flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primaryPurple" />
            <span>{language === 'kn' ? 'ಹೆಚ್ಚಿನ ಪ್ರಶ್ನೆಗಳು ಬರುವ ಮುಖ್ಯ ಭಾಗಗಳು' : 'High-Yield Exam Focus Areas:'}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {current.topics.map((top, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-lavender/50 border border-brand-100 flex items-center gap-2.5 text-xs font-medium text-slate-700">
                <span className="w-5 h-5 rounded-full bg-white text-primaryPurple font-bold flex items-center justify-center text-[10px] shrink-0 border border-brand-200">
                  {idx + 1}
                </span>
                <span>{top}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CTA Bar */}
        <div className="pt-6 border-t border-surface-border flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-500 text-center sm:text-left">
            {language === 'kn' 
              ? 'ನಿಮ್ಮ ಸ್ವಂತ PDF ಟಿಪ್ಪಣಿಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಲೈಬ್ರರಿಯಿಂದ ಪ್ರಶ್ನೆಗಳನ್ನು ರಚಿಸಿ.'
              : 'Upload your own textbook notes or generate quizzes from this curriculum.'}
          </p>
          <button
            onClick={() => navigate('/register')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft transition-all"
          >
            <span>{language === 'kn' ? 'ಈ ಪರೀಕ್ಷೆಗೆ ಉಚಿತ ಅಭ್ಯಾಸ ಆರಂಭಿಸಿ' : 'Start Free Practice'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};
