export type NoteType =
  | 'detailed'
  | 'short'
  | 'chapter_wise'
  | 'key_points'
  | 'definitions';

export type SummaryType = 'short' | 'detailed' | 'key_takeaways' | 'revision';

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface PageRangeConfig {
  startPage?: number;
  endPage?: number;
  allPages?: boolean;
}

export interface AIJob {
  _id: string;
  studentId: string;
  documentId: string;
  jobType: 'notes' | 'summary';
  configuration: {
    noteType?: NoteType;
    summaryType?: SummaryType;
    pageRange?: PageRangeConfig;
    targetExam?: string;
    customFocus?: string;
  };
  status: JobStatus;
  progressPercentage: number;
  resultId?: string;
  errorMessage?: string;
  attempts: number;
  maxAttempts: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedCost: number;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  _id: string;
  studentId: string;
  documentId?: {
    _id: string;
    originalFileName: string;
    pageCount: number;
  } | string;
  title: string;
  noteType: NoteType;
  content: string;
  contentMarkdown?: string;
  keyPoints: string[];
  definitions: Array<{ term: string; explanation: string }>;
  formulas: Array<{ name: string; formula: string; context?: string }>;
  pageReferences: number[];
  createdAt: string;
  updatedAt: string;
}

export interface SummaryItem {
  _id: string;
  studentId: string;
  documentId?: {
    _id: string;
    originalFileName: string;
    pageCount: number;
  } | string;
  title: string;
  summaryType: SummaryType;
  content: string;
  summaryText?: string;
  keyTakeaways: string[];
  pageReferences: number[];
  createdAt: string;
  updatedAt: string;
}

export interface GenerateNotesRequest {
  documentId: string;
  noteType: NoteType;
  pageRange?: PageRangeConfig;
  targetExam?: string;
  customFocus?: string;
}

export interface GenerateSummaryRequest {
  documentId: string;
  summaryType: SummaryType;
  pageRange?: PageRangeConfig;
  targetExam?: string;
}

export interface AIJobResponse {
  success: boolean;
  message: string;
  data: {
    job: AIJob;
    isDuplicate?: boolean;
  };
}

export interface JobStatusResponse {
  success: boolean;
  data: {
    job: AIJob;
  };
}

export interface NoteListResponse {
  success: boolean;
  data: {
    notes: NoteItem[];
  };
}

export interface NoteDetailResponse {
  success: boolean;
  data: {
    note: NoteItem;
  };
}

export interface SummaryListResponse {
  success: boolean;
  data: {
    summaries: SummaryItem[];
  };
}

export interface SummaryDetailResponse {
  success: boolean;
  data: {
    summary: SummaryItem;
  };
}
