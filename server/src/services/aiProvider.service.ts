import OpenAI from 'openai';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { sanitizeSecretStrings } from '../utils/sanitizer.js';

// Structured Output Zod Schemas
export const AINoteDefinitionSchema = z.object({
  term: z.string().trim().min(2, 'Definition term must be at least 2 characters').max(200),
  explanation: z.string().trim().min(5, 'Definition explanation must be at least 5 characters').max(2000),
});

export const AINoteFormulaSchema = z.object({
  name: z.string().trim().min(2, 'Formula name must be at least 2 characters').max(200),
  formula: z.string().trim().min(1, 'Formula expression is required').max(1000),
  context: z.string().trim().max(1000).optional(),
});

export const AINoteOutputSchema = z.object({
  title: z.string().trim().min(3, 'Note title must be at least 3 characters').max(300),
  content: z.string().trim().min(40, 'Note content must be at least 40 characters').max(100000),
  keyPoints: z.array(z.string().trim().min(3)).max(50).default([]),
  definitions: z.array(AINoteDefinitionSchema).max(50).default([]),
  formulas: z.array(AINoteFormulaSchema).max(50).default([]),
  pageReferences: z.array(z.number().int().min(1)).max(100).default([]),
});

export type AINoteOutput = z.infer<typeof AINoteOutputSchema>;

export const AISummaryOutputSchema = z.object({
  title: z.string().trim().min(3, 'Summary title must be at least 3 characters').max(300),
  content: z.string().trim().min(40, 'Summary content must be at least 40 characters').max(50000),
  keyTakeaways: z.array(z.string().trim().min(5)).min(1, 'Summary must include at least 1 key takeaway').max(30),
  pageReferences: z.array(z.number().int().min(1)).max(100).default([]),
});

export type AISummaryOutput = z.infer<typeof AISummaryOutputSchema>;

// Phase 7 Quiz Output Schemas
export const AIQuizQuestionSchema = z.object({
  questionText: z.string().trim().min(10, 'Question stem must be at least 10 characters').max(1000),
  options: z.array(z.string().trim().min(1, 'Option cannot be empty').max(500)).length(4, 'Each question must have exactly 4 options'),
  correctOptionIndex: z.number().int().min(0).max(3), // exactly one correct index (0, 1, 2, or 3)
  explanation: z.string().trim().min(10, 'Explanation must be at least 10 characters').max(2000),
  sourcePageNumber: z.number().int().min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional().default('medium'),
});

export const AIQuizOutputSchema = z.object({
  title: z.string().trim().min(3, 'Quiz title must be at least 3 characters').max(300),
  questions: z.array(AIQuizQuestionSchema).min(1).max(25),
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

  public static readonly MIN_SOURCE_TEXT_CHARS = 40;
  public static readonly MIN_SOURCE_WORD_COUNT = 8;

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
   * Verify that the supplied pages contain sufficient meaningful educational text
   * before invoking the AI provider or producing study material.
   * Throws a permanent error (statusCode 422, isPermanent: true) if insufficient.
   */
  public static validateSourcePagesSufficiency(
    pages: Array<{ pageNumber: number; text: string }>,
    featureName: 'notes' | 'summary' | 'quiz' = 'notes'
  ): { validPageNumbers: number[]; combinedText: string; wordCount: number } {
    if (!Array.isArray(pages) || pages.length === 0) {
      const err: any = new Error('No selectable text found in the selected page range.');
      err.statusCode = 422;
      err.isPermanent = true;
      throw err;
    }

    const nonEmptyPages = pages.filter(
      (p) =>
        typeof p.pageNumber === 'number' &&
        Number.isInteger(p.pageNumber) &&
        p.pageNumber >= 1 &&
        typeof p.text === 'string' &&
        p.text.trim().length > 0
    );

    if (nonEmptyPages.length === 0) {
      const err: any = new Error('No selectable text found in the selected page range.');
      err.statusCode = 422;
      err.isPermanent = true;
      throw err;
    }

    const combinedText = nonEmptyPages.map((p) => p.text.trim()).join(' ').replace(/\s+/g, ' ').trim();
    const words = combinedText.split(' ').filter((w) => /[a-zA-Z0-9]{2,}/.test(w));

    if (combinedText.length < this.MIN_SOURCE_TEXT_CHARS || words.length < this.MIN_SOURCE_WORD_COUNT) {
      const err: any = new Error(
        `Insufficient source content to generate accurate ${featureName}. The selected pages contain only ${words.length} meaningful word(s) (${combinedText.length} characters); at least ${this.MIN_SOURCE_WORD_COUNT} words and ${this.MIN_SOURCE_TEXT_CHARS} characters of study text are required.`
      );
      err.statusCode = 422;
      err.isPermanent = true;
      throw err;
    }

    const validPageNumbers = Array.from(new Set(nonEmptyPages.map((p) => p.pageNumber))).sort((a, b) => a - b);

    return {
      validPageNumbers,
      combinedText,
      wordCount: words.length,
    };
  }

  /**
   * Verify and normalize page references against the exact pages supplied to the prompt.
   * Rejects invented/out-of-range page citations when strict=true or when all citations are fabricated.
   */
  public static validateAndNormalizePageReferences(
    pageReferences: number[],
    validPageNumbers: number[],
    options: { rejectOutOfBounds?: boolean } = { rejectOutOfBounds: true }
  ): number[] {
    const validSet = new Set(validPageNumbers);
    if (validSet.size === 0) {
      throw new Error('Cannot validate page references without valid source page numbers.');
    }

    if (!Array.isArray(pageReferences) || pageReferences.length === 0) {
      return [...validPageNumbers];
    }

    const invalidRefs = pageReferences.filter((p) => !Number.isInteger(p) || !validSet.has(p));
    if (invalidRefs.length > 0 && options.rejectOutOfBounds !== false) {
      throw new Error(
        `AI output contains unsupported or fabricated page reference(s) [${invalidRefs.join(', ')}] outside the supplied source pages [${validPageNumbers.join(', ')}].`
      );
    }

    const verifiedRefs = Array.from(new Set(pageReferences.filter((p) => validSet.has(p)))).sort(
      (a, b) => a - b
    );

    if (verifiedRefs.length === 0) {
      throw new Error(
        `AI output failed source grounding: none of the cited pages [${pageReferences.join(', ')}] exist in the supplied source pages [${validPageNumbers.join(', ')}].`
      );
    }

    return verifiedRefs;
  }

  /**
   * Safe JSON parse with markdown fence and control character cleaning.
   * Rejects malformed JSON or non-object payloads with a clear validation error.
   */
  public static parseJsonSafely(raw: string): Record<string, unknown> {
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new Error('Malformed AI JSON response: response body was empty.');
    }

    let clean = raw.trim();
    if (clean.startsWith('```json')) {
      clean = clean.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
    } else if (clean.startsWith('```')) {
      clean = clean.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(clean);
    } catch (err: any) {
      throw new Error(`Malformed AI JSON response: ${err?.message || 'Invalid JSON syntax'}`);
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Malformed AI JSON response: root payload must be a JSON object.');
    }

    return parsed as Record<string, unknown>;
  }

  /**
   * Detect excessive sentence/line repetition in generated text
   */
  private static hasExcessiveRepetition(text: string): boolean {
    const sentences = text
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 25);

    if (sentences.length < 4) {
      return false;
    }

    const uniqueSentences = new Set(sentences);
    return uniqueSentences.size / sentences.length < 0.5;
  }

  /**
   * Strictly validate and sanitize AI Note output against schema, educational quality, and source page grounding
   */
  public static validateAndSanitizeNoteOutput(
    rawPayload: unknown,
    validPageNumbers: number[]
  ): AINoteOutput {
    const parsed = AINoteOutputSchema.parse(rawPayload);

    const contentWords = parsed.content
      .replace(/[#*`>-]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    if (contentWords.length < 8) {
      throw new Error('Invalid note structure: generated note content lacks meaningful educational text.');
    }

    if (this.hasExcessiveRepetition(parsed.content)) {
      throw new Error('Invalid note structure: generated note content contains excessive repetition.');
    }

    // Deduplicate keyPoints case-insensitively while preserving order
    const seenPoints = new Set<string>();
    const deduplicatedKeyPoints: string[] = [];
    for (const kp of parsed.keyPoints) {
      const cleaned = kp.trim();
      const norm = cleaned.toLowerCase();
      if (cleaned.length >= 3 && !seenPoints.has(norm)) {
        seenPoints.add(norm);
        deduplicatedKeyPoints.push(cleaned);
      }
    }

    // Deduplicate definitions by term
    const seenTerms = new Set<string>();
    const deduplicatedDefinitions: Array<{ term: string; explanation: string }> = [];
    for (const def of parsed.definitions) {
      const term = def.term.trim();
      const explanation = def.explanation.trim();
      const normTerm = term.toLowerCase();
      if (term.length >= 2 && explanation.length >= 5 && !seenTerms.has(normTerm)) {
        seenTerms.add(normTerm);
        deduplicatedDefinitions.push({ term, explanation });
      }
    }

    // Deduplicate formulas by name
    const seenFormulas = new Set<string>();
    const deduplicatedFormulas: Array<{ name: string; formula: string; context?: string }> = [];
    for (const f of parsed.formulas) {
      const name = f.name.trim();
      const formula = f.formula.trim();
      const normName = name.toLowerCase();
      if (name.length >= 2 && formula.length >= 1 && !seenFormulas.has(normName)) {
        seenFormulas.add(normName);
        deduplicatedFormulas.push({
          name,
          formula,
          ...(f.context?.trim() ? { context: f.context.trim() } : {}),
        });
      }
    }

    if (
      deduplicatedKeyPoints.length === 0 &&
      deduplicatedDefinitions.length === 0 &&
      deduplicatedFormulas.length === 0 &&
      contentWords.length < 15
    ) {
      throw new Error(
        'Invalid note structure: note must contain structured key points, definitions, formulas, or substantive markdown study notes.'
      );
    }

    const verifiedPageRefs = this.validateAndNormalizePageReferences(
      parsed.pageReferences,
      validPageNumbers,
      { rejectOutOfBounds: true }
    );

    return {
      title: parsed.title.trim(),
      content: parsed.content.trim(),
      keyPoints: deduplicatedKeyPoints,
      definitions: deduplicatedDefinitions,
      formulas: deduplicatedFormulas,
      pageReferences: verifiedPageRefs,
    };
  }

  /**
   * Strictly validate and sanitize AI Summary output against schema, repetition rules, and source page grounding
   */
  public static validateAndSanitizeSummaryOutput(
    rawPayload: unknown,
    validPageNumbers: number[]
  ): AISummaryOutput {
    const parsed = AISummaryOutputSchema.parse(rawPayload);

    const contentWords = parsed.content
      .trim()
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    if (contentWords.length < 8) {
      throw new Error('Invalid summary structure: summary content is too brief to be educational.');
    }

    if (this.hasExcessiveRepetition(parsed.content)) {
      throw new Error('Invalid summary structure: summary content contains excessive repetition.');
    }

    // Deduplicate keyTakeaways
    const seenTakeaways = new Set<string>();
    const deduplicatedTakeaways: string[] = [];
    for (const kt of parsed.keyTakeaways) {
      const cleaned = kt.trim();
      const norm = cleaned.toLowerCase();
      if (cleaned.length >= 5 && !seenTakeaways.has(norm)) {
        seenTakeaways.add(norm);
        deduplicatedTakeaways.push(cleaned);
      }
    }

    if (deduplicatedTakeaways.length === 0) {
      throw new Error('Invalid summary structure: summary must include at least one valid key takeaway.');
    }

    const verifiedPageRefs = this.validateAndNormalizePageReferences(
      parsed.pageReferences,
      validPageNumbers,
      { rejectOutOfBounds: true }
    );

    return {
      title: parsed.title.trim(),
      content: parsed.content.trim(),
      keyTakeaways: deduplicatedTakeaways,
      pageReferences: verifiedPageRefs,
    };
  }

  /**
   * Wrap an upstream AI provider call with a strict timeout so a stalled network socket
   * cannot outlive the job lease or block a worker indefinitely.
   */
  public static async withProviderTimeout<T>(
    operation: Promise<T>,
    timeoutMs: number = env.AI_PROVIDER_TIMEOUT_MS,
    providerLabel = 'AI Provider'
  ): Promise<T> {
    const effectiveTimeoutMs = Math.max(100, timeoutMs || 60000);
    let timer: NodeJS.Timeout | null = null;

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        const timeoutErr: any = new Error(
          `${providerLabel} request timed out after ${effectiveTimeoutMs}ms.`
        );
        timeoutErr.status = 504;
        timeoutErr.isRetryable = true;
        reject(timeoutErr);
      }, effectiveTimeoutMs);
      timer.unref?.();
    });

    try {
      return await Promise.race([operation, timeoutPromise]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  /**
   * Resilient Gemini content generation with transient error retry, bounded request timeout, and model fallback
   */
  private static async executeGeminiGeneration(
    contents: string,
    options: { maxOutputTokens?: number; temperature?: number; timeoutMs?: number } = {}
  ): Promise<{ text: string; usageMetadata?: any }> {
    const ai = this.getGeminiClient();
    const primaryModel = env.AI_MODEL || 'gemini-3.5-flash-lite';
    const fallbackModels = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.5-flash'];
    // Deduplicate models preserving priority order
    const candidateModels = Array.from(new Set([primaryModel, ...fallbackModels]));
    const requestTimeoutMs = options.timeoutMs ?? env.AI_PROVIDER_TIMEOUT_MS;

    let lastError: any = null;

    for (const model of candidateModels) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const response = await this.withProviderTimeout(
            ai.models.generateContent({
              model,
              contents,
              config: {
                responseMimeType: 'application/json',
                temperature: options.temperature ?? 0.2,
                maxOutputTokens: options.maxOutputTokens ?? 8192,
              },
            }),
            requestTimeoutMs,
            `Gemini (${model})`
          );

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
            status === 504 ||
            status === 429 ||
            msg.includes('timed out') ||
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

    const { validPageNumbers } = this.validateSourcePagesSufficiency(params.pages, 'notes');

    if (isMock) {
      const mockResult = this.generateMockNotes(params);
      const validatedMock = this.validateAndSanitizeNoteOutput(mockResult.output, validPageNumbers);
      return { output: validatedMock, usage: mockResult.usage };
    }

    const sourceTextWithPages = params.pages
      .map((p) => `[PAGE ${p.pageNumber}]\n${p.text}`)
      .join('\n\n')
      .slice(0, env.AI_MAX_INPUT_TOKENS * 4);

    const exam = (params.targetExam || 'Competitive Exams').toUpperCase();

    const modeInstructions: Record<string, string> = {
      short:
        'Mode: SHORT REVISION NOTES. Provide concise high-yield bullet points, essential definitions, and key facts for rapid pre-exam revision.',
      detailed:
        'Mode: DETAILED COMPREHENSIVE NOTES. Provide thorough hierarchical explanations, definitions, formulas, and analytical context for every topic in the text.',
      chapter_wise:
        'Mode: CHAPTER-WISE / SECTION-WISE NOTES. Organize notes sequentially by page/section progression ([PAGE N]), preserving structural flow, section headings, and page-level citations.',
      key_points:
        'Mode: HIGH-YIELD KEY POINTS. Focus on exam-critical takeaways, statutory provisions, dates, and factual pointers.',
      definitions:
        'Mode: DEFINITIONS & TERMINOLOGY. Focus on extracting exact terms, concepts, and formal definitions from the text.',
    };

    const systemPrompt = `You are a high-level educational content developer creating English-only revision notes for Indian competitive exam aspirants (${exam}).
Generate structured study notes strictly grounded in the provided document pages.
Source Document: "${params.documentTitle}"
Requested Note Format: ${params.noteType}
${modeInstructions[params.noteType] || modeInstructions.detailed}
${params.customFocus ? `Special Focus: ${params.customFocus}` : ''}
Available Valid Page Numbers: [${validPageNumbers.join(', ')}]

Strict Grounding & Quality Rules:
1. Language: Output strictly in English only.
2. Source Grounding: ONLY use information explicitly stated in the source text. Do NOT invent outside facts or unsupported claims.
3. Missing Information: If certain facts are missing from the text, state that the source does not provide them.
4. Citations: Include page references for every concept using ONLY the page numbers present in [${validPageNumbers.join(', ')}]. Never invent page numbers.
5. Structure: Output clean markdown format with hierarchical headings (##, ###) and non-repetitive bullet points.
6. Extract definitions and formulas into the structured JSON arrays when present in the text.
7. Return valid JSON adhering to the following schema:
{
  "title": "Clear concise title",
  "content": "Full formatted markdown notes with headings and bullet points (at least 40 chars)",
  "keyPoints": ["Bullet 1 with citation", "Bullet 2 with citation"],
  "definitions": [{"term": "term", "explanation": "definition"}],
  "formulas": [{"name": "formula name", "formula": "formula string", "context": "usage"}],
  "pageReferences": [${validPageNumbers.join(', ')}]
}`;

    if (env.AI_PROVIDER === 'gemini') {
      const response = await this.executeGeminiGeneration(
        `${systemPrompt}\n\nSource Text:\n\n${sourceTextWithPages}`,
        { maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS, temperature: 0.2 }
      );

      const raw = response.text || '';
      const parsed = this.parseJsonSafely(raw);
      const validated = this.validateAndSanitizeNoteOutput(parsed, validPageNumbers);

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

      const raw = response.choices[0]?.message?.content || '';
      const parsed = this.parseJsonSafely(raw);
      const validated = this.validateAndSanitizeNoteOutput(parsed, validPageNumbers);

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

    const { validPageNumbers } = this.validateSourcePagesSufficiency(params.pages, 'summary');

    if (isMock) {
      const mockResult = this.generateMockSummary(params);
      const validatedMock = this.validateAndSanitizeSummaryOutput(
        mockResult.output,
        validPageNumbers
      );
      return { output: validatedMock, usage: mockResult.usage };
    }

    const sourceTextWithPages = params.pages
      .map((p) => `[PAGE ${p.pageNumber}]\n${p.text}`)
      .join('\n\n')
      .slice(0, env.AI_MAX_INPUT_TOKENS * 4);

    const exam = (params.targetExam || 'Competitive Exams').toUpperCase();

    const systemPrompt = `You are a professional educational summarizer for Indian competitive examinations (${exam}).
Produce an English-only grounded summary for the source text.
Source Document: "${params.documentTitle}"
Summary Format: ${params.summaryType}
Available Valid Page Numbers: [${validPageNumbers.join(', ')}]

Rules:
1. Language: Output strictly in English only.
2. Ground every statement exclusively on the uploaded text.
3. List page numbers where concepts originate, using ONLY page numbers from [${validPageNumbers.join(', ')}]. Never invent page numbers.
4. Avoid repetition, editorializing, or adding unsubstantiated claims.
5. Output JSON adhering to this schema:
{
  "title": "Title of summary",
  "content": "Paragraphs or bullet points summarizing the text (at least 40 chars)",
  "keyTakeaways": ["Key point 1", "Key point 2"],
  "pageReferences": [${validPageNumbers.join(', ')}]
}`;

    if (env.AI_PROVIDER === 'gemini') {
      const response = await this.executeGeminiGeneration(
        `${systemPrompt}\n\nSource Text:\n\n${sourceTextWithPages}`,
        { maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS, temperature: 0.2 }
      );

      const raw = response.text || '';
      const parsed = this.parseJsonSafely(raw);
      const validated = this.validateAndSanitizeSummaryOutput(parsed, validPageNumbers);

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

      const raw = response.choices[0]?.message?.content || '';
      const parsed = this.parseJsonSafely(raw);
      const validated = this.validateAndSanitizeSummaryOutput(parsed, validPageNumbers);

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

    if (![5, 10, 15, 20].includes(params.numQuestions)) {
      const err: any = new Error(
        `Invalid question count (${params.numQuestions}). Supported question counts are 5, 10, 15, or 20.`
      );
      err.statusCode = 400;
      err.isPermanent = true;
      throw err;
    }

    if (!isMock && !this.isConfigured()) {
      const providerName = env.AI_PROVIDER === 'gemini' ? 'Gemini' : 'OpenAI';
      const keyName = env.AI_PROVIDER === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY';
      const err: any = new Error(
        `${providerName} API key is not configured. Please set ${keyName} in server/.env to enable live AI generation.`
      );
      err.statusCode = 503;
      throw err;
    }

    const { validPageNumbers } = this.validateSourcePagesSufficiency(params.pages, 'quiz');

    if (isMock) {
      const mockResult = this.generateMockQuiz(params);
      const validatedMock = this.validateAndSanitizeQuizQuestions(
        mockResult.output,
        validPageNumbers,
        params.numQuestions
      );
      return { output: validatedMock, usage: mockResult.usage };
    }

    const sourceTextWithPages = params.pages
      .map((p) => `[PAGE ${p.pageNumber}]\n${p.text}`)
      .join('\n\n')
      .slice(0, env.AI_MAX_INPUT_TOKENS * 4);

    const exam = (params.targetExam || 'Competitive Exams').toUpperCase();

    const systemPrompt = `You are an expert assessment developer and question setter for Indian competitive examinations (${exam}).
Generate exactly ${params.numQuestions} English-only Multiple Choice Questions (MCQs) strictly grounded in the provided document text chunks.
Source Document: "${params.documentTitle}"
Target Difficulty: ${params.difficulty}
${params.customFocus ? `Focus Topic: ${params.customFocus}` : ''}
Available Valid Page Numbers: [${validPageNumbers.join(', ')}]

Strict Grounding & Formatting Rules:
1. Language: Output strictly in English only.
2. Source Grounding: ONLY formulate questions whose facts are explicitly stated in the source text under the [PAGE N] headers. Do NOT invent outside facts.
3. Options: Every question must have EXACTLY 4 distinct, non-empty, plausible options (index 0, 1, 2, 3).
4. Question Types: Do NOT create True/False, Yes/No, "All of the above", "None of the above", or "Both A and B" options.
5. Single Correct Answer: Exactly ONE option must be unequivocally correct based strictly on the text.
6. "correctOptionIndex" must be the integer index (0, 1, 2, or 3) of the correct answer.
7. Explanation Consistency: Provide a thorough "explanation" that supports the selected correct option and cites the source text.
8. Citation Validity: "sourcePageNumber" must be an integer page number from [${validPageNumbers.join(', ')}] where the fact is found. Do NOT invent page numbers.
9. Output valid JSON adhering to this schema:
{
  "title": "Descriptive Quiz Title",
  "questions": [
    {
      "questionText": "What is ...?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctOptionIndex": 0,
      "explanation": "Explanation citing text on page N...",
      "sourcePageNumber": ${validPageNumbers[0]},
      "difficulty": "medium"
    }
  ]
}`;

    if (env.AI_PROVIDER === 'gemini') {
      const response = await this.executeGeminiGeneration(
        `${systemPrompt}\n\nSource Text:\n\n${sourceTextWithPages}`,
        { maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS, temperature: 0.2 }
      );

      const raw = response.text || '';
      const parsed = this.parseJsonSafely(raw);

      const postProcessed = this.validateAndSanitizeQuizQuestions(
        parsed as AIQuizOutput,
        validPageNumbers,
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

      const raw = response.choices[0]?.message?.content || '';
      const parsed = this.parseJsonSafely(raw);

      const postProcessed = this.validateAndSanitizeQuizQuestions(
        parsed as AIQuizOutput,
        validPageNumbers,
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
   * Check whether a quiz question's explanation contradicts the selected correctOptionIndex.
   * Returns an error description if inconsistent, or null if consistent.
   */
  public static checkExplanationOptionConsistency(
    options: string[],
    correctOptionIndex: number,
    explanation: string
  ): string | null {
    const expTrimmed = explanation.trim();
    const expLower = expTrimmed.toLowerCase();

    // 1. Check if explanation explicitly names an option letter (Option A/B/C/D) that contradicts correctOptionIndex
    const letters = ['a', 'b', 'c', 'd'];
    const expectedLetter = letters[correctOptionIndex];
    const explicitLetterMatch = expLower.match(
      /\b(?:correct\s+(?:answer|option|choice)\s+is\s+(?:option\s+)?|option\s+([a-d])\s+is\s+correct|answer\s*:\s*(?:option\s+)?([a-d])\b)([a-d])?\b/i
    );

    if (explicitLetterMatch) {
      const matchedLetter = (
        explicitLetterMatch[1] ||
        explicitLetterMatch[2] ||
        explicitLetterMatch[3] ||
        ''
      ).toLowerCase();
      if (matchedLetter && matchedLetter !== expectedLetter) {
        return `Explanation explicitly states Option ${matchedLetter.toUpperCase()} is correct, which contradicts correctOptionIndex=${correctOptionIndex} (Option ${expectedLetter.toUpperCase()}).`;
      }
    }

    // 2. Check if explanation explicitly states "<distractor option text> is the correct answer"
    // while not mentioning the actual correct option text
    const correctOptionText = options[correctOptionIndex].trim().toLowerCase();
    for (let idx = 0; idx < options.length; idx++) {
      if (idx === correctOptionIndex) continue;
      const distractorText = options[idx].trim().toLowerCase();
      if (distractorText.length >= 6) {
        const escapedDistractor = distractorText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const distractorClaimRegex = new RegExp(
          `(?:correct\\s+(?:answer|option)\\s+is\\s+["']?${escapedDistractor}|["']?${escapedDistractor}["']?\\s+is\\s+the\\s+correct\\s+(?:answer|option))`,
          'i'
        );
        if (distractorClaimRegex.test(expLower) && !expLower.includes(correctOptionText)) {
          return `Explanation claims distractor option index ${idx} ("${options[idx]}") is the correct answer instead of correctOptionIndex=${correctOptionIndex} ("${options[correctOptionIndex]}").`;
        }
      }
    }

    return null;
  }

  /**
   * Validate, deduplicate and sanitize generated quiz questions with strict structural,
   * option-distinctness, explanation-consistency, and source-page grounding checks.
   */
  public static validateAndSanitizeQuizQuestions(
    rawQuiz: unknown,
    validPageNumbers: number[],
    requestedCount: number
  ): AIQuizOutput {
    if (![5, 10, 15, 20].includes(requestedCount)) {
      throw new Error(
        `Invalid requested question count (${requestedCount}). Must be 5, 10, 15, or 20.`
      );
    }

    if (!rawQuiz || typeof rawQuiz !== 'object') {
      throw new Error('Invalid quiz payload: expected a structured JSON object.');
    }

    const quizObj = rawQuiz as Record<string, any>;
    if (typeof quizObj.title !== 'string' || quizObj.title.trim().length < 3) {
      throw new Error('Invalid quiz payload: missing or invalid quiz title.');
    }

    if (!Array.isArray(quizObj.questions) || quizObj.questions.length === 0) {
      throw new Error('Invalid quiz payload: questions array is missing or empty.');
    }

    const validPagesSet = new Set(validPageNumbers);
    if (validPagesSet.size === 0) {
      throw new Error('Cannot validate quiz questions without valid source page numbers.');
    }

    const seenQuestions = new Set<string>();
    const sanitizedQuestions: AIQuizQuestion[] = [];
    const rejectionReasons: string[] = [];

    const ambiguousOptionPattern =
      /^(?:all\s+of\s+the\s+above|none\s+of\s+the\s+above|both\s+a\s+and\s+b|both\s+\(a\)\s+and\s+\(b\)|a\s+and\s+b\s+both)$/i;

    for (let i = 0; i < quizObj.questions.length; i++) {
      const q = quizObj.questions[i];
      if (!q || typeof q !== 'object') {
        rejectionReasons.push(`Question ${i + 1}: not a valid object.`);
        continue;
      }

      const rawStem = typeof q.questionText === 'string' ? q.questionText.trim() : '';
      if (rawStem.length < 10) {
        rejectionReasons.push(`Question ${i + 1}: questionText is missing or shorter than 10 characters.`);
        continue;
      }

      const normStem = rawStem.toLowerCase().replace(/\s+/g, ' ');
      if (seenQuestions.has(normStem)) {
        rejectionReasons.push(`Question ${i + 1}: duplicate question stem detected ("${rawStem.slice(0, 50)}...").`);
        continue;
      }

      // Check options: must have exactly 4 non-empty distinct strings
      if (!Array.isArray(q.options) || q.options.length !== 4) {
        rejectionReasons.push(
          `Question ${i + 1}: must have exactly 4 options (received ${Array.isArray(q.options) ? q.options.length : 'non-array'}).`
        );
        continue;
      }

      const trimmedOptions: string[] = [];
      let hasInvalidOption = false;
      for (const opt of q.options) {
        if (typeof opt !== 'string' || opt.trim().length === 0) {
          hasInvalidOption = true;
          rejectionReasons.push(`Question ${i + 1}: contains an empty or non-string option.`);
          break;
        }
        const cleanOpt = opt.trim();
        if (ambiguousOptionPattern.test(cleanOpt)) {
          hasInvalidOption = true;
          rejectionReasons.push(`Question ${i + 1}: contains ambiguous meta-option ("${cleanOpt}").`);
          break;
        }
        trimmedOptions.push(cleanOpt);
      }
      if (hasInvalidOption) {
        continue;
      }

      const uniqueOptions = new Set(trimmedOptions.map((o) => o.toLowerCase().replace(/\s+/g, ' ')));
      if (uniqueOptions.size !== 4) {
        rejectionReasons.push(`Question ${i + 1}: all 4 options must be distinct (found duplicate options).`);
        continue;
      }

      // Reject True/False disguised as 4 options
      const tfOptions = trimmedOptions.filter((o) => /^(?:true|false|yes|no)$/i.test(o));
      if (tfOptions.length >= 2) {
        rejectionReasons.push(`Question ${i + 1}: True/False or Yes/No options are not permitted.`);
        continue;
      }

      // Check correctOptionIndex
      if (
        typeof q.correctOptionIndex !== 'number' ||
        !Number.isInteger(q.correctOptionIndex) ||
        q.correctOptionIndex < 0 ||
        q.correctOptionIndex > 3
      ) {
        rejectionReasons.push(
          `Question ${i + 1}: correctOptionIndex must be an integer between 0 and 3 (received ${String(q.correctOptionIndex)}).`
        );
        continue;
      }

      // Check explanation presence and consistency with correctOptionIndex
      const rawExplanation = typeof q.explanation === 'string' ? q.explanation.trim() : '';
      if (rawExplanation.length < 10) {
        rejectionReasons.push(`Question ${i + 1}: explanation is missing or too short (min 10 chars).`);
        continue;
      }

      const consistencyError = this.checkExplanationOptionConsistency(
        trimmedOptions,
        q.correctOptionIndex,
        rawExplanation
      );
      if (consistencyError) {
        rejectionReasons.push(`Question ${i + 1}: ${consistencyError}`);
        continue;
      }

      // Check sourcePageNumber strictly against validPageNumbers
      const pageNum = q.sourcePageNumber;
      if (typeof pageNum !== 'number' || !Number.isInteger(pageNum) || !validPagesSet.has(pageNum)) {
        rejectionReasons.push(
          `Question ${i + 1}: unsupported or fabricated sourcePageNumber (${String(pageNum)}); valid pages are [${validPageNumbers.join(', ')}].`
        );
        continue;
      }

      const difficultyVal =
        q.difficulty === 'easy' || q.difficulty === 'medium' || q.difficulty === 'hard'
          ? q.difficulty
          : 'medium';

      seenQuestions.add(normStem);
      sanitizedQuestions.push({
        questionText: rawStem,
        options: trimmedOptions,
        correctOptionIndex: q.correctOptionIndex,
        explanation: rawExplanation,
        sourcePageNumber: pageNum,
        difficulty: difficultyVal,
      });

      if (sanitizedQuestions.length >= requestedCount) {
        break;
      }
    }

    if (sanitizedQuestions.length < requestedCount) {
      const details =
        rejectionReasons.length > 0 ? ` Details: ${rejectionReasons.slice(0, 3).join(' | ')}` : '';
      throw new Error(
        `AI quiz validation failed: required ${requestedCount} valid questions, but only ${sanitizedQuestions.length} passed quality checks.${details}`
      );
    }

    return {
      title: quizObj.title.trim(),
      questions: sanitizedQuestions,
    };
  }

  /**
   * Extract structured sentences, definitions, and formulas directly from source page text
   * for deterministic offline/mock generation.
   */
  private static extractSourceFactsFromPages(pages: Array<{ pageNumber: number; text: string }>): {
    sentencesWithPages: Array<{ pageNumber: number; sentence: string }>;
    definitions: Array<{ term: string; explanation: string; pageNumber: number }>;
    formulas: Array<{ name: string; formula: string; context: string; pageNumber: number }>;
  } {
    const sentencesWithPages: Array<{ pageNumber: number; sentence: string }> = [];
    const definitions: Array<{ term: string; explanation: string; pageNumber: number }> = [];
    const formulas: Array<{ name: string; formula: string; context: string; pageNumber: number }> = [];

    for (const p of pages) {
      const raw = (p.text || '').replace(/\s+/g, ' ').trim();
      if (!raw) continue;

      // Split into sentences
      const parts = raw
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 15);

      for (const sentence of parts) {
        sentencesWithPages.push({ pageNumber: p.pageNumber, sentence });

        // Extract explicit "Definition of X: Y" or "X is defined as Y"
        const defMatch =
          sentence.match(/Definition of ([^:]+):\s*(.+)/i) ||
          sentence.match(/^([A-Z][A-Za-z0-9\s()-]{2,45})\s+is\s+defined\s+as\s+(.+)/i);
        if (defMatch) {
          const term = defMatch[1].replace(/\(.*\)/, '').trim();
          const explanation = defMatch[2].trim();
          if (term.length >= 2 && explanation.length >= 10) {
            definitions.push({ term, explanation, pageNumber: p.pageNumber });
          }
        }

        // Extract explicit "Formula for X: Y" or "Formula: Y"
        const formulaMatch =
          sentence.match(/Formula for ([^:]+):\s*([^,.]+)/i) ||
          sentence.match(/Formula:\s*([^.]+)/i);
        if (formulaMatch) {
          const isNamed = formulaMatch.length >= 3 && formulaMatch[2];
          const name = isNamed ? formulaMatch[1].trim() : `Equation (Page ${p.pageNumber})`;
          const formulaStr = (isNamed ? formulaMatch[2] : formulaMatch[1]).trim();
          formulas.push({
            name,
            formula: formulaStr,
            context: `Derived from source text on Page ${p.pageNumber}`,
            pageNumber: p.pageNumber,
          });
        }
      }
    }

    return { sentencesWithPages, definitions, formulas };
  }

  /**
   * Deterministic mock note generator grounded in actual extracted page text for testing and offline development
   */
  public static generateMockNotes(params: {
    documentTitle: string;
    pages: Array<{ pageNumber: number; text: string }>;
    noteType: string;
    targetExam?: string;
  }): { output: AINoteOutput; usage: GenerationUsageResult } {
    const pageNumbers = params.pages.map((p) => p.pageNumber);
    const pageRefs = pageNumbers.length > 0 ? pageNumbers : [1];
    const examTitle = (params.targetExam || 'Competitive Exam').toUpperCase();

    const extracted = this.extractSourceFactsFromPages(params.pages);

    const keyPoints: string[] = [];
    for (const item of extracted.sentencesWithPages.slice(0, 12)) {
      keyPoints.push(`${item.sentence} [Page ${item.pageNumber}]`);
    }
    if (keyPoints.length === 0) {
      keyPoints.push(`Key principles extracted from Page ${pageRefs[0]} of ${params.documentTitle}.`);
    }

    const definitions: Array<{ term: string; explanation: string }> = extracted.definitions.map(
      (d) => ({
        term: d.term,
        explanation: `${d.explanation} (Page ${d.pageNumber})`,
      })
    );
    if (definitions.length === 0 && extracted.sentencesWithPages.length > 0) {
      const first = extracted.sentencesWithPages[0];
      definitions.push({
        term: `Core Principle (Page ${first.pageNumber})`,
        explanation: first.sentence,
      });
    }

    const formulas: Array<{ name: string; formula: string; context?: string }> =
      extracted.formulas.map((f) => ({
        name: f.name,
        formula: f.formula,
        context: f.context,
      }));

    const pageSections = params.pages
      .map((p) => {
        const pageSentences = extracted.sentencesWithPages
          .filter((s) => s.pageNumber === p.pageNumber)
          .map((s) => `- ${s.sentence} *(Page ${p.pageNumber})*`)
          .join('\n');
        return `### Page ${p.pageNumber} Study Breakdown\n${pageSentences || `- ${p.text.trim()} *(Page ${p.pageNumber})*`}`;
      })
      .join('\n\n');

    const contentMarkdown =
      `## ${params.noteType === 'detailed' ? 'Comprehensive' : 'Structured'} Revision Notes: ${params.documentTitle} (${examTitle})\n\n` +
      `### 1. Source-Grounded Study Breakdown (Pages ${pageRefs.join(', ')})\n\n` +
      `${pageSections}\n\n` +
      (definitions.length > 0
        ? `### 2. Key Definitions & Concepts\n` +
          definitions.map((d) => `- **${d.term}**: ${d.explanation}`).join('\n') +
          '\n\n'
        : '') +
      (formulas.length > 0
        ? `### 3. Essential Formulas\n` +
          formulas.map((f) => `- **${f.name}**: \`${f.formula}\` — ${f.context}`).join('\n')
        : '');

    const totalInputChars = params.pages.reduce((acc, p) => acc + (p.text?.length || 0), 0);
    const inputTokens = Math.max(120, Math.round(totalInputChars / 4) + 180);
    const outputTokens = Math.max(100, Math.round(contentMarkdown.length / 4));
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
   * Deterministic mock summary generator grounded in actual extracted page text
   */
  public static generateMockSummary(params: {
    documentTitle: string;
    pages: Array<{ pageNumber: number; text: string }>;
    summaryType: string;
    targetExam?: string;
  }): { output: AISummaryOutput; usage: GenerationUsageResult } {
    const pageNumbers = params.pages.map((p) => p.pageNumber);
    const pageRefs = pageNumbers.length > 0 ? pageNumbers : [1];

    const extracted = this.extractSourceFactsFromPages(params.pages);

    const perPageHighlights: string[] = [];
    const keyTakeaways: string[] = [];

    for (const p of params.pages) {
      const pageSentences = extracted.sentencesWithPages.filter(
        (s) => s.pageNumber === p.pageNumber
      );
      if (pageSentences.length > 0) {
        // First 2 sentences go into narrative summary content
        const narrativeSentences = pageSentences
          .slice(0, 2)
          .map((s) => s.sentence)
          .join(' ');
        perPageHighlights.push(`[Page ${p.pageNumber}] ${narrativeSentences}`);

        // Remaining high-yield sentences (with numbers/definitions/facts) go into distinct keyTakeaways
        const remaining = pageSentences.slice(2);
        const takeawayCandidates = remaining.length > 0 ? remaining : pageSentences.slice(0, 1);
        for (const item of takeawayCandidates) {
          keyTakeaways.push(`${item.sentence} (Page ${item.pageNumber})`);
        }
      } else if (p.text.trim()) {
        perPageHighlights.push(`[Page ${p.pageNumber}] ${p.text.trim().slice(0, 200)}`);
      }
    }

    const summaryContent =
      `Executive Summary of "${params.documentTitle}" (Pages ${pageRefs.join(', ')}):\n\n` +
      perPageHighlights.join('\n\n');

    if (keyTakeaways.length === 0) {
      keyTakeaways.push(
        `Core concepts summarized from ${params.documentTitle} across pages ${pageRefs.join(', ')}.`
      );
    }

    const totalInputChars = params.pages.reduce((acc, p) => acc + (p.text?.length || 0), 0);
    const inputTokens = Math.max(100, Math.round(totalInputChars / 4) + 150);
    const outputTokens = Math.max(80, Math.round(summaryContent.length / 4));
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
   * Deterministic mock quiz generator grounded in actual extracted page sentences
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

    const extracted = this.extractSourceFactsFromPages(params.pages);
    const questions: AIQuizQuestion[] = [];
    const count = params.numQuestions || 5;

    // Group extracted sentences by page for round-robin page coverage
    const sentencesByPage = new Map<number, Array<{ pageNumber: number; sentence: string }>>();
    for (const p of pageRefs) {
      sentencesByPage.set(
        p,
        extracted.sentencesWithPages.filter((s) => s.pageNumber === p)
      );
    }

    for (let i = 1; i <= count; i++) {
      const targetPage = pageRefs[(i - 1) % pageRefs.length];
      const pagePool = sentencesByPage.get(targetPage) || [];
      const poolIndex = Math.floor((i - 1) / pageRefs.length);
      const factEntry =
        pagePool.length > 0
          ? pagePool[poolIndex % pagePool.length]
          : extracted.sentencesWithPages.length > 0
          ? extracted.sentencesWithPages[(i - 1) % extracted.sentencesWithPages.length]
          : null;

      const resolvedPage = factEntry ? factEntry.pageNumber : targetPage;
      const factStatement = factEntry
        ? factEntry.sentence.slice(0, 220)
        : `Key concept ${i} represents the primary statutory principle defined on Page ${resolvedPage}.`;

      // Extract distinctive subject phrase from factStatement so each question stem is distinct
      const topicWords = factStatement
        .replace(/[^A-Za-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .slice(0, 5)
        .join(' ');

      const correctIdx = (i - 1) % 4;
      const distractors = [
        `The source text states that this provision was permanently repealed in 1901 (contradicts Page ${resolvedPage}).`,
        `The source text restricts this principle exclusively to private international corporations (unsupported by Page ${resolvedPage}).`,
        `The source text declares that this rule has zero applicability or quantitative effect (contradicts Page ${resolvedPage}).`,
      ];

      const options: string[] = [];
      let dIdx = 0;
      for (let optPos = 0; optPos < 4; optPos++) {
        if (optPos === correctIdx) {
          options.push(factStatement);
        } else {
          options.push(distractors[dIdx++]);
        }
      }

      questions.push({
        questionText: `Regarding "${topicWords || `Concept ${i}`}" on Page ${resolvedPage} of ${params.documentTitle} (Item ${i}), which statement is verified by the source text?`,
        options,
        correctOptionIndex: correctIdx,
        explanation: `According to Page ${resolvedPage} of ${params.documentTitle}, the source explicitly states: "${factStatement}"`,
        sourcePageNumber: resolvedPage,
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

    const totalInputChars = params.pages.reduce((acc, p) => acc + (p.text?.length || 0), 0);
    const inputTokens = Math.max(150, Math.round(totalInputChars / 4) + 200);
    const outputTokens = Math.max(180, questions.length * 90);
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
