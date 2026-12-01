import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createConversationSchema = z.object({
  documentId: z.string().regex(objectIdRegex, 'Invalid document ID format'),
  title: z.string().trim().min(1, 'Title cannot be empty').max(200, 'Title cannot exceed 200 characters').optional(),
});

export const listConversationsQuerySchema = z.object({
  documentId: z.string().regex(objectIdRegex, 'Invalid document ID format').optional(),
});

export const sendTutorMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Question cannot be empty')
    .max(2000, 'Question cannot exceed 2000 characters'),
});

export const getConversationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  page: z.coerce.number().int().min(1).default(1),
});
