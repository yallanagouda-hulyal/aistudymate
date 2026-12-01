import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export type QuizDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';
export type QuizQuestionCount = 5 | 10 | 15 | 20 | 25 | 30;
export type QuizTestType = 'practice_quiz' | 'mock_test';
export type QuizSubmissionReason = 'manual' | 'time_expired';

export interface IQuizQuestion {
  questionId: string;
  questionText: string;
  options: string[]; // exactly 4 options
  correctOptionIndex: number; // 0, 1, 2, or 3 (server-side only until submitted)
  explanation: string;
  sourcePageNumber: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface IQuiz extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId; // alias for studentId
  documentId?: mongoose.Types.ObjectId | null;
  sourceJobId?: mongoose.Types.ObjectId;
  title: string;
  numQuestions: number;
  difficulty: QuizDifficulty;
  testType: QuizTestType;
  durationMinutes?: number;
  marksPerCorrect: number;
  negativeMarksPerIncorrect: number;
  cutoffScore?: number;
  targetExam: string;
  customFocus?: string;
  pageRange: {
    allPages?: boolean;
    startPage?: number;
    endPage?: number;
  };
  questions: IQuizQuestion[];
  totalAttemptsCount: number;
  highestScore: number;
  createdAt: Date;
  updatedAt: Date;
}

const quizQuestionSchema = new Schema<IQuizQuestion>(
  {
    questionId: {
      type: String,
      required: true,
      default: () => new mongoose.Types.ObjectId().toString(),
    },
    questionText: { type: String, required: true, trim: true },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (v: string[]) => Array.isArray(v) && v.length === 4,
        message: 'Each question must have exactly four options.',
      },
    },
    correctOptionIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
    },
    explanation: { type: String, required: true, trim: true },
    sourcePageNumber: { type: Number, required: true, min: 1 },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
  },
  { _id: false }
);

const quizSchema = new Schema<IQuiz>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
      alias: 'userId',
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
      index: true,
    },
    sourceJobId: {
      type: Schema.Types.ObjectId,
      ref: 'AIJob',
      default: null,
    },
    title: { type: String, required: true, trim: true },
    numQuestions: {
      type: Number,
      required: true,
      enum: [5, 10, 15, 20, 25, 30],
      default: 10,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'mixed'],
      default: 'medium',
    },
    testType: {
      type: String,
      enum: ['practice_quiz', 'mock_test'],
      default: 'practice_quiz',
      index: true,
    },
    durationMinutes: {
      type: Number,
      min: 1,
      max: 300,
      default: null,
    },
    marksPerCorrect: {
      type: Number,
      min: 0,
      default: 1,
    },
    negativeMarksPerIncorrect: {
      type: Number,
      min: 0,
      default: 0,
    },
    cutoffScore: {
      type: Number,
      min: 0,
      default: null,
    },
    targetExam: { type: String, default: 'ssc', index: true },
    customFocus: { type: String, trim: true },
    pageRange: {
      allPages: { type: Boolean, default: true },
      startPage: { type: Number, default: 1 },
      endPage: { type: Number, default: 1 },
    },
    questions: {
      type: [quizQuestionSchema],
      required: true,
      validate: {
        validator: (q: IQuizQuestion[]) => Array.isArray(q) && q.length > 0,
        message: 'A quiz must contain at least one question.',
      },
    },
    totalAttemptsCount: { type: Number, default: 0 },
    highestScore: { type: Number, default: 0 },
  },
  { timestamps: true }
);

quizSchema.index({ studentId: 1, createdAt: -1 });
quizSchema.index({ studentId: 1, documentId: 1 });
quizSchema.index(
  { sourceJobId: 1 },
  { unique: true, partialFilterExpression: { sourceJobId: { $type: 'objectId' } } }
);

export const Quiz = (mongoose.models.Quiz as mongoose.Model<IQuiz>) || mongoose.model<IQuiz>('Quiz', quizSchema);

export interface IQuizAnswerSubmission {
  questionIndex: number;
  questionId?: string;
  selectedOptionIndex: number; // 0, 1, 2, 3
  isCorrect?: boolean;
}

export interface IQuizDraftAnswer {
  questionIndex: number;
  questionId: string;
  selectedOptionIndex?: number | null;
  isMarkedForReview?: boolean;
  savedAt?: Date;
}

export interface IQuizDisplayOrder {
  questionIds: string[];
  optionOrders?: Record<string, number[]>;
}

export interface IQuizAttempt extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  quizId: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId | null;
  submissionKey?: string;
  answers: IQuizAnswerSubmission[];
  draftAnswers?: IQuizDraftAnswer[];
  draftRevision?: number;
  lastSavedAt?: Date;
  displayOrder?: IQuizDisplayOrder;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unansweredCount: number;
  totalMarks: number;
  marksObtained: number; // gross marks before deductions
  negativeMarksDeducted: number;
  netScore: number;
  isQualifiedCutoff?: boolean | null;
  scorePercentage: number;
  timeSpentSeconds: number;
  submissionReason: QuizSubmissionReason;
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const quizAttemptSchema = new Schema<IQuizAttempt>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
      alias: 'userId',
    },
    quizId: {
      type: Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
      index: true,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
      index: true,
    },
    submissionKey: {
      type: String,
      trim: true,
    },
    answers: [
      {
        questionIndex: { type: Number, required: true },
        questionId: { type: String },
        selectedOptionIndex: { type: Number, required: true },
        isCorrect: { type: Boolean, default: false },
      },
    ],
    draftAnswers: [
      {
        questionIndex: { type: Number, required: true },
        questionId: { type: String, required: true },
        selectedOptionIndex: { type: Number, default: null },
        isMarkedForReview: { type: Boolean, default: false },
        savedAt: { type: Date, default: Date.now },
      },
    ],
    draftRevision: { type: Number, default: 0 },
    lastSavedAt: { type: Date },
    displayOrder: {
      questionIds: { type: [String], default: undefined },
      optionOrders: { type: Schema.Types.Mixed, default: undefined },
    },
    totalQuestions: { type: Number, required: true },
    correctAnswers: { type: Number, default: 0 },
    incorrectAnswers: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    marksObtained: { type: Number, default: 0 },
    negativeMarksDeducted: { type: Number, default: 0 },
    netScore: { type: Number, default: 0 },
    isQualifiedCutoff: { type: Boolean, default: null },
    scorePercentage: { type: Number, default: 0 },
    timeSpentSeconds: { type: Number, default: 0 },
    submissionReason: {
      type: String,
      enum: ['manual', 'time_expired'],
      default: 'manual',
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'abandoned'],
      default: 'completed',
      index: true,
    },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

quizAttemptSchema.index({ studentId: 1, quizId: 1, createdAt: -1 });
quizAttemptSchema.index(
  { studentId: 1, quizId: 1, submissionKey: 1 },
  { unique: true, partialFilterExpression: { submissionKey: { $type: 'string' } } }
);

export const QuizAttempt =
  (mongoose.models.QuizAttempt as mongoose.Model<IQuizAttempt>) ||
  mongoose.model<IQuizAttempt>('QuizAttempt', quizAttemptSchema);
