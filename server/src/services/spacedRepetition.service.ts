import {
  FlashcardRating,
  FlashcardState,
  IFlashcard,
} from '../models/NoteAndSummary.js';

export interface SM2Input {
  rating: FlashcardRating;
  repetition?: number;
  intervalDays?: number;
  easeFactor?: number;
  lapses?: number;
  state?: FlashcardState;
  reviewedAt?: Date;
}

export interface SM2ScheduleResult {
  repetition: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  state: FlashcardState;
  nextReviewDate: Date;
  ratingNumeric: number;
}

export class SpacedRepetitionService {
  public static readonly MIN_EASE_FACTOR = 1.3;
  public static readonly MAX_EASE_FACTOR = 3.0;
  public static readonly DEFAULT_EASE_FACTOR = 2.5;
  public static readonly MIN_INTERVAL_DAYS = 1;
  public static readonly MAX_INTERVAL_DAYS = 365; // 1 year cap

  /**
   * Map semantic string rating to SM-2 numeric grade (1 to 4)
   */
  public static getNumericRating(rating: FlashcardRating): number {
    switch (rating) {
      case 'again':
        return 1;
      case 'hard':
        return 2;
      case 'good':
        return 3;
      case 'easy':
        return 4;
      default:
        throw new Error(`Unsupported flashcard rating: ${rating}`);
    }
  }

  /**
   * Helper to round numbers to 2 decimal places avoiding floating-point inaccuracies
   */
  private static roundToTwoDecimals(num: number): number {
    return Math.round((num + Number.EPSILON) * 100) / 100;
  }

  /**
   * Calculate SM-2 spaced repetition schedule based on student's recall grade.
   * Deterministic, UTC-grounded, and testable.
   */
  public static calculateSM2ReviewSchedule(input: SM2Input): SM2ScheduleResult {
    const {
      rating,
      repetition = 0,
      intervalDays = 1,
      easeFactor = this.DEFAULT_EASE_FACTOR,
      lapses = 0,
      state = 'new',
      reviewedAt = new Date(),
    } = input;

    const ratingNumeric = this.getNumericRating(rating);
    let newRepetition = repetition;
    let newInterval = intervalDays;
    let newEaseFactor = easeFactor;
    let newLapses = lapses;
    let newState: FlashcardState = state;

    switch (rating) {
      case 'again': {
        // Complete blackout / failed recall
        newRepetition = 0;
        newInterval = 1;
        newLapses = lapses + 1;
        newEaseFactor = Math.max(
          this.MIN_EASE_FACTOR,
          this.roundToTwoDecimals(easeFactor - 0.2)
        );
        newState = 'relearning';
        break;
      }

      case 'hard': {
        // Difficult recall with hesitation
        newRepetition = repetition + 1;
        newEaseFactor = Math.max(
          this.MIN_EASE_FACTOR,
          this.roundToTwoDecimals(easeFactor - 0.15)
        );

        if (repetition === 0) {
          // New card rated hard
          newInterval = 1;
        } else if (repetition === 1) {
          newInterval = 2;
        } else {
          // Conservative 1.2 multiplier
          newInterval = Math.max(
            intervalDays + 1,
            Math.round(intervalDays * 1.2)
          );
        }

        newState = newRepetition >= 2 ? 'review' : 'learning';
        break;
      }

      case 'good': {
        // Standard successful recall
        newRepetition = repetition + 1;
        newEaseFactor = easeFactor; // Preserved unchanged

        if (repetition === 0) {
          newInterval = 1;
        } else if (repetition === 1) {
          // Standard SM-2 2nd review interval
          newInterval = 6;
        } else {
          // Multiply interval by current ease factor
          newInterval = Math.max(
            intervalDays + 1,
            Math.round(intervalDays * easeFactor)
          );
        }

        newState = newRepetition >= 2 ? 'review' : 'learning';
        break;
      }

      case 'easy': {
        // Instant, effortless recall
        newRepetition = repetition + 1;
        newEaseFactor = Math.min(
          this.MAX_EASE_FACTOR,
          this.roundToTwoDecimals(easeFactor + 0.15)
        );

        if (repetition === 0) {
          newInterval = 4;
        } else if (repetition === 1) {
          newInterval = 10;
        } else {
          // Bonus multiplier (EF * 1.3)
          newInterval = Math.max(
            intervalDays + 2,
            Math.round(intervalDays * easeFactor * 1.3)
          );
        }

        newState = 'review';
        break;
      }
    }

    // Enforce interval bounds
    newInterval = Math.max(
      this.MIN_INTERVAL_DAYS,
      Math.min(this.MAX_INTERVAL_DAYS, newInterval)
    );

    // Compute deterministic UTC nextReviewDate
    const reviewedTime = reviewedAt.getTime();
    const nextReviewDate = new Date(reviewedTime + newInterval * 86400000);

    return {
      repetition: newRepetition,
      intervalDays: newInterval,
      easeFactor: newEaseFactor,
      lapses: newLapses,
      state: newState,
      nextReviewDate,
      ratingNumeric,
    };
  }
}
