import { apiClient } from './api';
import {
  AIJob,
  AIJobResponse,
  JobStatusResponse,
  NoteItem,
  NoteListResponse,
  NoteDetailResponse,
  SummaryItem,
  SummaryListResponse,
  SummaryDetailResponse,
  GenerateNotesRequest,
  GenerateSummaryRequest,
  GenerateQuizRequest,
  SubmitQuizAttemptRequest,
  StartQuizAttemptRequest,
  StartQuizAttemptResponse,
  ActiveQuizAttemptResponse,
  PatchAttemptProgressRequest,
  PatchAttemptProgressResponse,
  QuizItem,
  QuizTestType,
  QuizListResponse,
  QuizDetailResponse,
  SubmitQuizAttemptResponse,
  QuizAttemptsResponse,
  QuizAttemptItem,
  QuizQuestionItem,
  MindMapItem,
  GenerateMindMapRequest,
  MindMapListResponse,
  MindMapDetailResponse,
  FlashcardItem,
  FlashcardDeckSummary,
  GenerateFlashcardsRequest,
  ReviewFlashcardRequest,
  ReviewFlashcardResponse,
  FlashcardsListResponse,
  FlashcardDecksResponse,
  DueFlashcardsResponse,
  FlashcardDetailResponse,
  FlashcardHistoryResponse,
  FlashcardReviewLogItem,
} from '../types/ai';

export class AIJobTimeoutError extends Error {
  public job?: AIJob;
  constructor(message: string, job?: AIJob) {
    super(message);
    this.name = 'AIJobTimeoutError';
    this.job = job;
  }
}

export const aiApi = {
  /**
   * Queue a new AI Notes generation job
   */
  async generateNotes(payload: GenerateNotesRequest): Promise<AIJob> {
    const res = await apiClient.post<AIJobResponse>('/ai/notes/generate', payload);
    return res.data.data.job;
  },

  /**
   * Queue a new AI Summary generation job
   */
  async generateSummary(payload: GenerateSummaryRequest): Promise<AIJob> {
    const res = await apiClient.post<AIJobResponse>('/ai/summaries/generate', payload);
    return res.data.data.job;
  },

  /**
   * Get single AI Job status
   */
  async getJobStatus(jobId: string): Promise<AIJob> {
    const res = await apiClient.get<JobStatusResponse>(`/ai/jobs/${jobId}`);
    return res.data.data.job;
  },

  /**
   * Helper to poll AI job status until completion or failure
   */
  async pollJobUntilDone(
    jobId: string,
    onProgress?: (job: AIJob) => void,
    intervalMs = 1500,
    maxWaitMs = 120000
  ): Promise<AIJob> {
    const startTime = Date.now();
    let lastJob: AIJob | undefined;

    while (Date.now() - startTime < maxWaitMs) {
      const job = await this.getJobStatus(jobId);
      lastJob = job;
      if (onProgress) {
        onProgress(job);
      }

      if (job.status === 'completed' || job.status === 'failed') {
        return job;
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }

    throw new AIJobTimeoutError(
      'AI generation timed out. The job is still processing in the background.',
      lastJob
    );
  },

  /**
   * Notes management
   */
  async listNotes(documentId?: string): Promise<NoteItem[]> {
    const params = documentId ? { documentId } : {};
    const res = await apiClient.get<NoteListResponse>('/ai/notes', { params });
    return res.data.data.notes;
  },

  async getNote(id: string): Promise<NoteItem> {
    const res = await apiClient.get<NoteDetailResponse>(`/ai/notes/${id}`);
    return res.data.data.note;
  },

  async updateNote(id: string, updates: { title?: string; content?: string; keyPoints?: string[] }): Promise<NoteItem> {
    const res = await apiClient.patch<NoteDetailResponse>(`/ai/notes/${id}`, updates);
    return res.data.data.note;
  },

  async deleteNote(id: string): Promise<void> {
    await apiClient.delete(`/ai/notes/${id}`);
  },

  /**
   * Summaries management
   */
  async listSummaries(documentId?: string): Promise<SummaryItem[]> {
    const params = documentId ? { documentId } : {};
    const res = await apiClient.get<SummaryListResponse>('/ai/summaries', { params });
    return res.data.data.summaries;
  },

  async getSummary(id: string): Promise<SummaryItem> {
    const res = await apiClient.get<SummaryDetailResponse>(`/ai/summaries/${id}`);
    return res.data.data.summary;
  },

  async deleteSummary(id: string): Promise<void> {
    await apiClient.delete(`/ai/summaries/${id}`);
  },

  /**
   * Quizzes management
   */
  async generateQuiz(payload: GenerateQuizRequest): Promise<AIJob> {
    const res = await apiClient.post<AIJobResponse>('/ai/quizzes/generate', payload);
    return res.data.data.job;
  },

  async listQuizzes(
    paramsOrDocId?: string | { documentId?: string; testType?: QuizTestType }
  ): Promise<QuizItem[]> {
    const params =
      typeof paramsOrDocId === 'string'
        ? { documentId: paramsOrDocId }
        : paramsOrDocId || {};
    const res = await apiClient.get<QuizListResponse>('/ai/quizzes', { params });
    return res.data.data.quizzes;
  },

  async getQuiz(
    id: string,
    includeAnswers = false
  ): Promise<{ quiz: QuizItem; answersIncluded?: boolean }> {
    const res = await apiClient.get<QuizDetailResponse>(`/ai/quizzes/${id}`, {
      params: includeAnswers ? { includeAnswers: 'true' } : {},
    });
    return {
      quiz: res.data.data.quiz,
      answersIncluded: res.data.data.answersIncluded,
    };
  },

  async startQuizAttempt(
    id: string,
    payload?: StartQuizAttemptRequest
  ): Promise<StartQuizAttemptResponse['data']> {
    const res = await apiClient.post<StartQuizAttemptResponse>(
      `/ai/quizzes/${id}/start`,
      payload || {}
    );
    return res.data.data;
  },

  async getActiveAttempt(
    id: string
  ): Promise<ActiveQuizAttemptResponse['data']['activeAttempt']> {
    const res = await apiClient.get<ActiveQuizAttemptResponse>(
      `/ai/quizzes/${id}/active-attempt`
    );
    return res.data.data.activeAttempt;
  },

  async saveAttemptProgress(
    id: string,
    attemptId: string,
    payload: PatchAttemptProgressRequest
  ): Promise<PatchAttemptProgressResponse['data']> {
    const res = await apiClient.patch<PatchAttemptProgressResponse>(
      `/ai/quizzes/${id}/attempts/${attemptId}/progress`,
      payload
    );
    return res.data.data;
  },

  async submitQuizAttempt(
    id: string,
    payload: SubmitQuizAttemptRequest
  ): Promise<{ attempt: QuizAttemptItem; questions: QuizQuestionItem[] }> {
    const res = await apiClient.post<SubmitQuizAttemptResponse>(
      `/ai/quizzes/${id}/submit`,
      payload
    );
    return {
      attempt: res.data.data.attempt,
      questions: res.data.data.questions,
    };
  },

  async listQuizAttempts(id: string): Promise<QuizAttemptItem[]> {
    const res = await apiClient.get<QuizAttemptsResponse>(`/ai/quizzes/${id}/attempts`);
    return res.data.data.attempts;
  },

  async deleteQuiz(id: string): Promise<void> {
    await apiClient.delete(`/ai/quizzes/${id}`);
  },

  /**
   * Mind Maps management
   */
  async generateMindMap(payload: GenerateMindMapRequest): Promise<AIJob> {
    const res = await apiClient.post<AIJobResponse>('/ai/mindmaps/generate', payload);
    return res.data.data.job;
  },

  async listMindMaps(documentId?: string): Promise<MindMapItem[]> {
    const params = documentId ? { documentId } : {};
    const res = await apiClient.get<MindMapListResponse>('/ai/mindmaps', { params });
    return res.data.data.mindMaps;
  },

  async getMindMap(id: string): Promise<MindMapItem> {
    const res = await apiClient.get<MindMapDetailResponse>(`/ai/mindmaps/${id}`);
    return res.data.data.mindMap;
  },

  async deleteMindMap(id: string): Promise<void> {
    await apiClient.delete(`/ai/mindmaps/${id}`);
  },

  /**
   * Flashcards & Spaced Repetition management
   */
  async generateFlashcards(payload: GenerateFlashcardsRequest): Promise<AIJob> {
    const res = await apiClient.post<AIJobResponse>('/ai/flashcards/generate', payload);
    return res.data.data.job;
  },

  async listFlashcards(params?: {
    documentId?: string;
    deckName?: string;
    isBookmarked?: boolean;
    difficulty?: string;
    state?: string;
  }): Promise<FlashcardItem[]> {
    const res = await apiClient.get<FlashcardsListResponse>('/ai/flashcards', { params });
    return res.data.data.flashcards;
  },

  async listFlashcardDecks(): Promise<FlashcardDeckSummary[]> {
    const res = await apiClient.get<FlashcardDecksResponse>('/ai/flashcards/decks');
    return res.data.data.decks;
  },

  async getDueFlashcards(params?: { deckName?: string; limit?: number }): Promise<FlashcardItem[]> {
    const res = await apiClient.get<DueFlashcardsResponse>('/ai/flashcards/due', { params });
    return res.data.data.dueCards;
  },

  async getFlashcard(id: string): Promise<FlashcardItem> {
    const res = await apiClient.get<FlashcardDetailResponse>(`/ai/flashcards/${id}`);
    return res.data.data.flashcard;
  },

  async updateFlashcard(
    id: string,
    payload: {
      frontQuestion?: string;
      backAnswer?: string;
      explanation?: string;
      isBookmarked?: boolean;
    }
  ): Promise<FlashcardItem> {
    const res = await apiClient.patch<FlashcardDetailResponse>(`/ai/flashcards/${id}`, payload);
    return res.data.data.flashcard;
  },

  async reviewFlashcard(
    id: string,
    payload: ReviewFlashcardRequest
  ): Promise<ReviewFlashcardResponse['data']> {
    const res = await apiClient.post<ReviewFlashcardResponse>(`/ai/flashcards/${id}/review`, payload);
    return res.data.data;
  },

  async deleteFlashcard(id: string): Promise<void> {
    await apiClient.delete(`/ai/flashcards/${id}`);
  },

  async getFlashcardReviewHistory(id: string): Promise<FlashcardReviewLogItem[]> {
    const res = await apiClient.get<FlashcardHistoryResponse>(`/ai/flashcards/${id}/history`);
    return res.data.data.history;
  },

  async deleteFlashcardDeck(deckName: string): Promise<void> {
    await apiClient.delete(`/ai/flashcards/decks/${encodeURIComponent(deckName)}`);
  },
};
