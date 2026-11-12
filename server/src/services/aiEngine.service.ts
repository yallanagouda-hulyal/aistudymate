import OpenAI from 'openai';
import { z } from 'zod';
import { env } from '../config/env.js';

// Central OpenAI Client - initialized safely with API key
let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    if (!env.OPENAI_API_KEY) {
      console.warn('⚠️ OPENAI_API_KEY is not set. Mock/stub AI responses will be used if triggered.');
    }
    openaiClient = new OpenAI({
      apiKey: env.OPENAI_API_KEY || 'dummy_key_dev',
    });
  }
  return openaiClient;
}

// ==========================================
// Zod Schemas for Structured AI Generation
// ==========================================

export const QuizQuestionItemSchema = z.object({
  questionText: z.string().min(5),
  options: z.array(z.string().min(1)).length(4),
  correctOptionIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(10),
  sourcePageNumber: z.number().int().optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

export const QuizGenerationOutputSchema = z.object({
  examContext: z.string().optional(),
  language: z.enum(['en', 'kn']),
  questions: z.array(QuizQuestionItemSchema),
});

export const NoteGenerationOutputSchema = z.object({
  title: z.string(),
  contentMarkdown: z.string(),
  keyPoints: z.array(z.string()),
  definitions: z.array(
    z.object({
      term: z.string(),
      explanation: z.string(),
    })
  ),
  formulas: z.array(
    z.object({
      name: z.string(),
      formula: z.string(),
      context: z.string().optional(),
    })
  ),
  sourcePageReferences: z.array(z.number()),
});

export const SummaryGenerationOutputSchema = z.object({
  title: z.string(),
  summaryText: z.string(),
  keyTakeaways: z.array(z.string()),
  sourcePageReferences: z.array(z.number()),
});

export const FlashcardItemSchema = z.object({
  frontQuestion: z.string(),
  backAnswer: z.string(),
  explanation: z.string().optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

export const FlashcardGenerationOutputSchema = z.object({
  deckName: z.string(),
  flashcards: z.array(FlashcardItemSchema),
});

export const MindMapOutputSchema = z.object({
  title: z.string(),
  nodes: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      category: z.string().optional(),
      details: z.string().optional(),
    })
  ),
  edges: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      relationship: z.string().optional(),
    })
  ),
});

export class AIEngineService {
  /**
   * Shared Generator for Practice Quizzes
   */
  public static async generateQuizFromSource(params: {
    sourceContent: string;
    targetExam: string;
    language: 'en' | 'kn';
    questionCount: number;
    difficulty: 'easy' | 'medium' | 'hard';
  }): Promise<z.infer<typeof QuizGenerationOutputSchema>> {
    const client = getOpenAIClient();

    const systemPrompt = `You are a senior exam paper setter for Indian competitive exams (${params.targetExam.toUpperCase()}).
Your task is to generate high-quality, syllabus-aligned multiple choice questions (MCQs) strictly grounded in the provided source text.
Guidelines:
- Output language: ${params.language === 'kn' ? 'Kannada (ಕನ್ನಡ) with correct regional exam terminology' : 'English'}.
- Generate exactly ${params.questionCount} questions.
- Target difficulty: ${params.difficulty}.
- Every question must have exactly 4 plausible options.
- Zero hallucinations: Ground facts strictly on the provided text.
- Include an in-depth explanation and note which page number contains the concept.
- Output MUST be valid JSON adhering to the specified schema.`;

    const userPrompt = `Source Document Content:\n${params.sourceContent.substring(0, 14000)}\n\nGenerate ${params.questionCount} MCQs in JSON format.`;

    // If no real API key is configured in dev, provide a verified fallback fixture
    if (!env.OPENAI_API_KEY || env.OPENAI_API_KEY === 'dummy_key_dev') {
      return this.getMockQuizOutput(params);
    }

    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
    });

    const rawContent = response.choices[0].message.content || '{}';
    const parsed = JSON.parse(rawContent);

    // Strict validation with Zod
    return QuizGenerationOutputSchema.parse(parsed);
  }

  /**
   * Shared Generator for Structured Notes
   */
  public static async generateNotesFromSource(params: {
    sourceContent: string;
    targetExam: string;
    language: 'en' | 'kn';
    noteType: 'detailed' | 'short' | 'chapter_wise' | 'formulas_and_definitions';
  }): Promise<z.infer<typeof NoteGenerationOutputSchema>> {
    const client = getOpenAIClient();

    const systemPrompt = `You are an expert Indian competitive exam educator.
Create clear, highly structured revision notes from the provided text for ${params.targetExam.toUpperCase()} aspirants.
Output language: ${params.language === 'kn' ? 'Kannada (ಕನ್ನಡ)' : 'English'}.
Format notes into markdown with key takeaways, definitions, and essential formulas.
Output must be structured JSON.`;

    if (!env.OPENAI_API_KEY || env.OPENAI_API_KEY === 'dummy_key_dev') {
      return this.getMockNotesOutput(params);
    }

    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: params.sourceContent.substring(0, 14000) },
      ],
      temperature: 0.2,
    });

    const rawContent = response.choices[0].message.content || '{}';
    return NoteGenerationOutputSchema.parse(JSON.parse(rawContent));
  }

  /**
   * Shared Generator for Summaries
   */
  public static async generateSummaryFromSource(params: {
    sourceContent: string;
    language: 'en' | 'kn';
    summaryType: 'chapter' | 'topic' | 'quick_revision';
  }): Promise<z.infer<typeof SummaryGenerationOutputSchema>> {
    if (!env.OPENAI_API_KEY || env.OPENAI_API_KEY === 'dummy_key_dev') {
      return {
        title: 'Summary of Uploaded Study Notes',
        summaryText:
          params.language === 'kn'
            ? 'ಈ ದಾಖಲೆಯು ಸಾಮಾನ್ಯ ವಿಜ್ಞಾನ ಮತ್ತು ಭೌತಶಾಸ್ತ್ರದ ಪ್ರಮುಖ ನಿಯಮಗಳನ್ನು ಒಳಗೊಂಡಿದೆ. ಪರೀಕ್ಷೆಗೆ ಇದು ಅತ್ಯಂತ ಉಪಯುಕ್ತವಾಗಿದೆ.'
            : 'This document comprehensively covers fundamental laws of physics, motion, and energy with high relevance to competitive examinations.',
        keyTakeaways: [
          params.language === 'kn' ? 'ನ್ಯೂಟನ್‌ನ ಮೂರು ಚಲನೆಯ ನಿಯಮಗಳು' : "Newton's Three Laws of Motion",
          params.language === 'kn' ? 'ಶಕ್ತಿ ಸಂರಕ್ಷಣಾ ನಿಯಮ' : 'Conservation of Energy Principles',
          params.language === 'kn' ? 'ಘರ್ಷಣೆ ಮತ್ತು ಅದರ ಪ್ರಭಾವ' : 'Friction and Acceleration in Motion',
        ],
        sourcePageReferences: [1, 2, 3],
      };
    }

    const client = getOpenAIClient();
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `Generate an accurate study summary in ${params.language === 'kn' ? 'Kannada' : 'English'} JSON format.`,
        },
        { role: 'user', content: params.sourceContent.substring(0, 14000) },
      ],
      temperature: 0.2,
    });

    return SummaryGenerationOutputSchema.parse(JSON.parse(response.choices[0].message.content || '{}'));
  }

  // ==========================================
  // Development Mock/Fallback Generators
  // ==========================================

  private static getMockQuizOutput(params: {
    targetExam: string;
    language: 'en' | 'kn';
    questionCount: number;
    difficulty: string;
  }): z.infer<typeof QuizGenerationOutputSchema> {
    const isKn = params.language === 'kn';
    const questions = [
      {
        questionText: isKn
          ? 'ನ್ಯೂಟನ್‌ನ ಎರಡನೇ ಚಲನೆಯ ನಿಯಮದ ಪ್ರಕಾರ ಬಲವು ಯಾವುದಕ್ಕೆ ಸಮಾನವಾಗಿರುತ್ತದೆ?'
          : "According to Newton's Second Law of Motion, force is equal to:",
        options: isKn
          ? ['ದ್ರವ್ಯರಾಶಿ × ವೇಗೋತ್ಕರ್ಷ (m × a)', 'ವೇಗ ÷ ಕಾಲ', 'ದ್ರವ್ಯರಾಶಿ ÷ ಪರಿಮಾಣ', 'ಕೆಲಸ × ದೂರ']
          : ['Mass × Acceleration (m × a)', 'Velocity ÷ Time', 'Mass ÷ Volume', 'Work × Distance'],
        correctOptionIndex: 0,
        explanation: isKn
          ? 'ಬಲ (Force) = ದ್ರವ್ಯರಾಶಿ (Mass) × ವೇಗೋತ್ಕರ್ಷ (Acceleration). ಇದು ನ್ಯೂಟನ್‌ನ ಎರಡನೇ ನಿಯಮವಾಗಿದೆ.'
          : 'Force is the product of mass and acceleration (F = ma), foundational for mechanics questions in SSC & RRB.',
        sourcePageNumber: 2,
        difficulty: 'medium' as const,
      },
      {
        questionText: isKn
          ? 'ಬೆಳಕಿನ ವೇಗವು ಕೆಳಗಿನ ಯಾವ ಮಾಧ್ಯಮದಲ್ಲಿ ಗರಿಷ್ಠವಾಗಿರುತ್ತದೆ?'
          : 'In which of the following media does light travel with maximum velocity?',
        options: isKn
          ? ['ನಿರ್ವಾತ (Vacuum)', 'ನೀರು (Water)', 'ಗಾಜು (Glass)', 'ವಜ್ರ (Diamond)']
          : ['Vacuum', 'Water', 'Glass', 'Diamond'],
        correctOptionIndex: 0,
        explanation: isKn
          ? 'ನಿರ್ವಾತ ಪ್ರದೇಶದಲ್ಲಿ ಬೆಳಕಿನ ವೇಗವು ಸುಮಾರು 3 × 10^8 ಮೀ/ಸೆ ಆಗಿರುತ್ತದೆ, ಇದು ಗರಿಷ್ಠವಾಗಿದೆ.'
          : 'The speed of light in a vacuum is approximately 3 × 10^8 m/s, which is higher than in any optical medium.',
        sourcePageNumber: 3,
        difficulty: 'easy' as const,
      },
      {
        questionText: isKn
          ? 'ಒಂದು ವಸ್ತುವು ಸ್ಥಿರ ವೇಗದಲ್ಲಿ ಚಲಿಸುತ್ತಿದ್ದರೆ ಅದರ ವೇಗೋತ್ಕರ್ಷ ಎಷ್ಟು?'
          : 'If a body travels with constant velocity, what is its acceleration?',
        options: isKn ? ['ಶೂನ್ಯ (Zero)', 'ಧನಾತ್ಮಕ', 'ಋಣಾತ್ಮಕ', 'ಅನಂತ'] : ['Zero', 'Positive', 'Negative', 'Infinite'],
        correctOptionIndex: 0,
        explanation: isKn
          ? 'ವೇಗದಲ್ಲಿ ಯಾವುದೇ ಬದಲಾವಣೆ ಇಲ್ಲದಿರುವುದರಿಂದ ವೇಗೋತ್ಕರ್ಷ ಶೂನ್ಯವಾಗಿರುತ್ತದೆ.'
          : 'Acceleration is the rate of change of velocity. With constant velocity, dv/dt = 0.',
        sourcePageNumber: 4,
        difficulty: 'easy' as const,
      },
    ];

    return {
      examContext: `${params.targetExam.toUpperCase()} Practice Drill`,
      language: params.language,
      questions: questions.slice(0, Math.max(1, params.questionCount)),
    };
  }

  private static getMockNotesOutput(params: {
    targetExam: string;
    language: 'en' | 'kn';
  }): z.infer<typeof NoteGenerationOutputSchema> {
    const isKn = params.language === 'kn';
    return {
      title: isKn ? 'ಭೌತಶಾಸ್ತ್ರದ ಪ್ರಮುಖ ನಿಯಮಗಳು - ಸಂಕ್ಷಿಪ್ತ ಟಿಪ್ಪಣಿಗಳು' : 'Core Principles of Physics - Revision Notes',
      contentMarkdown: isKn
        ? '## ಮುಖ್ಯ ಪರಿಕಲ್ಪನೆಗಳು\nನ್ಯೂಟನ್‌ನ ಚಲನೆಯ ನಿಯಮಗಳು ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳ ಸಾಮಾನ್ಯ ಅಧ್ಯಯನ ವಿಭಾಗದಲ್ಲಿ ಪ್ರಮುಖ ಪಾತ್ರ ವಹಿಸುತ್ತವೆ.\n- ಮೊದಲ ನಿಯಮ: ಜಡತ್ವದ ನಿಯಮ\n- ಎರಡನೇ ನಿಯಮ: F = ma\n- ಮೂರನೇ ನಿಯಮ: ಕ್ರಿಯೆ ಮತ್ತು ಪ್ರತಿಕ್ರಿಯೆ'
        : '## Core Mechanics\nNewtonian mechanics is a high-yield topic across SSC and Railway examinations.\n- **First Law (Inertia):** A body stays in uniform motion unless acted upon by an external net force.\n- **Second Law (Momentum):** Rate of change of momentum is proportional to applied force ($F = ma$).\n- **Third Law (Reaction):** Every action possesses an equal and opposite reaction.',
      keyPoints: [
        isKn ? 'ಜಡತ್ವವು ವಸ್ತುವಿನ ದ್ರವ್ಯರಾಶಿಯನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ' : 'Inertia depends directly on object mass',
        isKn ? 'ಬಲದ SI ಏಕಮಾನ: ನ್ಯೂಟನ್ (N)' : 'SI unit of force is the Newton (N)',
        isKn ? 'ಘರ್ಷಣಾ ಬಲವು ಚಲನೆಯನ್ನು ವಿರೋಧಿಸುತ್ತದೆ' : 'Friction constantly opposes relative motion',
      ],
      definitions: [
        {
          term: isKn ? 'ವೇಗೋತ್ಕರ್ಷ (Acceleration)' : 'Acceleration',
          explanation: isKn ? 'ಕಾಲಕ್ಕೆ ತಕ್ಕಂತೆ ವೇಗದಲ್ಲಿ ಆಗುವ ಬದಲಾವಣೆಯ ದರ.' : 'Rate of change of velocity with respect to time.',
        },
      ],
      formulas: [
        {
          name: isKn ? 'ನ್ಯೂಟನ್‌ನ ಎರಡನೇ ನಿಯಮ' : "Newton's Second Law",
          formula: 'F = m * a',
          context: isKn ? 'F = ಬಲ, m = ದ್ರವ್ಯರಾಶಿ, a = ವೇಗೋತ್ಕರ್ಷ' : 'F = Force (N), m = Mass (kg), a = Acceleration (m/s^2)',
        },
      ],
      sourcePageReferences: [1, 2, 4],
    };
  }
}
