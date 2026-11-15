import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { sanitizeSecretStrings } from '../utils/sanitizer.js';

// Structured Output Zod Schemas
export const AINoteOutputSchema = z.object({
  title: z.string().min(3),
  content: z.string().min(20),
  keyPoints: z.array(z.string()).default([]),
  definitions: z
    .array(
      z.object({
        term: z.string(),
        explanation: z.string(),
      })
    )
    .default([]),
  formulas: z
    .array(
      z.object({
        name: z.string(),
        formula: z.string(),
        context: z.string().optional(),
      })
    )
    .default([]),
  pageReferences: z.array(z.number().int()).default([]),
});

export type AINoteOutput = z.infer<typeof AINoteOutputSchema>;

export const AISummaryOutputSchema = z.object({
  title: z.string().min(3),
  content: z.string().min(20),
  keyTakeaways: z.array(z.string()).default([]),
  pageReferences: z.array(z.number().int()).default([]),
});

export type AISummaryOutput = z.infer<typeof AISummaryOutputSchema>;

// Phase 7 Quiz Output Schemas
export const AIQuizQuestionSchema = z.object({
  questionText: z.string().min(5),
  options: z.array(z.string().min(1)).length(4), // exactly 4 options
  correctOptionIndex: z.number().int().min(0).max(3), // exactly one correct index (0, 1, 2, or 3)
  explanation: z.string().min(5),
  sourcePageNumber: z.number().int().min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional().default('medium'),
});

export const AIQuizOutputSchema = z.object({
  title: z.string().min(3),
  questions: z.array(AIQuizQuestionSchema).min(1),
});

export type AIQuizQuestion = z.infer<typeof AIQuizQuestionSchema>;
export type AIQuizOutput = z.infer<typeof AIQuizOutputSchema>;

export interface GenerationUsageResult {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCost: number; // in USD
}

export class AIProviderService {
  private static openAIClient: OpenAI | null = null;
  private static geminiClient: GoogleGenAI | null = null;

  private static getOpenAIClient(): OpenAI {
    if (!this.openAIClient) {
      this.openAIClient = new OpenAI({
        apiKey: env.OPENAI_API_KEY || 'unconfigured_key',
      });
    }
    return this.openAIClient;
  }

  private static getGeminiClient(): GoogleGenAI {
    if (!this.geminiClient) {
      this.geminiClient = new GoogleGenAI({
        apiKey: env.GEMINI_API_KEY || 'unconfigured_key',
      });
    }
    return this.geminiClient;
  }

  /**
   * Check if configured AI provider credentials are valid
   */
  public static isConfigured(): boolean {
    if (env.AI_PROVIDER === 'gemini') {
      const key = env.GEMINI_API_KEY?.trim();
      return !!key && key !== 'your_gemini_api_key_here';
    }
    const key = env.OPENAI_API_KEY?.trim();
    return !!key && key !== 'your_openai_api_key_here' && key !== 'dummy_key_dev';
  }

  /**
   * Safe JSON parse with markdown fence and control character cleaning
   */
  private static parseJsonSafely(raw: string): any {
    let clean = raw.trim();
    if (clean.startsWith('```json')) {
      clean = clean.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (clean.startsWith('```')) {
      clean = clean.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }
    return JSON.parse(clean);
  }

  /**
   * Resilient Gemini content generation with transient error retry and model fallback
   */
  private static async executeGeminiGeneration(
    contents: string,
    options: { maxOutputTokens?: number; temperature?: number } = {}
  ): Promise<{ text: string; usageMetadata?: any }> {
    const ai = this.getGeminiClient();
    const primaryModel = env.AI_MODEL || 'gemini-3.5-flash-lite';
    const fallbackModels = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.5-flash'];
    // Deduplicate models preserving priority order
    const candidateModels = Array.from(new Set([primaryModel, ...fallbackModels]));

    let lastError: any = null;

    for (const model of candidateModels) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents,
            config: {
              responseMimeType: 'application/json',
              temperature: options.temperature ?? 0.2,
              maxOutputTokens: options.maxOutputTokens ?? 8192,
            },
          });

          const rawText = response.text || '';
          if (rawText) {
            return {
              text: rawText,
              usageMetadata: response.usageMetadata,
            };
          }
        } catch (err: any) {
          lastError = err;
          const status = err?.status || err?.code;
          const msg = err?.message || '';
          const isTransient =
            status === 503 ||
            status === 429 ||
            msg.includes('high demand') ||
            msg.includes('fetch failed') ||
            msg.includes('UNAVAILABLE');

          console.warn(`[AIProvider] Gemini (${model}) attempt ${attempt} warning (status ${status}): ${sanitizeSecretStrings(msg)}`);

          if (isTransient && attempt < 2) {
            // Wait 1.5s before retrying same model
            await new Promise((r) => setTimeout(r, 1500));
            continue;
          }
          break; // move to next fallback model
        }
      }
    }

    throw lastError || new Error('Failed to generate AI response across candidate models.');
  }

  /**
   * Calculate USD cost based on token rates ($0.15/1M in, $0.60/1M out)
   */
  public static calculateCost(inputTokens: number, outputTokens: number): number {
    const inputCost = (inputTokens / 1_000_000) * 0.15;
    const outputCost = (outputTokens / 1_000_000) * 0.60;
    return parseFloat((inputCost + outputCost).toFixed(6));
  }

  /**
   * Generate Notes from extracted document page chunks
   */
  public static async generateNotes(params: {
    documentTitle: string;
    pages: Array<{ pageNumber: number; text: string }>;
    noteType: 'short' | 'detailed' | 'chapter_wise' | 'key_points' | 'definitions';
    targetExam?: string;
    customFocus?: string;
  }): Promise<{ output: AINoteOutput; usage: GenerationUsageResult }> {
    const isMock = env.AI_MOCK_MODE;

    if (!isMock && !this.isConfigured()) {
      const providerName = env.AI_PROVIDER === 'gemini' ? 'Gemini' : 'OpenAI';
      const keyName = env.AI_PROVIDER === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY';
      const err: any = new Error(
        `${providerName} API key is not configured. Please set ${keyName} in server/.env to enable live AI generation.`
      );
      err.statusCode = 503;
      throw err;
    }

    if (isMock) {
      return this.generateMockNotes(params);
    }

    const sourceTextWithPages = params.pages
      .map((p) => `[PAGE ${p.pageNumber}]\n${p.text}`)
      .join('\n\n')
      .slice(0, env.AI_MAX_INPUT_TOKENS * 4);

    const exam = (params.targetExam || 'Competitive Exams').toUpperCase();

    const systemPrompt = `You are a high-level educational content developer creating revision notes for Indian competitive exam aspirants (${exam}).
Generate structured study notes strictly grounded in the provided document pages.
Source Document: "${params.documentTitle}"
Requested Note Format: ${params.noteType}
${params.customFocus ? `Special Focus: ${params.customFocus}` : ''}

Strict Grounding Rules:
1. ONLY use information explicitly stated in the source text. Do NOT invent outside facts.
2. If certain facts are missing from the text, state that the source does not provide them.
3. Include page references for every concept using the page numbers indicated in [PAGE N] headers.
4. Output markdown format with clear hierarchical headings (##, ###) and bullet points.
5. Extract definitions and formulas into the structured JSON arrays if present in the text.
6. Return valid JSON adhering to the following schema:
{
  "title": "Clear concise title",
  "content": "Full formatted markdown notes with headings and bullet points",
  "keyPoints": ["Bullet 1 with citation", "Bullet 2 with citation"],
  "definitions": [{"term": "term", "explanation": "definition"}],
  "formulas": [{"name": "formula name", "formula": "formula string", "context": "usage"}],
  "pageReferences": [1, 2]
}`;

    if (env.AI_PROVIDER === 'gemini') {
      const response = await this.executeGeminiGeneration(
        `${systemPrompt}\n\nSource Text:\n\n${sourceTextWithPages}`,
        { maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS, temperature: 0.2 }
      );

      const raw = response.text || '{}';
      const parsed = this.parseJsonSafely(raw);
      const validated = AINoteOutputSchema.parse(parsed);

      const inputTokens =
        response.usageMetadata?.promptTokenCount || Math.round(sourceTextWithPages.length / 4);
      const outputTokens =
        response.usageMetadata?.candidatesTokenCount || Math.round(raw.length / 4);
      const totalTokens = response.usageMetadata?.totalTokenCount || inputTokens + outputTokens;
      const estimatedCost = this.calculateCost(inputTokens, outputTokens);

      return {
        output: validated,
        usage: { inputTokens, outputTokens, totalTokens, estimatedCost },
      };
    } else {
      const client = this.getOpenAIClient();
      const model = env.AI_MODEL || 'gpt-4o-mini';

      const response = await client.chat.completions.create({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Source Text:\n\n${sourceTextWithPages}` },
        ],
        temperature: 0.2,
        max_tokens: env.AI_MAX_OUTPUT_TOKENS,
      });

      const raw = response.choices[0]?.message?.content || '{}';
      const parsed = JSON.parse(raw);
      const validated = AINoteOutputSchema.parse(parsed);

      const inputTokens = response.usage?.prompt_tokens || Math.round(sourceTextWithPages.length / 4);
      const outputTokens = response.usage?.completion_tokens || Math.round(raw.length / 4);
      const totalTokens = response.usage?.total_tokens || inputTokens + outputTokens;
      const estimatedCost = this.calculateCost(inputTokens, outputTokens);

      return {
        output: validated,
        usage: { inputTokens, outputTokens, totalTokens, estimatedCost },
      };
    }
  }

  /**
   * Generate Summary from extracted document page chunks
   */
  public static async generateSummary(params: {
    documentTitle: string;
    pages: Array<{ pageNumber: number; text: string }>;
    summaryType: 'short' | 'detailed' | 'key_takeaways' | 'revision';
    targetExam?: string;
  }): Promise<{ output: AISummaryOutput; usage: GenerationUsageResult }> {
    const isMock = env.AI_MOCK_MODE;

    if (!isMock && !this.isConfigured()) {
      const providerName = env.AI_PROVIDER === 'gemini' ? 'Gemini' : 'OpenAI';
      const keyName = env.AI_PROVIDER === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY';
      const err: any = new Error(
        `${providerName} API key is not configured. Please set ${keyName} in server/.env to enable live AI generation.`
      );
      err.statusCode = 503;
      throw err;
    }

    if (isMock) {
      return this.generateMockSummary(params);
    }

    const sourceTextWithPages = params.pages
      .map((p) => `[PAGE ${p.pageNumber}]\n${p.text}`)
      .join('\n\n')
      .slice(0, env.AI_MAX_INPUT_TOKENS * 4);

    const exam = (params.targetExam || 'Competitive Exams').toUpperCase();

    const systemPrompt = `You are a professional educational summarizer for Indian competitive examinations (${exam}).
Produce a grounded summary for the source text.
Source Document: "${params.documentTitle}"
Summary Format: ${params.summaryType}

Rules:
1. Ground every statement exclusively on the uploaded text.
2. List page numbers where concepts originate.
3. Avoid editorializing or adding unsubstantiated claims.
4. Output JSON adhering to this schema:
{
  "title": "Title of summary",
  "content": "Paragraphs or bullet points summarizing the text",
  "keyTakeaways": ["Key point 1", "Key point 2"],
  "pageReferences": [1, 2]
}`;

    if (env.AI_PROVIDER === 'gemini') {
      const response = await this.executeGeminiGeneration(
        `${systemPrompt}\n\nSource Text:\n\n${sourceTextWithPages}`,
        { maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS, temperature: 0.2 }
      );

      const raw = response.text || '{}';
      const parsed = this.parseJsonSafely(raw);
      const validated = AISummaryOutputSchema.parse(parsed);

      const inputTokens =
        response.usageMetadata?.promptTokenCount || Math.round(sourceTextWithPages.length / 4);
      const outputTokens =
        response.usageMetadata?.candidatesTokenCount || Math.round(raw.length / 4);
      const totalTokens = response.usageMetadata?.totalTokenCount || inputTokens + outputTokens;
      const estimatedCost = this.calculateCost(inputTokens, outputTokens);

      return {
        output: validated,
        usage: { inputTokens, outputTokens, totalTokens, estimatedCost },
      };
    } else {
      const client = this.getOpenAIClient();
      const model = env.AI_MODEL || 'gpt-4o-mini';

      const response = await client.chat.completions.create({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Source Text:\n\n${sourceTextWithPages}` },
        ],
        temperature: 0.2,
        max_tokens: env.AI_MAX_OUTPUT_TOKENS,
      });

      const raw = response.choices[0]?.message?.content || '{}';
      const parsed = JSON.parse(raw);
      const validated = AISummaryOutputSchema.parse(parsed);

      const inputTokens = response.usage?.prompt_tokens || Math.round(sourceTextWithPages.length / 4);
      const outputTokens = response.usage?.completion_tokens || Math.round(raw.length / 4);
      const totalTokens = response.usage?.total_tokens || inputTokens + outputTokens;
      const estimatedCost = this.calculateCost(inputTokens, outputTokens);

      return {
        output: validated,
        usage: { inputTokens, outputTokens, totalTokens, estimatedCost },
      };
    }
  }

  /**
   * Generate Quiz (MCQ) questions strictly from extracted page text
   */
  public static async generateQuiz(params: {
    documentTitle: string;
    pages: Array<{ pageNumber: number; text: string }>;
    numQuestions: 5 | 10 | 15 | 20;
    difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
    targetExam?: string;
    customFocus?: string;
  }): Promise<{ output: AIQuizOutput; usage: GenerationUsageResult }> {
    const isMock = env.AI_MOCK_MODE;

    if (!isMock && !this.isConfigured()) {
      const providerName = env.AI_PROVIDER === 'gemini' ? 'Gemini' : 'OpenAI';
      const keyName = env.AI_PROVIDER === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY';
      const err: any = new Error(
        `${providerName} API key is not configured. Please set ${keyName} in server/.env to enable live AI generation.`
      );
      err.statusCode = 503;
      throw err;
    }

    if (isMock) {
      return this.generateMockQuiz(params);
    }

    const availablePageNumbers = params.pages.map((p) => p.pageNumber);
    const sourceTextWithPages = params.pages
      .map((p) => `[PAGE ${p.pageNumber}]\n${p.text}`)
      .join('\n\n')
      .slice(0, env.AI_MAX_INPUT_TOKENS * 4);

    const exam = (params.targetExam || 'Competitive Exams').toUpperCase();

    const systemPrompt = `You are an expert assessment developer and question setter for Indian competitive examinations (${exam}).
Generate exactly ${params.numQuestions} Multiple Choice Questions (MCQs) strictly grounded in the provided document text chunks.
Source Document: "${params.documentTitle}"
Target Difficulty: ${params.difficulty}
${params.customFocus ? `Focus Topic: ${params.customFocus}` : ''}

Strict Grounding & Formatting Rules:
1. ONLY formulate questions whose facts are explicitly stated in the source text under the [PAGE N] headers. Do NOT invent outside facts.
2. Every question must have EXACTLY 4 distinct plausible options (index 0, 1, 2, 3).
3. Do NOT create True/False or Yes/No questions.
4. Exactly ONE option must be unequivocally correct based strictly on the text.
5. "correctOptionIndex" must be the integer index (0, 1, 2, or 3) of the correct answer.
6. Provide a thorough "explanation" explaining why the correct option is right and citing the source text.
7. "sourcePageNumber" must be the integer page number from the [PAGE N] header where the fact is found. Do NOT invent page numbers.
8. Output valid JSON adhering to this schema:
{
  "title": "Descriptive Quiz Title",
  "questions": [
    {
      "questionText": "What is ...?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctOptionIndex": 0,
      "explanation": "Explanation citing text on page N...",
      "sourcePageNumber": 1,
      "difficulty": "medium"
    }
  ]
}`;

    if (env.AI_PROVIDER === 'gemini') {
      const response = await this.executeGeminiGeneration(
        `${systemPrompt}\n\nSource Text:\n\n${sourceTextWithPages}`,
        { maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS, temperature: 0.2 }
      );

      const raw = response.text || '{}';
      const parsed = this.parseJsonSafely(raw);
      const validated = AIQuizOutputSchema.parse(parsed);

      const postProcessed = this.validateAndSanitizeQuizQuestions(
        validated,
        availablePageNumbers,
        params.numQuestions
      );

      const inputTokens =
        response.usageMetadata?.promptTokenCount || Math.round(sourceTextWithPages.length / 4);
      const outputTokens =
        response.usageMetadata?.candidatesTokenCount || Math.round(raw.length / 4);
      const totalTokens = response.usageMetadata?.totalTokenCount || inputTokens + outputTokens;
      const estimatedCost = this.calculateCost(inputTokens, outputTokens);

      return {
        output: postProcessed,
        usage: { inputTokens, outputTokens, totalTokens, estimatedCost },
      };
    } else {
      const client = this.getOpenAIClient();
      const model = env.AI_MODEL || 'gpt-4o-mini';

      const response = await client.chat.completions.create({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Source Text:\n\n${sourceTextWithPages}` },
        ],
        temperature: 0.2,
        max_tokens: env.AI_MAX_OUTPUT_TOKENS,
      });

      const raw = response.choices[0]?.message?.content || '{}';
      const parsed = this.parseJsonSafely(raw);
      const validated = AIQuizOutputSchema.parse(parsed);

      const postProcessed = this.validateAndSanitizeQuizQuestions(
        validated,
        availablePageNumbers,
        params.numQuestions
      );

      const inputTokens = response.usage?.prompt_tokens || Math.round(sourceTextWithPages.length / 4);
      const outputTokens = response.usage?.completion_tokens || Math.round(raw.length / 4);
      const totalTokens = response.usage?.total_tokens || inputTokens + outputTokens;
      const estimatedCost = this.calculateCost(inputTokens, outputTokens);

      return {
        output: postProcessed,
        usage: { inputTokens, outputTokens, totalTokens, estimatedCost },
      };
    }
  }

  /**
   * Validate, deduplicate and sanitize generated quiz questions
   */
  public static validateAndSanitizeQuizQuestions(
    rawQuiz: AIQuizOutput,
    validPageNumbers: number[],
    requestedCount: number
  ): AIQuizOutput {
    const validPagesSet = new Set(validPageNumbers);
    const fallbackPage = validPageNumbers.length > 0 ? validPageNumbers[0] : 1;
    const seenQuestions = new Set<string>();
    const sanitizedQuestions: AIQuizQuestion[] = [];

    for (const q of rawQuiz.questions) {
      const normText = q.questionText.trim().toLowerCase();
      if (!normText || seenQuestions.has(normText)) {
        continue;
      }

      // Check options: must have exactly 4 items
      if (!Array.isArray(q.options) || q.options.length !== 4) {
        continue;
      }
      const uniqueOptions = new Set(q.options.map((o) => o.trim().toLowerCase()));
      if (uniqueOptions.size < 3) {
        continue; // reject duplicate options
      }

      // Check correctOptionIndex
      if (
        typeof q.correctOptionIndex !== 'number' ||
        q.correctOptionIndex < 0 ||
        q.correctOptionIndex > 3 ||
        !Number.isInteger(q.correctOptionIndex)
      ) {
        continue;
      }

      let pageNum = q.sourcePageNumber;
      if (!validPagesSet.has(pageNum)) {
        pageNum = fallbackPage;
      }

      seenQuestions.add(normText);
      sanitizedQuestions.push({
        questionText: q.questionText.trim(),
        options: q.options.map((o) => o.trim()),
        correctOptionIndex: q.correctOptionIndex,
        explanation: q.explanation.trim() || `Based on document context on Page ${pageNum}.`,
        sourcePageNumber: pageNum,
        difficulty: q.difficulty || 'medium',
      });

      if (sanitizedQuestions.length >= requestedCount) {
        break;
      }
    }

    if (sanitizedQuestions.length === 0) {
      throw new Error('AI output did not contain valid MCQ questions adhering to quiz criteria.');
    }

    return {
      title: rawQuiz.title?.trim() || 'AI Practice Quiz',
      questions: sanitizedQuestions,
    };
  }

  /**
   * Deterministic mock note generator for testing and offline development
   */
  public static generateMockNotes(params: {
    documentTitle: string;
    pages: Array<{ pageNumber: number; text: string }>;
    noteType: string;
    targetExam?: string;
  }): { output: AINoteOutput; usage: GenerationUsageResult } {
    const pageNumbers = params.pages.map((p) => p.pageNumber);
    const pageRefs = pageNumbers.length > 0 ? pageNumbers : [1];

    let contentMarkdown = '';
    const keyPoints: string[] = [];
    const definitions: Array<{ term: string; explanation: string }> = [];
    const formulas: Array<{ name: string; formula: string; context?: string }> = [];

    const examTitle = (params.targetExam || 'Competitive Exam').toUpperCase();

    if (params.noteType === 'definitions') {
      contentMarkdown = `## Important Definitions and Terminologies (${examTitle})\n\n` +
        `This glossary is extracted from **${params.documentTitle}** (Pages ${pageRefs.join(', ')}).\n\n` +
        `- **Fundamental Rights**: Legal entitlements guaranteed to all citizens under the Constitution.\n` +
        `- **Sovereign Republic**: State where supreme power is held by the people and their elected representatives.\n` +
        `- **Judicial Review**: Power of the judiciary to examine legislative acts and administrative actions.`;
      definitions.push(
        { term: 'Fundamental Rights', explanation: 'Basic rights guaranteed to citizens under constitutional law.' },
        { term: 'Judicial Review', explanation: 'Judicial power to examine constitutionality of legislative enactments.' }
      );
      keyPoints.push('All definitions correspond directly to source text terminology on Pages ' + pageRefs.join(', '));
    } else if (params.noteType === 'key_points') {
      contentMarkdown = `## High-Yield Key Points: ${params.documentTitle}\n\n` +
        `### Core Exam Takeaways:\n` +
        `- Focus area identified on Page ${pageRefs[0]}: Constitutional Framework and State Governance.\n` +
        `- Important Article provisions frequently tested in ${examTitle} tier-1 and tier-2 exams.\n` +
        `- Direct correlations between legislative structure and citizen rights.\n\n` +
        `> Note: Grounded in source document without external conjecture.`;
      keyPoints.push(`Core constitutional framework identified on Page ${pageRefs[0]}`);
      keyPoints.push(`Legislative-executive division outlined on Page ${pageRefs[pageRefs.length - 1]}`);
    } else {
      contentMarkdown = `## ${params.noteType === 'detailed' ? 'Comprehensive' : 'Concise'} Revision Notes\n\n` +
        `### 1. Overview & Context\n` +
        `Grounded study analysis for **${params.documentTitle}** referencing pages ${pageRefs.join(', ')}.\n\n` +
        `### 2. Major Exam Concepts\n` +
        `- **Core Framework**: Essential principles outlined across the source text.\n` +
        `- **Syllabus Relevance**: Crucial revision material for upcoming ${examTitle} examinations.\n` +
        `- **Key Observations**: Distinct provisions noted on pages ${pageRefs.join(', ')}.\n\n` +
        `### 3. Summary Pointers\n` +
        `1. Review definitions before mock tests.\n` +
        `2. Correlate syllabus requirements with source citations.`;
      keyPoints.push(`Key principles extracted from Page ${pageRefs[0]}`);
      keyPoints.push(`Revision benchmarks for ${examTitle} syllabus`);
      definitions.push({
        term: 'Constitutional Supremacy',
        explanation: 'The doctrine that the constitution is the supreme law of the land.',
      });
    }

    const inputTokens = 850;
    const outputTokens = 420;
    const totalTokens = inputTokens + outputTokens;
    const estimatedCost = this.calculateCost(inputTokens, outputTokens);

    return {
      output: {
        title: `${params.documentTitle} - ${params.noteType.replace('_', ' ').toUpperCase()} Notes`,
        content: contentMarkdown,
        keyPoints,
        definitions,
        formulas,
        pageReferences: pageRefs,
      },
      usage: {
        inputTokens,
        outputTokens,
        totalTokens,
        estimatedCost,
      },
    };
  }

  /**
   * Deterministic mock summary generator for testing and offline development
   */
  public static generateMockSummary(params: {
    documentTitle: string;
    pages: Array<{ pageNumber: number; text: string }>;
    summaryType: string;
    targetExam?: string;
  }): { output: AISummaryOutput; usage: GenerationUsageResult } {
    const pageNumbers = params.pages.map((p) => p.pageNumber);
    const pageRefs = pageNumbers.length > 0 ? pageNumbers : [1];

    const examTitle = (params.targetExam || 'Competitive Exam').toUpperCase();

    const summaryContent =
      `This summary provides a concise factual overview of "${params.documentTitle}" ` +
      `across pages ${pageRefs.join(', ')}. The document covers vital subjects relevant for ` +
      `${examTitle} aspirants, highlighting organizational frameworks, statutory guidelines, and core definitions. ` +
      `All conclusions reflect the provided text directly without unsupported embellishments.`;

    const keyTakeaways = [
      `Primary governance and statutory principles detailed on Page ${pageRefs[0]}.`,
      `Critical exam-oriented concepts highlighted across pages ${pageRefs.join(', ')}.`,
      `Direct syllabus relevance for ${examTitle} prelims and mains preparation.`,
    ];

    const inputTokens = 650;
    const outputTokens = 260;
    const totalTokens = inputTokens + outputTokens;
    const estimatedCost = this.calculateCost(inputTokens, outputTokens);

    return {
      output: {
        title: `Summary of ${params.documentTitle} (${params.summaryType.replace('_', ' ')})`,
        content: summaryContent,
        keyTakeaways,
        pageReferences: pageRefs,
      },
      usage: {
        inputTokens,
        outputTokens,
        totalTokens,
        estimatedCost,
      },
    };
  }

  /**
   * Deterministic mock quiz generator for testing and offline development
   */
  public static generateMockQuiz(params: {
    documentTitle: string;
    pages: Array<{ pageNumber: number; text: string }>;
    numQuestions: 5 | 10 | 15 | 20;
    difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
    targetExam?: string;
  }): { output: AIQuizOutput; usage: GenerationUsageResult } {
    const pageNumbers = params.pages.map((p) => p.pageNumber);
    const pageRefs = pageNumbers.length > 0 ? pageNumbers : [1];
    const examTitle = (params.targetExam || 'Competitive Exam').toUpperCase();

    const questions: AIQuizQuestion[] = [];
    const count = params.numQuestions || 5;

    for (let i = 1; i <= count; i++) {
      const pageNum = pageRefs[(i - 1) % pageRefs.length];
      questions.push({
        questionText: `Based on Page ${pageNum} of ${params.documentTitle}, which of the following statements is accurate regarding key exam concept ${i}?`,
        options: [
          `Key concept ${i} represents the primary statutory principle defined on Page ${pageNum}.`,
          `Key concept ${i} was revoked under historical administrative amendments.`,
          `Key concept ${i} is exclusively applicable to non-governmental entities.`,
          `Key concept ${i} applies solely during emergency sessions of parliament.`,
        ],
        correctOptionIndex: 0,
        explanation: `According to the source document on Page ${pageNum}, concept ${i} is established as a core statutory principle for ${examTitle}.`,
        sourcePageNumber: pageNum,
        difficulty:
          params.difficulty === 'mixed'
            ? i % 3 === 0
              ? 'hard'
              : i % 2 === 0
              ? 'medium'
              : 'easy'
            : params.difficulty,
      });
    }

    const inputTokens = 800;
    const outputTokens = 450;
    const totalTokens = inputTokens + outputTokens;
    const estimatedCost = this.calculateCost(inputTokens, outputTokens);

    return {
      output: {
        title: `${params.documentTitle} - ${examTitle} Practice Quiz`,
        questions,
      },
      usage: {
        inputTokens,
        outputTokens,
        totalTokens,
        estimatedCost,
      },
    };
  }
}
