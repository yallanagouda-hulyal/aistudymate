export type NoteType =
  | 'detailed'
  | 'short'
  | 'chapter_wise'
  | 'key_points'
  | 'definitions';

export type SummaryType = 'short' | 'detailed' | 'key_takeaways' | 'revision';

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type QuizDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';
export type QuizQuestionCount = 5 | 10 | 15 | 20 | 25 | 30;
export type QuizTestType = 'practice_quiz' | 'mock_test';
export type QuizSubmissionReason = 'manual' | 'time_expired';

export interface PageRangeConfig {
  startPage?: number;
  endPage?: number;
  allPages?: boolean;
}

export interface AIJob {
  _id: string;
  studentId: string;
  documentId: string;
  jobType: 'notes' | 'summary' | 'quiz' | 'mindmap' | 'flashcards';
  configuration: {
    noteType?: NoteType;
    summaryType?: SummaryType;
    numQuestions?: QuizQuestionCount;
    difficulty?: QuizDifficulty;
    mindMapType?: MindMapType;
    maxDepth?: number;
    deckName?: string;
    cardCount?: number;
    chapter?: string;
    topic?: string;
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
  testType?: QuizTestType;
  durationMinutes?: number;
  marksPerCorrect?: number;
  negativeMarksPerIncorrect?: number;
  cutoffScore?: number;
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

export interface QuizDraftAnswerItem {
  questionIndex: number;
  questionId: string;
  selectedOptionIndex?: number | null;
  isMarkedForReview?: boolean;
  savedAt?: string;
}

export interface QuizDisplayOrder {
  questionIds: string[];
  optionOrders?: Record<string, number[]>;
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
  draftAnswers?: QuizDraftAnswerItem[];
  draftRevision?: number;
  lastSavedAt?: string;
  displayOrder?: QuizDisplayOrder;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredCount: number;
  totalMarks?: number;
  marksObtained?: number;
  negativeMarksDeducted?: number;
  netScore?: number;
  isQualifiedCutoff?: boolean | null;
  scorePercentage: number;
  timeSpentSeconds: number;
  submissionReason?: QuizSubmissionReason;
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: string;
  completedAt?: string;
  createdAt: string;
}

export interface GenerateQuizRequest {
  documentId: string;
  numQuestions: QuizQuestionCount;
  difficulty: QuizDifficulty;
  testType?: QuizTestType;
  durationMinutes?: number;
  marksPerCorrect?: number;
  negativeMarksPerIncorrect?: number;
  cutoffScore?: number;
  pageRange?: PageRangeConfig;
  targetExam?: string;
  customFocus?: string;
}

export interface SubmitQuizAttemptRequest {
  submissionId?: string;
  answers: QuizAnswerSubmission[];
  timeSpentSeconds: number;
  submissionReason?: QuizSubmissionReason;
}

export interface StartQuizAttemptRequest {
  submissionId?: string;
  displayOrder?: QuizDisplayOrder;
}

export interface StartQuizAttemptResponse {
  success: boolean;
  message: string;
  data: {
    attemptId?: string;
    submissionId?: string;
    startedAt: string;
    deadline: string | null;
    durationMinutes: number;
    remainingSeconds: number;
    testType: QuizTestType;
    isResumed: boolean;
    draftAnswers?: QuizDraftAnswerItem[];
    draftRevision?: number;
    lastSavedAt?: string;
    displayOrder?: QuizDisplayOrder;
  };
}

export interface ActiveQuizAttemptResponse {
  success: boolean;
  data: {
    activeAttempt: {
      attemptId: string;
      submissionId?: string;
      startedAt: string;
      deadline: string;
      durationMinutes: number;
      remainingSeconds: number;
      testType: QuizTestType;
      draftAnswers?: QuizDraftAnswerItem[];
      draftRevision?: number;
      lastSavedAt?: string;
      displayOrder?: QuizDisplayOrder;
    } | null;
  };
}

export interface PatchAttemptProgressRequest {
  draftAnswers: Array<{
    questionIndex: number;
    questionId: string;
    selectedOptionIndex?: number | null;
    isMarkedForReview?: boolean;
  }>;
  revision: number;
  timeSpentSeconds?: number;
  displayOrder?: QuizDisplayOrder;
}

export interface PatchAttemptProgressResponse {
  success: boolean;
  message: string;
  data: {
    attemptId: string;
    revision: number;
    lastSavedAt: string;
    savedAnswersCount?: number;
    ignored?: boolean;
  };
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

// Feature 3: AI Mind Maps Frontend Types
export type MindMapType = 'chapter_wise' | 'topic_wise' | 'comprehensive';

export interface MindMapNode {
  id: string;
  label: string;
  category?: string;
  details?: string;
  parentId?: string | null;
  level?: number;
  pageReferences?: number[];
}

export interface MindMapEdge {
  from: string;
  to: string;
  relationship?: string;
}

export interface MindMapItem {
  _id: string;
  studentId: string;
  documentId?: {
    _id: string;
    originalFileName: string;
    pageCount: number;
  } | string | null;
  sourceJobId?: string;
  title: string;
  centralTheme: string;
  mapType: MindMapType;
  examCode: string;
  language: 'en';
  rootNodeId: string;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  sourcePageReferences: number[];
  createdAt: string;
  updatedAt: string;
}

export interface GenerateMindMapRequest {
  documentId: string;
  mapType: MindMapType;
  pageRange?: PageRangeConfig;
  targetExam?: string;
  customFocus?: string;
  maxDepth?: number;
}

export interface MindMapListResponse {
  success: boolean;
  data: {
    mindMaps: MindMapItem[];
  };
}

export interface MindMapDetailResponse {
  success: boolean;
  data: {
    mindMap: MindMapItem;
  };
}

// =========================================================================
// FEATURE 4: AI FLASHCARDS TYPES
// =========================================================================

export type FlashcardDifficulty = 'easy' | 'medium' | 'hard';
export type FlashcardState = 'new' | 'learning' | 'review' | 'relearning';
export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardItem {
  _id: string;
  studentId: string;
  documentId?: {
    _id: string;
    originalFileName: string;
    pageCount: number;
  } | string | null;
  sourceJobId?: string | null;
  deckName: string;
  chapter?: string;
  topic?: string;
  frontQuestion: string;
  backAnswer: string;
  question?: string;
  answer?: string;
  explanation?: string;
  language: 'en';
  difficulty: FlashcardDifficulty;
  pageReferences: number[];
  sourcePageReferences: number[];
  intervalDays: number;
  interval?: number;
  easeFactor: number;
  repetition: number;
  reviewCount: number;
  lapses: number;
  state: FlashcardState;
  nextReviewDate: string;
  lastReviewedAt?: string;
  lastRating?: FlashcardRating | null;
  isBookmarked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FlashcardDeckSummary {
  _id: string;
  deckName: string;
  documentId?: string | null;
  chapter?: string;
  totalCards: number;
  dueCards: number;
  newCards: number;
  learningCards: number;
  reviewCards: number;
  lastReviewedAt?: string | null;
  createdAt: string;
}

export interface FlashcardReviewLogItem {
  _id: string;
  studentId: string;
  flashcardId: string;
  submissionId?: string;
  rating: FlashcardRating;
  ratingNumeric: number;
  previousState: FlashcardState;
  resultingState: FlashcardState;
  previousInterval: number;
  resultingInterval: number;
  previousEaseFactor: number;
  resultingEaseFactor: number;
  reviewDurationSeconds: number;
  reviewedAt: string;
  nextReviewDate: string;
  createdAt: string;
}

export interface GenerateFlashcardsRequest {
  documentId: string;
  deckName?: string;
  cardCount?: number;
  difficulty?: 'easy' | 'medium' | 'hard' | 'mixed';
  chapter?: string;
  topic?: string;
  pageRange?: PageRangeConfig;
  targetExam?: string;
  customFocus?: string;
}

export interface ReviewFlashcardRequest {
  submissionId?: string;
  rating: FlashcardRating;
  reviewDurationSeconds?: number;
}

export interface ReviewFlashcardResponse {
  success: boolean;
  message: string;
  data: {
    flashcard: FlashcardItem;
    reviewLog: FlashcardReviewLogItem;
    isDuplicate: boolean;
  };
}

export interface FlashcardsListResponse {
  success: boolean;
  data: {
    flashcards: FlashcardItem[];
  };
}

export interface FlashcardDecksResponse {
  success: boolean;
  data: {
    decks: FlashcardDeckSummary[];
  };
}

export interface DueFlashcardsResponse {
  success: boolean;
  data: {
    dueCards: FlashcardItem[];
    count: number;
  };
}

export interface FlashcardHistoryResponse {
  success: boolean;
  data: {
    history: FlashcardReviewLogItem[];
  };
}

export interface FlashcardDetailResponse {
  success: boolean;
  data: {
    flashcard: FlashcardItem;
  };
}

