import React, { createContext, useContext, useState, ReactNode } from 'react';

export type Language = 'en' | 'kn';

export interface Translations {
  nav: {
    home: string;
    features: string;
    exams: string;
    howItWorks: string;
    pricing: string;
    faq: string;
    login: string;
    signUpFree: string;
    betaTag: string;
  };
  hero: {
    badge: string;
    heading: string;
    headingHighlight: string;
    tagline: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
    trust1: string;
    trust2: string;
    trust3: string;
    floatingUpload: string;
    floatingUploadSub: string;
    floatingQuiz: string;
    floatingQuizSub: string;
    floatingProgress: string;
    floatingProgressSub: string;
    floatingAiCard: string;
    floatingAiCardSub: string;
    activeStudents: string;
  };
  features: {
    title: string;
    subtitle: string;
    badge: string;
    card1Title: string;
    card1Desc: string;
    card2Title: string;
    card2Desc: string;
    card3Title: string;
    card3Desc: string;
    card4Title: string;
    card4Desc: string;
    learnMore: string;
  };
  exams: {
    title: string;
    subtitle: string;
    badge: string;
    explore: string;
    sscTitle: string;
    sscDesc: string;
    sscTags: string[];
    railwayTitle: string;
    railwayDesc: string;
    railwayTags: string[];
    policeTitle: string;
    policeDesc: string;
    policeTags: string[];
    stateTitle: string;
    stateDesc: string;
    stateTags: string[];
    defenceTitle: string;
    defenceDesc: string;
    defenceTags: string[];
    moreTitle: string;
    moreDesc: string;
    moreTags: string[];
  };
  howItWorks: {
    title: string;
    subtitle: string;
    badge: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    step4Title: string;
    step4Desc: string;
  };
  detailedFeatures: {
    badge: string;
    title: string;
    subtitle: string;
    feat1Title: string;
    feat1Desc: string;
    feat2Title: string;
    feat2Desc: string;
    feat3Title: string;
    feat3Desc: string;
    feat4Title: string;
    feat4Desc: string;
  };
  whyChoose: {
    badge: string;
    title: string;
    subtitle: string;
    point1Title: string;
    point1Desc: string;
    point2Title: string;
    point2Desc: string;
    point3Title: string;
    point3Desc: string;
    point4Title: string;
    point4Desc: string;
  };
  betaBanner: {
    badge: string;
    title: string;
    desc: string;
    cta: string;
  };
  pricing: {
    badge: string;
    title: string;
    subtitle: string;
    currentPlan: string;
    freePrice: string;
    freeSub: string;
    freeDesc: string;
    freeBtn: string;
    featuresIncluded: string;
    featureList: string[];
    note: string;
  };
  faq: {
    badge: string;
    title: string;
    subtitle: string;
    q1: string;
    a1: string;
    q2: string;
    a2: string;
    q3: string;
    a3: string;
    q4: string;
    a4: string;
    q5: string;
    a5: string;
    q6: string;
    a6: string;
  };
  cta: {
    title: string;
    subtitle: string;
    primaryBtn: string;
    secondaryBtn: string;
    note: string;
  };
  footer: {
    tagline: string;
    aboutText: string;
    examsHeader: string;
    featuresHeader: string;
    resourcesHeader: string;
    legalHeader: string;
    rights: string;
    privacy: string;
    terms: string;
    contact: string;
    kannadaTag: string;
  };
  demoModal: {
    title: string;
    subtitle: string;
    close: string;
    step1: string;
    step2: string;
    step3: string;
    startNow: string;
  };
  workspaceNav: {
    dashboard: string;
    library: string;
    notes: string;
    summaries: string;
    mindmaps: string;
    flashcards: string;
    practice: string;
    mockTests: string;
    tutor: string;
    planner: string;
    pyqBank: string;
    currentAffairs: string;
    analytics: string;
    settings: string;
    soonBadge: string;
  };
}

const translations: Record<Language, Translations> = {
  en: {
    nav: {
      home: 'Home',
      features: 'Features',
      exams: 'Exams',
      howItWorks: 'How It Works',
      pricing: 'Pricing',
      faq: 'FAQ',
      login: 'Login',
      signUpFree: 'Sign Up Free',
      betaTag: 'Free Beta',
    },
    hero: {
      badge: 'AI-Powered Study Platform for Competitive Exams',
      heading: 'Learn Smarter. Practice Better.',
      headingHighlight: 'Achieve More.',
      tagline: 'Learn Smarter. Practice Better. Achieve More.',
      description: 'Turn your study materials into practice questions, get clear explanations, track your progress and study smarter for all Indian competitive exams.',
      primaryCta: 'Get Started Free',
      secondaryCta: 'Watch Demo',
      trust1: '100% Free Beta Access',
      trust2: 'Study from Your Own PDFs',
      trust3: 'English & Kannada Language Support',
      floatingUpload: 'Upload PDF Notes',
      floatingUploadSub: 'Selectable text extracted instantly',
      floatingQuiz: 'AI Quiz Ready',
      floatingQuizSub: '10 exam-pattern questions',
      floatingProgress: 'Accuracy Rate',
      floatingProgressSub: '92% in General Science',
      floatingAiCard: 'AI Question Generator',
      floatingAiCardSub: 'Based on SSC CGL 2026 syllabus',
      activeStudents: 'Free Beta Access Open for Students',
    },
    features: {
      badge: 'Smart Capabilities',
      title: 'Powerful Tools Built for Serious Aspirants',
      subtitle: 'Everything you need to turn raw study material into high-scoring exam readiness.',
      card1Title: 'AI Quiz Generation',
      card1Desc: 'Generate tailored practice questions with customizable difficulty, count, and syllabus alignment in seconds.',
      card2Title: 'Study Material Library',
      card2Desc: 'Access curated, syllabus-verified revision notes and upload your own PDFs with automated content parsing.',
      card3Title: 'Track Your Progress',
      card3Desc: 'Pinpoint weak subjects, monitor accuracy trends, study streaks, and benchmark your retention with granular analytics.',
      card4Title: 'Bilingual Support',
      card4Desc: 'Seamlessly switch between English and Kannada for all study materials, questions, explanations, and navigation.',
      learnMore: 'Explore feature',
    },
    exams: {
      badge: 'Target Examinations',
      title: 'Built for High-Stakes Competitive Exams',
      subtitle: 'Tailored question banks, syllabus categorization, and practice papers for top Indian exams.',
      explore: 'Explore Exam',
      sscTitle: 'SSC Exams',
      sscDesc: 'Comprehensive preparation for SSC CGL, CHSL, MTS, and CPO with syllabus-aligned practice modules.',
      sscTags: ['SSC CGL', 'SSC CHSL', 'SSC MTS', 'SSC GD'],
      railwayTitle: 'Railway Exams (RRB)',
      railwayDesc: 'Master RRB NTPC, Group D, ALP, and Technician exams with focused technical and general awareness tests.',
      railwayTags: ['RRB NTPC', 'RRB Group D', 'RRB ALP', 'RRB JE'],
      policeTitle: 'Police Examinations',
      policeDesc: 'Practice specifically for Sub-Inspector (PSI), Constable, and Special Reserve Police recruitment tests.',
      policeTags: ['PSI', 'Civil Police Constable', 'KSP', 'CAR/DAR'],
      stateTitle: 'State Government Exams',
      stateDesc: 'Target KPSC KAS, FDA, SDA, Group C, and other state public service competitive tests in English and Kannada.',
      stateTags: ['KPSC KAS', 'FDA / SDA', 'Group C', 'Panchayat PDO'],
      defenceTitle: 'Defence Examinations',
      defenceDesc: 'Target CDS, NDA, AFCAT, and CAPF exams with high-yield conceptual questions and timed drills.',
      defenceTags: ['NDA', 'CDS', 'AFCAT', 'CAPF AC'],
      moreTitle: 'More Competitive Exams',
      moreDesc: 'Expanding to Banking (IBPS, SBI), Teaching (TET), and other central and state entrance tests.',
      moreTags: ['IBPS Clerk', 'SBI PO', 'TET / CTET', 'State CET'],
    },
    howItWorks: {
      badge: 'Simple 4-Step Process',
      title: 'How AI StudyMate Supercharges Your Study Routine',
      subtitle: 'From static textbooks to active recall in under two minutes.',
      step1Title: '1. Upload or Choose Material',
      step1Desc: 'Upload your own textbook/notes PDF (up to 50 pages) or select from our curated StudyMate platform library.',
      step2Title: '2. Generate Practice Questions',
      step2Desc: 'Choose your desired question count (5, 10, 20), difficulty level, exam focus, and language (English or Kannada).',
      step3Title: '3. Attempt Interactive Quiz',
      step3Desc: 'Test yourself in a clean exam-like environment with timed mode, question navigator, and mark-for-review.',
      step4Title: '4. Track and Improve',
      step4Desc: 'Get immediate server-graded results, line-by-line answer explanations with source references, and weak topic diagnostic metrics.',
    },
    detailedFeatures: {
      badge: 'Deep Dive',
      title: 'Engineered for Maximum Retention',
      subtitle: 'Traditional reading yields 10% retention. AI StudyMate active testing brings it to 85%.',
      feat1Title: 'Source-Referenced Explanations',
      feat1Desc: 'Every generated question comes with in-depth rationales explaining why the right option is correct and where in your notes the answer is found.',
      feat2Title: 'Weak Area Diagnostics',
      feat2Desc: 'The platform identifies your recurring errors across subjects like Quantitative Aptitude, Reasoning, General Studies, and Kannada grammar.',
      feat3Title: 'Controlled Generation Limits',
      feat3Desc: 'Structured JSON validation on the backend ensures every AI-generated question is strictly grounded, fact-checked, and free from hallucinations.',
      feat4Title: 'Private PDF Storage & Parsing',
      feat4Desc: 'Your uploaded notes are securely isolated and processed with text-selectable extraction, ensuring private, confidential study sessions.',
    },
    whyChoose: {
      badge: 'The AI StudyMate Edge',
      title: 'Why Students Preparing for Competitive Exams Love Us',
      subtitle: 'Designed specifically for Indian aspirants balancing vast syllabi with limited preparation time.',
      point1Title: 'Bilingual Fluency in English & Kannada',
      point1Desc: 'Unlike global tools, AI StudyMate treats regional language aspirants as first-class citizens with genuine Kannada translations and exam terminology.',
      point2Title: 'Syllabus-Aligned Question Framing',
      point2Desc: 'Questions mirror actual SSC, RRB, and Police recruitment exam standards rather than generic trivia questions.',
      point3Title: '100% Free Beta with Zero Ads',
      point3Desc: 'Enjoy uninterrupted study sessions during our free beta launch period with no credit cards or paywalls required.',
      point4Title: 'Active Recall Over Passive Reading',
      point4Desc: 'Transform boring multi-page PDFs into instant interactive quizzes to boost memory retention before the final exam.',
    },
    betaBanner: {
      badge: 'Free Beta Launch',
      title: 'Join the AI StudyMate Beta – Free for All Aspirants',
      desc: 'Get full access to AI quiz generation, PDF document extraction, and the study library. No credit card required.',
      cta: 'Claim Free Beta Access',
    },
    pricing: {
      badge: 'Transparent Pricing',
      title: 'Simple, Transparent Access',
      subtitle: 'We are currently in public Free Beta to help every candidate excel without financial barriers.',
      currentPlan: 'Current Beta Plan',
      freePrice: '₹0',
      freeSub: 'Free during Beta',
      freeDesc: 'Full access to all AI quiz creation tools, PDF uploads, exam libraries, and bilingual features.',
      freeBtn: 'Start Learning for Free',
      featuresIncluded: "What's included in Free Beta:",
      featureList: [
        'Upload your own PDFs (up to 20 MB / 50 pages)',
        'Unlimited AI-powered quiz generation',
        'Full support for English and Kannada',
        'SSC, Railway, and Police exam material catalogues',
        'Timed quiz player with review markers',
        'Granular performance breakdowns & weak topic reports',
        'Curated platform study materials library',
        'Personal study bookmarks & history tracking',
      ],
      note: 'Free Beta users will retain early-adopter benefits upon general release.',
    },
    faq: {
      badge: 'Got Questions?',
      title: 'Frequently Asked Questions',
      subtitle: 'Everything you need to know about AI StudyMate and how it helps you clear your exam.',
      q1: 'Is AI StudyMate completely free to use?',
      a1: 'Yes! AI StudyMate is currently in Free Beta. You can register, upload your study materials, and generate unlimited quizzes for SSC, Railway, Police, and other exams at zero cost.',
      q2: 'Which languages are supported?',
      a2: 'We provide full native support for English and Kannada (ಕನ್ನಡ). You can switch languages at any time, and quizzes can be generated in either language with culturally accurate exam terminology.',
      q3: 'What types of PDFs can I upload?',
      a3: 'In our MVP, you can upload text-selectable PDFs up to 20 MB in size and up to 50 pages. Scanned or image-only PDFs are rejected with a clear notification to ensure maximum question accuracy.',
      q4: 'How does the AI quiz generation work?',
      a4: 'When you submit a document or topic, our backend initiates an asynchronous generation job powered by OpenAI with strict JSON schema validation. It structures 5, 10, or 20 MCQs with four options and explanations.',
      q5: 'Can I use AI StudyMate for state-level exams like KPSC?',
      a5: 'Yes, our Kannada support and State Government exam category are specifically optimized for exams like KPSC KAS, FDA, SDA, and Karnataka Police Constable / PSI recruitments.',
      q6: 'Are my uploaded study materials kept private?',
      a6: 'Yes, all uploaded documents are strictly private to your student account. They are not shared with other users or published into the public library.',
    },
    cta: {
      title: 'Ready to Transform Your Exam Preparation?',
      subtitle: 'Join ambitious aspirants preparing for SSC, Railway, and Police examinations. Start creating custom quizzes from your notes today.',
      primaryBtn: 'Get Started Free Now',
      secondaryBtn: 'Explore Exam Categories',
      note: 'No credit card required • Instant access in seconds',
    },
    footer: {
      tagline: 'Learn Smarter. Practice Better. Achieve More.',
      aboutText: 'AI StudyMate is India’s dedicated AI learning companion for competitive examination candidates, bridging active recall and bilingual study efficiency.',
      examsHeader: 'Target Exams',
      featuresHeader: 'Platform Features',
      resourcesHeader: 'Resources & Beta',
      legalHeader: 'Legal & Privacy',
      rights: 'All rights reserved.',
      privacy: 'Privacy Policy',
      terms: 'Terms of Service',
      contact: 'Support: contact@aistudymate.internal',
      kannadaTag: 'ಕನ್ನಡದಲ್ಲಿಯೂ ಲಭ್ಯವಿದೆ (Available in Kannada)',
    },
    demoModal: {
      title: 'Experience AI StudyMate in Action',
      subtitle: 'See how our platform converts your study notes into exam-ready quizzes in 3 simple steps.',
      close: 'Close',
      step1: 'Step 1: Upload your study PDF or choose a syllabus topic',
      step2: 'Step 2: AI parses key concepts and formats 4-option MCQs',
      step3: 'Step 3: Practice in timed mode with instant rationales & analytics',
      startNow: 'Start Free Beta Now',
    },
    workspaceNav: {
      dashboard: 'Dashboard',
      library: 'My Study Space',
      notes: 'AI Notes',
      summaries: 'AI Summaries',
      mindmaps: 'Mind Maps',
      flashcards: 'Flashcards',
      practice: 'Practice Zone',
      mockTests: 'Mock Exams',
      tutor: 'AI Tutor',
      planner: 'Study Planner',
      pyqBank: 'Previous Papers',
      currentAffairs: 'Current Affairs',
      analytics: 'Analytics',
      settings: 'Settings',
      soonBadge: 'Soon',
    },
  },
  kn: {
    nav: {
      home: 'ಮುಖಪುಟ',
      features: 'ವೈಶಿಷ್ಟ್ಯಗಳು',
      exams: 'ಪರೀಕ್ಷೆಗಳು',
      howItWorks: 'ಇದು ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ',
      pricing: 'ದರ ವಿವರ',
      faq: 'ಪ್ರಶ್ನೋತ್ತರ',
      login: 'ಲಾಗಿನ್',
      signUpFree: 'ಉಚಿತವಾಗಿ ನೋಂದಾಯಿಸಿ',
      betaTag: 'ಉಚಿತ ಬೀಟಾ',
    },
    hero: {
      badge: 'ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳಿಗೆ ಎಐ-ಆಧಾರಿತ ಕಲಿಕಾ ವೇದಿಕೆ',
      heading: 'ಚುರುಕಾಗಿ ಕಲಿಯಿರಿ. ಉತ್ತಮವಾಗಿ ಅಭ್ಯಾಸ ಮಾಡಿ.',
      headingHighlight: 'ಹೆಚ್ಚು ಸಾಧಿಸಿ.',
      tagline: 'Learn Smarter. Practice Better. Achieve More.',
      description: 'ನಿಮ್ಮ ಓದುವ ಸಾಮಗ್ರಿಗಳನ್ನು ತಕ್ಷಣವೇ ಪ್ರಶ್ನೋತ್ತರಗಳನ್ನಾಗಿ ಪರಿವರ್ತಿಸಿ, ಸ್ಪಷ್ಟ ವಿವರಣೆಗಳನ್ನು ಪಡೆಯಿರಿ, ನಿಮ್ಮ ಪ್ರಗತಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ ಮತ್ತು ಎಲ್ಲಾ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳಿಗೆ ಪರಿಣಾಮಕಾರಿಯಾಗಿ ಸಿದ್ಧರಾಗಿ.',
      primaryCta: 'ಉಚಿತವಾಗಿ ಪ್ರಾರಂಭಿಸಿ',
      secondaryCta: 'ಡೆಮೊ ವೀಕ್ಷಿಸಿ',
      trust1: '100% ಉಚಿತ ಬೀಟಾ ಪ್ರವೇಶ',
      trust2: 'ನಿಮ್ಮ ಸ್ವಂತ PDF ಗಳಿಂದ ಅಭ್ಯಾಸ',
      trust3: 'ಇಂಗ್ಲಿಷ್ ಮತ್ತು ಕನ್ನಡ ಭಾಷಾ ಬೆಂಬಲ',
      floatingUpload: 'PDF ಟಿಪ್ಪಣಿಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
      floatingUploadSub: 'ಪಠ್ಯವನ್ನು ತಕ್ಷಣ ಗುರುತಿಸುತ್ತದೆ',
      floatingQuiz: 'ಎಐ ರಸಪ್ರಶ್ನೆ ಸಿದ್ಧವಾಗಿದೆ',
      floatingQuizSub: '10 ಪರೀಕ್ಷಾ ಮಾದರಿಯ ಪ್ರಶ್ನೆಗಳು',
      floatingProgress: 'ನಿಖರತೆಯ ದರ',
      floatingProgressSub: 'ಸಾಮಾನ್ಯ ವಿಜ್ಞಾನದಲ್ಲಿ 92%',
      floatingAiCard: 'ಎಐ ಪ್ರಶ್ನೆ ಜನರೇಟರ್',
      floatingAiCardSub: 'ಪರೀಕ್ಷಾ ಪಠ್ಯಕ್ರಮದ ಪ್ರಕಾರ',
      activeStudents: 'ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಉಚಿತ ಬೀಟಾ ಪ್ರವೇಶ ಲಭ್ಯವಿದೆ',
    },
    features: {
      badge: 'ಸ್ಮಾರ್ಟ್ ಸಾಮರ್ಥ್ಯಗಳು',
      title: 'ಗಂಭೀರ ಅಭ್ಯರ್ಥಿಗಳಿಗೆ ವಿನ್ಯಾಸಗೊಳಿಸಲಾದ ಶಕ್ತಿಶಾಲಿ ಪರಿಕರಗಳು',
      subtitle: 'ನಿಮ್ಮ ಅಧ್ಯಯನ ಸಾಮಗ್ರಿಗಳನ್ನು ಉನ್ನತ ಅಂಕಗಳ ಪರೀಕ್ಷಾ ಸಿದ್ಧತೆಯನ್ನಾಗಿ ಪರಿವರ್ತಿಸಲು ಬೇಕಾದ ಎಲ್ಲವೂ ಇಲ್ಲಿದೆ.',
      card1Title: 'ಎಐ ರಸಪ್ರಶ್ನೆ ರಚನೆ',
      card1Desc: 'ನಿಮಗೆ ಬೇಕಾದ ಕಷ್ಟದ ಮಟ್ಟ, ಪ್ರಶ್ನೆಗಳ ಸಂಖ್ಯೆ ಮತ್ತು ಪಠ್ಯಕ್ರಮಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಕೆಲವೇ ಸೆಕೆಂಡುಗಳಲ್ಲಿ ಪ್ರಶ್ನೆಗಳನ್ನು ರಚಿಸಿ.',
      card2Title: 'ಅಧ್ಯಯನ ಸಾಮಗ್ರಿಗಳ ಲೈಬ್ರರಿ',
      card2Desc: 'ಪರಿಶೀಲಿಸಲಾದ ಅಧ್ಯಯನ ಟಿಪ್ಪಣಿಗಳನ್ನು ಪಡೆಯಿರಿ ಮತ್ತು ನಿಮ್ಮ ಸ್ವಂತ PDF ಗಳನ್ನು ಸುಲಭವಾಗಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
      card3Title: 'ನಿಮ್ಮ ಪ್ರಗತಿಯನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ',
      card3Desc: 'ಕಡಿಮೆ ಅಂಕ ಬರುವ ವಿಷಯಗಳನ್ನು ಗುರುತಿಸಿ, ನಿಖರತೆ ಮತ್ತು ಅಧ್ಯಯನದ ಪ್ರಗತಿಯನ್ನು ವಿಶ್ಲೇಷಿಸಿ.',
      card4Title: 'ದ್ವಿಭಾಷಾ ಬೆಂಬಲ',
      card4Desc: 'ಎಲ್ಲಾ ಅಧ್ಯಯನ ಸಾಮಗ್ರಿಗಳು, ಪ್ರಶ್ನೆಗಳು ಮತ್ತು ವಿವರಣೆಗಳನ್ನು ಇಂಗ್ಲಿಷ್ ಮತ್ತು ಕನ್ನಡದಲ್ಲಿ ಸುಲಭವಾಗಿ ಬದಲಾಯಿಸಿ.',
      learnMore: 'ವಿವರ ತಿಳಿಯಿರಿ',
    },
    exams: {
      badge: 'ಉದ್ದೇಶಿತ ಪರೀಕ್ಷೆಗಳು',
      title: 'ಪ್ರಮುಖ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳಿಗಾಗಿ ವಿಶೇಷ ಸಿದ್ಧತೆ',
      subtitle: 'ಭಾರತದ ಪ್ರಮುಖ ಪರೀಕ್ಷೆಗಳಿಗೆ ಸೂಕ್ತವಾದ ಪ್ರಶ್ನಾ ಕೋಶಗಳು ಮತ್ತು ಪಠ್ಯಕ್ರಮ ಆಧಾರಿತ ಅಭ್ಯಾಸ ಪತ್ರಿಕೆಗಳು.',
      explore: 'ಪರೀಕ್ಷೆಯನ್ನು ನೋಡಿ',
      sscTitle: 'ಎಸ್.ಎಸ್.ಸಿ (SSC) ಪರೀಕ್ಷೆಗಳು',
      sscDesc: 'SSC CGL, CHSL, MTS ಮತ್ತು CPO ಪರೀಕ್ಷೆಗಳಿಗೆ ಸಂಪೂರ್ಣ ಪಠ್ಯಕ್ರಮ ಆಧಾರಿತ ಅಭ್ಯಾಸ ಮಾಡ್ಯೂಲ್‌ಗಳು.',
      sscTags: ['SSC CGL', 'SSC CHSL', 'SSC MTS', 'SSC GD'],
      railwayTitle: 'ರೈಲ್ವೆ (RRB) ಪರೀಕ್ಷೆಗಳು',
      railwayDesc: 'RRB NTPC, Group D ಮತ್ತು ALP ಪರೀಕ್ಷೆಗಳಿಗೆ ಸಾಮಾನ್ಯ ಜ್ಞಾನ ಮತ್ತು ತಾಂತ್ರಿಕ ಪ್ರಶ್ನೆಗಳೊಂದಿಗೆ ಸಿದ್ಧತೆ.',
      railwayTags: ['RRB NTPC', 'RRB Group D', 'RRB ALP', 'RRB JE'],
      policeTitle: 'ಪೊಲೀಸ್ ನೇಮಕಾತಿ ಪರೀಕ್ಷೆಗಳು',
      policeDesc: 'ಸಬ್-ಇನ್ಸ್‌ಪೆಕ್ಟರ್ (PSI), ಸಿವಿಲ್ ಪೊಲೀಸ್ ಕಾನ್ಸ್ಟೇಬಲ್ ಮತ್ತು ರಿಸರ್ವ್ ಪೊಲೀಸ್ ನೇಮಕಾತಿ ಪರೀಕ್ಷೆಗಳು.',
      policeTags: ['PSI', 'ಸಿವಿಲ್ ಕಾನ್‌ಸ್ಟೇಬಲ್', 'KSP', 'CAR/DAR'],
      stateTitle: 'ರಾಜ್ಯ ಸರಕಾರಿ ಪರೀಕ್ಷೆಗಳು (KPSC)',
      stateDesc: 'KPSC KAS, FDA, SDA, ಗ್ರೂಪ್ ಸಿ ಮತ್ತು ಪಂಚಾಯತ್ PDO ಪರೀಕ್ಷೆಗಳಿಗೆ ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಅಭ್ಯಾಸ.',
      stateTags: ['KPSC KAS', 'FDA / SDA', 'ಗ್ರೂಪ್ ಸಿ', 'ಗ್ರಾಮ ಪಂಚಾಯತ್ PDO'],
      defenceTitle: 'ರಕ್ಷಣಾ ಪರೀಕ್ಷೆಗಳು (Defence)',
      defenceDesc: 'CDS, NDA, AFCAT ಮತ್ತು CAPF ಪರೀಕ್ಷೆಗಳಿಗೆ ನಿಖರವಾದ ಪರಿಕಲ್ಪನಾ ಪ್ರಶ್ನೆಗಳು ಮತ್ತು ಅಭ್ಯಾಸ.',
      defenceTags: ['NDA', 'CDS', 'AFCAT', 'CAPF AC'],
      moreTitle: 'ಇತರ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳು',
      moreDesc: 'ಬ್ಯಾಂಕಿಂಗ್ (IBPS, SBI), ಶಿಕ್ಷಕರ ಅರ್ಹತಾ ಪರೀಕ್ಷೆ (TET) ಮತ್ತು ಇತರ ಸ್ಪರ್ಧಾತ್ಮಕ ಪ್ರವೇಶ ಪರೀಕ್ಷೆಗಳು.',
      moreTags: ['IBPS Clerk', 'SBI PO', 'TET / CTET', 'ರಾಜ್ಯ CET'],
    },
    howItWorks: {
      badge: 'ಸರಳ 4 ಹಂತಗಳ ಪ್ರಕ್ರಿಯೆ',
      title: 'ಎಐ ಸ್ಟಡಿಮೇಟ್ ನಿಮ್ಮ ಓದನ್ನು ಹೇಗೆ ಸುಲಭಗೊಳಿಸುತ್ತದೆ',
      subtitle: 'ನಿಮ್ಮ ಪಠ್ಯಪುಸ್ತಕದಿಂದ ಕೇವಲ 2 ನಿಮಿಷಗಳಲ್ಲಿ ಸಂವಾದಾತ್ಮಕ ಅಭ್ಯಾಸಕ್ಕೆ ಮುಂದುವರಿಯಿರಿ.',
      step1Title: '1. ಸಾಮಗ್ರಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಆಯ್ಕೆಮಾಡಿ',
      step1Desc: 'ನಿಮ್ಮ PDF ಟಿಪ್ಪಣಿಗಳನ್ನು (ಗರಿಷ್ಠ 25 ಪುಟಗಳು) ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಲೈಬ್ರರಿಯಿಂದ ವಿಷಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
      step2Title: '2. ಅಭ್ಯಾಸ ಪ್ರಶ್ನೆಗಳನ್ನು ರಚಿಸಿ',
      step2Desc: 'ಪ್ರಶ್ನೆಗಳ ಸಂಖ್ಯೆ (5, 10, 20), ಕಷ್ಟದ ಮಟ್ಟ ಮತ್ತು ಭಾಷೆ (ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಕನ್ನಡ) ಆಯ್ಕೆಮಾಡಿ.',
      step3Title: '3. ರಸಪ್ರಶ್ನೆ ಎದುರಿಸಿ',
      step3Desc: 'ಪರೀಕ್ಷೆಯಂತೆಯೇ ಸಮಯ ಮಿತಿ ಮತ್ತು ಮಾರ್ಕ್ ಫಾರ್ ರಿವ್ಯೂ ವೈಶಿಷ್ಟ್ಯಗಳೊಂದಿಗೆ ಅಭ್ಯಾಸ ಪರೀಕ್ಷೆ ಬರೆಯಿರಿ.',
      step4Title: '4. ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸುಧಾರಿಸಿ',
      step4Desc: 'ತ್ವರಿತ ಫಲಿತಾಂಶ, ವಿವರವಾದ ಉತ್ತರಗಳು ಮತ್ತು ನಿಮ್ಮ ದುರ್ಬಲ ವಿಷಯಗಳ ವಿಶ್ಲೇಷಣೆ ಪಡೆಯಿರಿ.',
    },
    detailedFeatures: {
      badge: 'ಆಳವಾದ ವೈಶಿಷ್ಟ್ಯಗಳು',
      title: 'ಉತ್ತಮ ಸ್ಮರಣೆಗಾಗಿ ವಿಶೇಷ ಎಂಜಿನಿಯರಿಂಗ್',
      subtitle: 'ಕೇವಲ ಓದುವುದಕ್ಕಿಂತ ಅಭ್ಯಾಸ ಪರೀಕ್ಷೆಗಳು 85% ರಷ್ಟು ಜ್ಞಾಪಕಶಕ್ತಿಯನ್ನು ಹೆಚ್ಚಿಸುತ್ತವೆ.',
      feat1Title: 'ಆಧಾರ ಸಹಿತ ವಿವರಣೆಗಳು',
      feat1Desc: 'ಪ್ರತಿಯೊಂದು ಪ್ರಶ್ನೆಗೂ ಸರಿಯಾದ ಉತ್ತರದ ಹಿಂದಿನ ಕಾರಣ ಮತ್ತು ನಿಮ್ಮ ಟಿಪ್ಪಣಿಯ ಉಲ್ಲೇಖವನ್ನು ನೀಡಲಾಗುತ್ತದೆ.',
      feat2Title: 'ದುರ್ಬಲ ವಿಷಯಗಳ ಗುರುತಿಸುವಿಕೆ',
      feat2Desc: 'ಗಣಿತ, ತಾರ್ಕಿಕ ಸಾಮರ್ಥ್ಯ, ಸಾಮಾನ್ಯ ಜ್ಞಾನ ಮತ್ತು ಕನ್ನಡ ವ್ಯಾಕರಣದಲ್ಲಿ ಎಲ್ಲಿ ತಪ್ಪುಗಳಾಗುತ್ತಿವೆ ಎಂದು ತಿಳಿಸುತ್ತದೆ.',
      feat3Title: 'ನಿಖರವಾದ ಪ್ರಶ್ನೆ ಗುಣಮಟ್ಟ',
      feat3Desc: 'ಎಐ ರಚಿಸುವ ಪ್ರತಿಯೊಂದು ಪ್ರಶ್ನೆಯೂ ಕಟ್ಟುನಿಟ್ಟಾದ ಪರೀಕ್ಷಾ ಮಾನದಂಡಗಳಿಗೆ ಅನುಗುಣವಾಗಿ ಪರಿಶೀಲಿಸಲ್ಪಡುತ್ತದೆ.',
      feat4Title: 'ಸುರಕ್ಷಿತ PDF ನಿರ್ವಹಣೆ',
      feat4Desc: 'ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಟಿಪ್ಪಣಿಗಳು ಸಂಪೂರ್ಣ ಸುರಕ್ಷಿತವಾಗಿರುತ್ತವೆ ಮತ್ತು ಬೇರೆ ಯಾರಿಗೂ ಕಾಣಿಸುವುದಿಲ್ಲ.',
    },
    whyChoose: {
      badge: 'ನಮ್ಮ ವಿಶೇಷತೆ',
      title: 'ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಯ ವಿದ್ಯಾರ್ಥಿಗಳು ನಮ್ಮನ್ನು ಏಕೆ ಇಷ್ಟಪಡುತ್ತಾರೆ?',
      subtitle: 'ಹೆಚ್ಚಿನ ಪಠ್ಯಕ್ರಮ ಮತ್ತು ಕಡಿಮೆ ಸಮಯ ಹೊಂದಿರುವ ಭಾರತೀಯ ಆಕಾಂಕ್ಷಿಗಳಿಗೆ ವಿಶೇಷವಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾಗಿದೆ.',
      point1Title: 'ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಪರಿಪೂರ್ಣ ಬೆಂಬಲ',
      point1Desc: 'ಕನ್ನಡ ಮಾಧ್ಯಮದ ವಿದ್ಯಾರ್ಥಿಗಳಿಗೆ ಪರೀಕ್ಷಾ ಮಟ್ಟದ ನೈಜ ಕನ್ನಡ ಶಬ್ದಕೋಶ ಮತ್ತು ವಿವರಣೆಗಳೊಂದಿಗೆ ಸಿದ್ಧಪಡಿಸಲಾಗಿದೆ.',
      point2Title: 'ಪರೀಕ್ಷಾ ಮಾದರಿಯ ಪ್ರಶ್ನೆಗಳು',
      point2Desc: 'ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳ ಬದಲಿಗೆ SSC, RRB ಮತ್ತು ಪೊಲೀಸ್ ಪರೀಕ್ಷೆಗಳ ನೈಜ ಪ್ರಶ್ನೆ ಪತ್ರಿಕೆಗಳ ಮಾದರಿಯಲ್ಲೇ ಇರುತ್ತವೆ.',
      point3Title: '100% ಉಚಿತ ಮತ್ತು ಜಾಹೀರಾತು ರಹಿತ',
      point3Desc: 'ಯಾವುದೇ ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಅಥವಾ ಶುಲ್ಕವಿಲ್ಲದೆ ಉಚಿತ ಬೀಟಾ ಅವಧಿಯಲ್ಲಿ ಶಾಂತಿಯುತವಾಗಿ ಅಧ್ಯಯನ ಮಾಡಿ.',
      point4Title: 'ವೇಗದ ಮತ್ತು ಸಕ್ರಿಯ ಪುನರಾವರ್ತನೆ',
      point4Desc: 'ದೀರ್ಘವಾದ PDF ಗಳನ್ನು ತಕ್ಷಣವೇ ರಸಪ್ರಶ್ನೆಗಳನ್ನಾಗಿ ಬದಲಾಯಿಸಿ ಪರೀಕ್ಷೆಗೆ ಮುನ್ನ ನೆನಪಿನ ಶಕ್ತಿ ಹೆಚ್ಚಿಸಿಕೊಳ್ಳಿ.',
    },
    betaBanner: {
      badge: 'ಉಚಿತ ಬೀಟಾ ಬಿಡುಗಡೆ',
      title: 'ಎಐ ಸ್ಟಡಿಮೇಟ್ ಬೀಟಾ ಸೇರಿ - ಎಲ್ಲ ವಿದ್ಯಾರ್ಥಿಗಳಿಗೂ ಉಚಿತ',
      desc: 'ಎಐ ರಸಪ್ರಶ್ನೆ ರಚನೆ, PDF ಎಕ್ಸ್‌ಟ್ರಾಕ್ಷನ್ ಮತ್ತು ಅಧ್ಯಯನ ಲೈಬ್ರರಿಗೆ ಪೂರ್ಣ ಪ್ರವೇಶ ಪಡೆಯಿರಿ. ಯಾವುದೇ ಶುಲ್ಕವಿಲ್ಲ.',
      cta: 'ಉಚಿತ ಪ್ರವೇಶ ಪಡೆಯಿರಿ',
    },
    pricing: {
      badge: 'ಪಾರದರ್ಶಕ ದರ',
      title: 'ಉಚಿತ ಮತ್ತು ಸರಳ ಪ್ರವೇಶ',
      subtitle: 'ಪ್ರತಿಯೊಬ್ಬ ಆಕಾಂಕ್ಷಿಗೂ ಆರ್ಥಿಕ ಹೊರೆಯಿಲ್ಲದೆ ನೆರವಾಗಲು ನಾವು ಪ್ರಸ್ತುತ ಉಚಿತ ಬೀಟಾದಲ್ಲಿದ್ದೇವೆ.',
      currentPlan: 'ಪ್ರಸ್ತುತ ಬೀಟಾ ಯೋಜನೆ',
      freePrice: '₹0',
      freeSub: 'ಬೀಟಾ ಅವಧಿಯಲ್ಲಿ ಸಂಪೂರ್ಣ ಉಚಿತ',
      freeDesc: 'ಎಲ್ಲಾ ಎಐ ರಸಪ್ರಶ್ನೆಗಳು, PDF ಅಪ್‌ಲೋಡ್‌ಗಳು ಮತ್ತು ಪರೀಕ್ಷಾ ಲೈಬ್ರರಿಗೆ ಅನಿಯಮಿತ ಪ್ರವೇಶ.',
      freeBtn: 'ಉಚಿತವಾಗಿ ಕಲಿಯಲು ಪ್ರಾರಂಭಿಸಿ',
      featuresIncluded: 'ಉಚಿತ ಬೀಟಾದಲ್ಲಿ ಲಭ್ಯವಿರುವ ಸೌಲಭ್ಯಗಳು:',
      featureList: [
        'ಸ್ವಂತ PDF ಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (20 MB / 50 ಪುಟಗಳವರೆಗೆ)',
        'ಅನಿಯಮಿತ ಎಐ ಆಧಾರಿತ ರಸಪ್ರಶ್ನೆ ರಚನೆ',
        'ಇಂಗ್ಲಿಷ್ ಮತ್ತು ಕನ್ನಡ ಭಾಷೆಗಳಲ್ಲಿ ಪೂರ್ಣ ಬೆಂಬಲ',
        'SSC, ರೈಲ್ವೆ ಮತ್ತು ಪೊಲೀಸ್ ಪರೀಕ್ಷಾ ಸಾಮಗ್ರಿಗಳು',
        'ಟೈಮರ್ ಮತ್ತು ರಿವ್ಯೂ ಮಾರ್ಕರ್ ಹೊಂದಿರುವ ಪರೀಕ್ಷಾ ಪ್ಲೇಯರ್',
        'ವಿವರವಾದ ಅಂಕಪಟ್ಟಿ ಮತ್ತು ದುರ್ಬಲ ವಿಷಯಗಳ ವರದಿ',
        'ಸಿದ್ಧಪಡಿಸಿದ ಸ್ಟಡಿ ಲೈಬ್ರರಿ ಸಾಮಗ್ರಿಗಳು',
        'ವೈಯಕ್ತಿಕ ಬುಕ್‌ಮಾರ್ಕ್ ಮತ್ತು ಇತಿಹಾಸ ಟ್ರ್ಯಾಕಿಂಗ್',
      ],
      note: 'ಬೀಟಾ ಬಳಕೆದಾರರು ಭವಿಷ್ಯದಲ್ಲೂ ವಿಶೇಷ ಸವಲತ್ತುಗಳನ್ನು ಪಡೆಯುತ್ತಾರೆ.',
    },
    faq: {
      badge: 'ಸಂಶಯಗಳಿವೆಯೇ?',
      title: 'ಪದೇ ಪದೇ ಕೇಳಲಾಗುವ ಪ್ರಶ್ನೆಗಳು',
      subtitle: 'ಎಐ ಸ್ಟಡಿಮೇಟ್ ಬಗ್ಗೆ ನಿಮ್ಮ ಎಲ್ಲಾ ಪ್ರಶ್ನೆಗಳಿಗೆ ಇಲ್ಲಿದೆ ಸ್ಪಷ್ಟ ಉತ್ತರ.',
      q1: 'ಎಐ ಸ್ಟಡಿಮೇಟ್ ಸಂಪೂರ್ಣವಾಗಿ ಉಚಿತವೇ?',
      a1: 'ಹೌದು! ಪ್ರಸ್ತುತ ಇದು ಉಚಿತ ಬೀಟಾದಲ್ಲಿದೆ. ನೀವು ಉಚಿತವಾಗಿ ನೋಂದಾಯಿಸಿಕೊಂಡು SSC, ರೈಲ್ವೆ, ಪೊಲೀಸ್ ಮತ್ತು ಇತರ ಪರೀಕ್ಷೆಗಳಿಗೆ ರಸಪ್ರಶ್ನೆಗಳನ್ನು ರಚಿಸಬಹುದು.',
      q2: 'ಯಾವ ಭಾಷೆಗಳನ್ನು ಬೆಂಬಲಿಸಲಾಗುತ್ತದೆ?',
      a2: 'ನಾವು ಇಂಗ್ಲಿಷ್ ಮತ್ತು ಕನ್ನಡ (Kannada) ಎರಡರಲ್ಲೂ ಪೂರ್ಣ ಬೆಂಬಲ ನೀಡುತ್ತೇವೆ. ನೀವು ಯಾವುದೇ ಸಮಯದಲ್ಲಿ ಭಾಷೆಯನ್ನು ಸುಲಭವಾಗಿ ಬದಲಾಯಿಸಬಹುದು.',
      q3: 'ನಾನು ಯಾವ ರೀತಿಯ PDF ಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು?',
      a3: 'ಪಠ್ಯವನ್ನು ಆಯ್ಕೆಮಾಡಬಹುದಾದ (text-selectable) 20 MB ವರೆಗಿನ ಮತ್ತು ಗರಿಷ್ಠ 50 ಪುಟಗಳ PDF ಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು. ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ಚಿತ್ರ ಮಾತ್ರವಿರುವ PDF ಗಳಿಗೆ ಇದು ಅನ್ವಯಿಸುವುದಿಲ್ಲ.',
      q4: 'ಎಐ ರಸಪ್ರಶ್ನೆ ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ?',
      a4: 'ನೀವು ವಿಷಯ ಅಥವಾ PDF ನೀಡಿದಾಗ, ನಮ್ಮ ಬ್ಯಾಕೆಂಡ್ ಎಐ ಮೂಲಕ 5, 10 ಅಥವಾ 20 ಬಹುಆಯ್ಕೆ ಪ್ರಶ್ನೆಗಳನ್ನು ವಿವರಣೆಯೊಂದಿಗೆ ರಚಿಸುತ್ತದೆ.',
      q5: 'KPSC ಪರೀಕ್ಷೆಗಳಿಗೆ ಇದು ಸಹಕಾರಿಯೇ?',
      a5: 'ಖಂಡಿತವಾಗಿಯೂ! KPSC KAS, FDA, SDA ಮತ್ತು ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಕಾನ್ಸ್ಟೇಬಲ್ / PSI ಪರೀಕ್ಷೆಗಳಿಗಾಗಿ ಕನ್ನಡದಲ್ಲಿ ವಿಶೇಷ ಪಠ್ಯಕ್ರಮ ಬೆಂಬಲವಿದೆ.',
      q6: 'ನಾನು ಅಪ್‌ಲೋಡ್ ಮಾಡುವ ಟಿಪ್ಪಣಿಗಳು ಸುರಕ್ಷಿತವೇ?',
      a6: 'ಹೌದು, ನಿಮ್ಮ ದಾಖಲೆಗಳು ಸಂಪೂರ್ಣ ಖಾಸಗಿಯಾಗಿರುತ್ತವೆ ಮತ್ತು ಬೇರೆ ಯಾವುದೇ ಬಳಕೆದಾರರಿಗೆ ಲಭ್ಯವಿರುವುದಿಲ್ಲ.',
    },
    cta: {
      title: 'ನಿಮ್ಮ ಪರೀಕ್ಷಾ ಸಿದ್ಧತೆಯನ್ನು ಇಂದೇ ಉನ್ನತೀಕರಿಸಿ',
      subtitle: 'SSC, ರೈಲ್ವೆ ಮತ್ತು ಪೊಲೀಸ್ ಪರೀಕ್ಷೆಗಳಿಗೆ ಸಿದ್ಧರಾಗುತ್ತಿರುವ ಸಾವಿರಾರು ವಿದ್ಯಾರ್ಥಿಗಳೊಂದಿಗೆ ಸೇರಿ. ಇಂದೇ ಅಭ್ಯಾಸ ಆರಂಭಿಸಿ.',
      primaryBtn: 'ಈಗಲೇ ಉಚಿತವಾಗಿ ಪ್ರಾರಂಭಿಸಿ',
      secondaryBtn: 'ಪರೀಕ್ಷೆಗಳ ವಿವರ ನೋಡಿ',
      note: 'ಯಾವುದೇ ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಅಗತ್ಯವಿಲ್ಲ • ತಕ್ಷಣದ ಪ್ರವೇಶ',
    },
    footer: {
      tagline: 'Learn Smarter. Practice Better. Achieve More.',
      aboutText: 'ಎಐ ಸ್ಟಡಿಮೇಟ್ ಭಾರತದ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷಾ ಆಕಾಂಕ್ಷಿಗಳಿಗೆ ವಿಶೇಷವಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾದ ದ್ವಿಭಾಷಾ ಸ್ಮಾರ್ಟ್ ಕಲಿಕಾ ವೇದಿಕೆಯಾಗಿದೆ.',
      examsHeader: 'ಪರೀಕ್ಷೆಗಳು',
      featuresHeader: 'ವೈಶಿಷ್ಟ್ಯಗಳು',
      resourcesHeader: 'ಸಂಪನ್ಮೂಲಗಳು',
      legalHeader: 'ಗೌಪ್ಯತೆ ಮತ್ತು ನಿಯಮಗಳು',
      rights: 'ಎಲ್ಲಾ ಹಕ್ಕುಗಳನ್ನು ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.',
      privacy: 'ಗೌಪ್ಯತಾ ನೀತಿ',
      terms: 'ಸೇವಾ ನಿಯಮಗಳು',
      contact: 'ಸಂಪರ್ಕ: contact@aistudymate.internal',
      kannadaTag: 'ಕನ್ನಡದಲ್ಲಿಯೂ ಲಭ್ಯವಿದೆ',
    },
    demoModal: {
      title: 'ಎಐ ಸ್ಟಡಿಮೇಟ್ ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ ನೋಡಿ',
      subtitle: 'ನಿಮ್ಮ ಟಿಪ್ಪಣಿಗಳನ್ನು ಕೇವಲ 3 ಹಂತಗಳಲ್ಲಿ ಪರೀಕ್ಷಾ ರಸಪ್ರಶ್ನೆಯನ್ನಾಗಿ ಪರಿವರ್ತಿಸಿ.',
      close: 'ಮುಚ್ಚಿ',
      step1: 'ಹಂತ 1: PDF ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ವಿಷಯ ಆಯ್ಕೆಮಾಡಿ',
      step2: 'ಹಂತ 2: ಎಐ ಮೂಲಕ 4 ಆಯ್ಕೆಗಳ ಬಹುಆಯ್ಕೆ ಪ್ರಶ್ನೆಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಿ',
      step3: 'ಹಂತ 3: ಟೈಮರ್‌ನೊಂದಿಗೆ ಪರೀಕ್ಷೆ ಎದುರಿಸಿ ತ್ವರಿತ ವಿಶ್ಲೇಷಣೆ ಪಡೆಯಿರಿ',
      startNow: 'ಈಗಲೇ ಉಚಿತ ಬೀಟಾ ಪ್ರಾರಂಭಿಸಿ',
    },
    workspaceNav: {
      dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      library: 'ನನ್ನ ಸ್ಟಡಿ ಸ್ಪೇಸ್',
      notes: 'ಎಐ ಟಿಪ್ಪಣಿಗಳು',
      summaries: 'ಎಐ ಸಾರಾಂಶ',
      mindmaps: 'ಮೈಂಡ್‌ಮ್ಯಾಪ್‌ಗಳು',
      flashcards: 'ಫ್ಲ್ಯಾಶ್‌ಕಾರ್ಡ್‌ಗಳು',
      practice: 'ಅಭ್ಯಾಸ ವಿಭಾಗ',
      mockTests: 'ಅಣಕು ಪರೀಕ್ಷೆಗಳು',
      tutor: 'ಎಐ ಟ್ಯೂಟರ್',
      planner: 'ಅಧ್ಯಯನ ಯೋಜಕ',
      pyqBank: 'ಹಿಂದಿನ ಪ್ರಶ್ನೆಪತ್ರಿಕೆಗಳು',
      currentAffairs: 'ಪ್ರಚಲಿತ ಘಟನೆಗಳು',
      analytics: 'ಪ್ರಗತಿ ವಿಶ್ಲೇಷಣೆ',
      settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
      soonBadge: 'ಶೀಘ್ರದಲ್ಲೇ',
    },
  },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>('en');

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'en' ? 'kn' : 'en'));
  };

  const value = {
    language,
    setLanguage,
    toggleLanguage,
    t: translations[language],
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
