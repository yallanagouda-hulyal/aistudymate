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
};
