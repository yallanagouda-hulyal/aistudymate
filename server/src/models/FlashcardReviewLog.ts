import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';
import { FlashcardRating, FlashcardState } from './NoteAndSummary.js';

export interface IFlashcardReviewLog extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  flashcardId: mongoose.Types.ObjectId;
  submissionId?: string;
  rating: FlashcardRating;
  ratingNumeric: number; // 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
  previousState: FlashcardState;
  resultingState: FlashcardState;
  previousInterval: number;
  resultingInterval: number;
  previousEaseFactor: number;
  resultingEaseFactor: number;
  reviewDurationSeconds: number;
  reviewedAt: Date;
  nextReviewDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const flashcardReviewLogSchema = new Schema<IFlashcardReviewLog>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
      alias: 'userId',
    },
    flashcardId: {
      type: Schema.Types.ObjectId,
      ref: 'Flashcard',
      required: true,
      index: true,
    },
    submissionId: {
      type: String,
      trim: true,
    },
    rating: {
      type: String,
      enum: ['again', 'hard', 'good', 'easy'],
      required: true,
    },
    ratingNumeric: {
      type: Number,
      enum: [1, 2, 3, 4],
      required: true,
    },
    previousState: {
      type: String,
      enum: ['new', 'learning', 'review', 'relearning'],
      required: true,
    },
    resultingState: {
      type: String,
      enum: ['new', 'learning', 'review', 'relearning'],
      required: true,
    },
    previousInterval: {
      type: Number,
      required: true,
    },
    resultingInterval: {
      type: Number,
      required: true,
    },
    previousEaseFactor: {
      type: Number,
      required: true,
    },
    resultingEaseFactor: {
      type: Number,
      required: true,
    },
    reviewDurationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    reviewedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    nextReviewDate: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

// Indexes
// Prevent duplicate reviews on submission retry
flashcardReviewLogSchema.index(
  { studentId: 1, submissionId: 1 },
  {
    unique: true,
    partialFilterExpression: { submissionId: { $type: 'string' } },
  }
);
flashcardReviewLogSchema.index({ studentId: 1, reviewedAt: -1 });
flashcardReviewLogSchema.index({ studentId: 1, flashcardId: 1, reviewedAt: -1 });

export const FlashcardReviewLog = mongoose.model<IFlashcardReviewLog>(
  'FlashcardReviewLog',
  flashcardReviewLogSchema
);
