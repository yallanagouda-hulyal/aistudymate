export type NoteType =
  | 'detailed'
  | 'short'
  | 'chapter_wise'
  | 'key_points'
  | 'definitions';

export type SummaryType = 'short' | 'detailed' | 'key_takeaways' | 'revision';

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type QuizDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';
export type QuizQuestionCount = 5 | 10 | 15 | 20;

export interface PageRangeConfig {
  startPage?: number;
  endPage?: number;
  allPages?: boolean;
}

export interface AIJob {
  _id: string;
  studentId: string;
  documentId: string;
  jobType: 'notes' | 'summary' | 'quiz';
  configuration: {
    noteType?: NoteType;
    summaryType?: SummaryType;
    numQuestions?: QuizQuestionCount;
    difficulty?: QuizDifficulty;
    pageRange?: PageRangeConfig;
    targetExam?: string;
    customFocus?: string;
  };
  status: JobStatus;
  progressPercentage: number;
  resultId?: string;
  errorMessage?: string;
  attempts: number;
  maxAttempts: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCost: number;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  _id: string;
  studentId: string;
  documentId?: {
    _id: string;
    originalFileName: string;
    pageCount: number;
  } | string | null;
  title: string;
  noteType: NoteType;
  content: string;
  contentMarkdown?: string;
  keyPoints: string[];
  definitions: Array<{ term: string; explanation: string }>;
  formulas: Array<{ name: string; formula: string; context?: string }>;
  pageReferences: number[];
  createdAt: string;
  updatedAt: string;
}

export interface SummaryItem {
  _id: string;
  studentId: string;
  documentId?: {
    _id: string;
    originalFileName: string;
    pageCount: number;
  } | string | null;
  title: string;
  summaryType: SummaryType;
  content: string;
  summaryText?: string;
  keyTakeaways: string[];
  pageReferences: number[];
  createdAt: string;
  updatedAt: string;
}

export interface GenerateNotesRequest {
  documentId: string;
  noteType: NoteType;
  pageRange?: PageRangeConfig;
  targetExam?: string;
  customFocus?: string;
}

export interface GenerateSummaryRequest {
  documentId: string;
  summaryType: SummaryType;
  pageRange?: PageRangeConfig;
  targetExam?: string;
}

export interface AIJobResponse {
  success: boolean;
  message: string;
  data: {
    job: AIJob;
    isDuplicate?: boolean;
  };
}

export interface JobStatusResponse {
  success: boolean;
  data: {
    job: AIJob;
  };
}

export interface NoteListResponse {
  success: boolean;
  data: {
    notes: NoteItem[];
  };
}

export interface NoteDetailResponse {
  success: boolean;
  data: {
    note: NoteItem;
  };
}

export interface SummaryListResponse {
  success: boolean;
  data: {
    summaries: SummaryItem[];
  };
}

export interface SummaryDetailResponse {
  success: boolean;
  data: {
    summary: SummaryItem;
  };
}

export interface QuizQuestionItem {
  questionId: string;
  questionText: string;
  options: string[]; // exactly 4 options
  correctOptionIndex?: number; // only provided after submission or when authorized
  explanation?: string; // only provided after submission or when authorized
  sourcePageNumber: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface QuizItem {
  _id: string;
  studentId: string;
  documentId?: {
    _id: string;
    originalFileName: string;
    pageCount: number;
  } | string | null;
  title: string;
  numQuestions: number;
  difficulty: QuizDifficulty;
  targetExam: string;
  customFocus?: string;
  pageRange?: PageRangeConfig;
  questions: QuizQuestionItem[];
  totalAttemptsCount: number;
  highestScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuizAnswerSubmission {
  questionIndex: number;
  questionId?: string;
  selectedOptionIndex: number;
}

export interface QuizAttemptItem {
  _id: string;
  studentId: string;
  quizId: string;
  documentId?: string | null;
  answers: Array<{
    questionIndex: number;
    questionId?: string;
    selectedOptionIndex: number;
    isCorrect?: boolean;
  }>;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredCount: number;
  scorePercentage: number;
  timeSpentSeconds: number;
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: string;
  completedAt?: string;
  createdAt: string;
}

export interface GenerateQuizRequest {
  documentId: string;
  numQuestions: QuizQuestionCount;
  difficulty: QuizDifficulty;
  pageRange?: PageRangeConfig;
  targetExam?: string;
  customFocus?: string;
}

export interface SubmitQuizAttemptRequest {
  answers: QuizAnswerSubmission[];
  timeSpentSeconds: number;
}

export interface QuizListResponse {
  success: boolean;
  data: {
    quizzes: QuizItem[];
  };
}

export interface QuizDetailResponse {
  success: boolean;
  data: {
    quiz: QuizItem;
    answersIncluded?: boolean;
  };
}

export interface SubmitQuizAttemptResponse {
  success: boolean;
  message: string;
  data: {
    attempt: QuizAttemptItem;
    questions: QuizQuestionItem[];
  };
}

export interface QuizAttemptsResponse {
  success: boolean;
  data: {
    attempts: QuizAttemptItem[];
  };
}

