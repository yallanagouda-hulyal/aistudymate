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
    .union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)])
    .default(10),
  difficulty: z.enum(['easy', 'medium', 'hard', 'mixed']).default('medium'),
  pageRange: pageRangeSchema.optional(),
  targetExam: z.string().trim().max(100).optional(),
  customFocus: z.string().trim().max(200).optional(),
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
});

