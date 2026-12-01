import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const pageRangeSchema = z
  .object({
    startPage: z.number().int().min(1).optional(),
    endPage: z.number().int().min(1).optional(),
    allPages: z.boolean().optional(),
  })
  .refine(
    (data) => {
      if (data.startPage && data.endPage) {
        return data.endPage >= data.startPage;
      }
      return true;
    },
    {
      message: 'End page must be greater than or equal to start page',
      path: ['endPage'],
    }
  );

export const generateNotesSchema = z.object({
  documentId: z.string().regex(objectIdRegex, 'Invalid document ID format'),
  noteType: z
    .enum(['short', 'detailed', 'chapter_wise', 'key_points', 'definitions'], {
      errorMap: () => ({
        message: 'Note type must be one of: short, detailed, chapter_wise, key_points, definitions',
      }),
    })
    .default('detailed'),
  pageRange: pageRangeSchema.optional(),
  targetExam: z.string().optional(),
  customFocus: z.string().max(200).optional(),
});

export const generateSummarySchema = z.object({
  documentId: z.string().regex(objectIdRegex, 'Invalid document ID format'),
  summaryType: z
    .enum(['short', 'detailed', 'key_takeaways', 'revision'], {
      errorMap: () => ({
        message: 'Summary type must be one of: short, detailed, key_takeaways, revision',
      }),
    })
    .default('short'),
  pageRange: pageRangeSchema.optional(),
  targetExam: z.string().optional(),
});

export const updateNoteSchema = z.object({
  title: z.string().min(1, 'Title cannot be empty').optional(),
  content: z.string().min(10, 'Content must have at least 10 characters').optional(),
  keyPoints: z.array(z.string()).optional(),
});

export const generateQuizSchema = z.object({
  documentId: z.string().regex(objectIdRegex, 'Invalid document ID format'),
  numQuestions: z
    .union([
      z.literal(5),
      z.literal(10),
      z.literal(15),
      z.literal(20),
      z.literal(25),
      z.literal(30),
    ])
    .default(10),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).default('medium'),
  testType: z.enum(['practice_quiz', 'mock_test']).default('practice_quiz'),
  durationMinutes: z
    .number()
    .int('Duration must be an integer')
    .min(1, 'Duration must be at least 1 minute')
    .max(300, 'Duration cannot exceed 300 minutes')
    .optional(),
  marksPerCorrect: z.number().min(0, 'Marks per correct cannot be negative').default(1),
  negativeMarksPerIncorrect: z
    .number()
    .min(0, 'Negative marks cannot be negative')
    .default(0),
  cutoffScore: z.number().min(0, 'Cutoff score cannot be negative').optional(),
  pageRange: pageRangeSchema.optional(),
  targetExam: z.string().trim().max(100).optional(),
  customFocus: z.string().trim().max(200).optional(),
});

export const startQuizAttemptSchema = z.object({
  submissionId: z.string().trim().min(1).max(128).optional(),
  displayOrder: z
    .object({
      questionIds: z.array(z.string()),
      optionOrders: z.record(z.array(z.number())).optional(),
    })
    .optional(),
});

export const patchAttemptProgressSchema = z.object({
  draftAnswers: z.array(
    z.object({
      questionIndex: z.number().int().min(0),
      questionId: z.string().trim().min(1),
      selectedOptionIndex: z.number().int().min(0).max(3).nullable().optional(),
      isMarkedForReview: z.boolean().optional().default(false),
    })
  ),
  revision: z.number().int().min(0),
  timeSpentSeconds: z.number().int().min(0).optional(),
  displayOrder: z
    .object({
      questionIds: z.array(z.string()),
      optionOrders: z.record(z.array(z.number())).optional(),
    })
    .optional(),
});

export const submitQuizAttemptSchema = z.object({
  submissionId: z.string().trim().min(1).max(128).optional(),
  answers: z.array(
    z.object({
      questionIndex: z.number().int().min(0),
      questionId: z.string().optional(),
      selectedOptionIndex: z.number().int().min(0).max(3),
    })
  ),
  timeSpentSeconds: z.number().int().min(0).optional().default(0),
  submissionReason: z.enum(['manual', 'time_expired']).default('manual'),
});

export const generateMindMapSchema = z.object({
  documentId: z.string().regex(objectIdRegex, 'Invalid document ID format'),
  mapType: z
    .enum(['chapter_wise', 'topic_wise', 'comprehensive'], {
      errorMap: () => ({
        message: 'Map type must be one of: chapter_wise, topic_wise, comprehensive',
      }),
    })
    .default('comprehensive'),
  pageRange: pageRangeSchema.optional(),
  targetExam: z.string().trim().max(100).optional(),
  customFocus: z.string().trim().max(200).optional(),
  maxDepth: z.number().int().min(1).max(5).optional().default(3),
});

export const updateMindMapSchema = z.object({
  title: z.string().min(1, 'Title cannot be empty').optional(),
  centralTheme: z.string().optional(),
});

export const generateFlashcardsSchema = z.object({
  documentId: z.string().regex(objectIdRegex, 'Invalid document ID format'),
  deckName: z.string().trim().min(3).max(150).optional(),
  cardCount: z.number().int().min(3).max(50).optional().default(10),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).optional().default('mixed'),
  chapter: z.string().trim().max(100).optional(),
  topic: z.string().trim().max(100).optional(),
  pageRange: pageRangeSchema.optional(),
  targetExam: z.string().trim().max(100).optional(),
  customFocus: z.string().trim().max(200).optional(),
});

export const reviewFlashcardSchema = z.object({
  submissionId: z.string().trim().min(1).max(128).optional(),
  rating: z.enum(['again', 'hard', 'good', 'easy'], {
    errorMap: () => ({
      message: 'Rating must be one of: again, hard, good, easy',
    }),
  }),
  reviewDurationSeconds: z.number().int().min(0).optional().default(0),
});

export const updateFlashcardSchema = z.object({
  frontQuestion: z.string().trim().min(5).max(500).optional(),
  backAnswer: z.string().trim().min(3).max(1000).optional(),
  explanation: z.string().trim().max(1500).optional(),
  isBookmarked: z.boolean().optional(),
});

