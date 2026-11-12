import { z } from 'zod';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
  preferredLanguage: z.enum(['English', 'Kannada']).optional(),
  targetExams: z
    .array(z.string().min(1))
    .min(1, 'Please select at least one target exam')
    .optional(),
  subjects: z
    .array(z.string().min(1))
    .min(1, 'Please select at least one study subject')
    .optional(),
  dailyStudyGoal: z
    .number({ invalid_type_error: 'Daily study goal must be a number' })
    .min(15, 'Daily goal must be at least 15 minutes')
    .max(480, 'Daily goal cannot exceed 8 hours (480 minutes)')
    .optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
