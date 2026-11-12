import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export type JobType = 'QUIZ' | 'NOTES' | 'SUMMARY' | 'MINDMAP' | 'FLASHCARDS' | 'TUTOR';
export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface IGenerationJob extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  jobType: JobType;
  status: JobStatus;
  progressPercentage: number;
  documentId?: mongoose.Types.ObjectId;
  targetExam: string;
  language: 'en' | 'kn';
  parameters: Record<string, unknown>; // e.g. questionCount, difficulty, noteType, etc.
  resultId?: mongoose.Types.ObjectId; // id of generated Quiz, Note, Summary, etc.
  resultSummary?: Record<string, unknown>;
  errorMessage?: string;
  retryCount: number;
  maxRetries: number;
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const generationJobSchema = new Schema<IGenerationJob>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    jobType: {
      type: String,
      enum: ['QUIZ', 'NOTES', 'SUMMARY', 'MINDMAP', 'FLASHCARDS', 'TUTOR'],
      required: true,
      index: true,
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
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      index: true,
    },
    targetExam: {
      type: String,
      default: 'ssc',
    },
    language: {
      type: String,
      enum: ['en', 'kn'],
      default: 'en',
    },
    parameters: {
      type: Schema.Types.Mixed,
      default: {},
    },
    resultId: {
      type: Schema.Types.ObjectId,
    },
    resultSummary: {
      type: Schema.Types.Mixed,
    },
    errorMessage: {
      type: String,
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    maxRetries: {
      type: Number,
      default: 3,
    },
    tokenUsage: {
      promptTokens: { type: Number, default: 0 },
      completionTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

generationJobSchema.index({ userId: 1, status: 1, createdAt: -1 });

export const GenerationJob = mongoose.model<IGenerationJob>('GenerationJob', generationJobSchema);
