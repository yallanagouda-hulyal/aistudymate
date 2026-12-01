import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';
import { MindMapType } from './NoteAndSummary.js';

export type AIJobType = 'notes' | 'summary' | 'quiz' | 'mindmap' | 'flashcards';
export type AIJobStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type AIErrorCategory = 'retryable' | 'permanent';

export interface IAIJobConfiguration {
  noteType?: 'short' | 'detailed' | 'chapter_wise' | 'key_points' | 'definitions';
  summaryType?: 'short' | 'detailed' | 'key_takeaways' | 'revision';
  numQuestions?: 5 | 10 | 15 | 20 | 25 | 30;
  difficulty?: 'easy' | 'medium' | 'hard' | 'mixed';
  testType?: 'practice_quiz' | 'mock_test';
  durationMinutes?: number;
  marksPerCorrect?: number;
  negativeMarksPerIncorrect?: number;
  cutoffScore?: number;
  mindMapType?: MindMapType;
  maxDepth?: number;
  deckName?: string;
  cardCount?: number;
  chapter?: string;
  topic?: string;
  pageRange?: {
    startPage?: number;
    endPage?: number;
    allPages?: boolean;
  };
  targetExam?: string;
  customFocus?: string;
  [key: string]: unknown;
}

export interface IAIJob extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId; // alias for compatibility
  documentId: mongoose.Types.ObjectId;
  jobType: AIJobType;
  configuration: IAIJobConfiguration;
  status: AIJobStatus;
  progressPercentage: number;
  resultId?: mongoose.Types.ObjectId | null;
  errorMessage?: string | null;
  lastErrorCategory?: AIErrorCategory | null;
  attempts: number;
  maxAttempts: number;
  claimedBy?: string | null;
  claimToken?: string | null;
  claimedAt?: Date | null;
  processingStartedAt?: Date | null;
  leaseExpiresAt?: Date | null;
  nextRetryAt?: Date | null;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCost: number; // in USD
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const aiJobSchema = new Schema<IAIJob>(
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
      required: true,
      index: true,
    },
    jobType: {
      type: String,
      enum: ['notes', 'summary', 'quiz', 'mindmap', 'flashcards'],
      required: true,
      index: true,
    },
    configuration: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    progressPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    resultId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    lastErrorCategory: {
      type: String,
      enum: ['retryable', 'permanent', null],
      default: null,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
    },
    claimedBy: {
      type: String,
      default: null,
    },
    claimToken: {
      type: String,
      default: null,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    processingStartedAt: {
      type: Date,
      default: null,
    },
    leaseExpiresAt: {
      type: Date,
      default: null,
    },
    nextRetryAt: {
      type: Date,
      default: null,
    },
    estimatedInputTokens: {
      type: Number,
      default: 0,
    },
    estimatedOutputTokens: {
      type: Number,
      default: 0,
    },
    estimatedCost: {
      type: Number,
      default: 0,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

aiJobSchema.index({ studentId: 1, createdAt: -1 });
aiJobSchema.index({ status: 1, createdAt: 1 });
aiJobSchema.index({ status: 1, nextRetryAt: 1, createdAt: 1 });
aiJobSchema.index({ status: 1, leaseExpiresAt: 1 });
aiJobSchema.index({ studentId: 1, documentId: 1, jobType: 1, status: 1 });

export const AIJob = mongoose.model<IAIJob>('AIJob', aiJobSchema);
