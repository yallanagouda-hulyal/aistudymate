import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Full name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters long')
    .max(100, 'Name cannot exceed 100 characters'),
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters long')
    .max(100, 'Password cannot exceed 100 characters'),
  preferredLanguage: z.enum(['English', 'Kannada']).default('English'),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password cannot be empty'),
});

export const onboardingSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').optional(),
  preferredLanguage: z.enum(['English', 'Kannada']),
  targetExams: z
    .array(z.string().min(1))
    .min(1, 'Please select at least one target examination'),
  subjects: z
    .array(z.string().min(1))
    .min(1, 'Please select at least one study subject'),
  dailyStudyGoal: z
    .number({ invalid_type_error: 'Daily study goal must be a number' })
    .min(15, 'Daily goal must be at least 15 minutes')
    .max(480, 'Daily goal cannot exceed 8 hours (480 minutes)'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
