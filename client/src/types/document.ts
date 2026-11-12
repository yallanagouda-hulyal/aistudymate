export type ProcessingStatus = 'pending' | 'processing' | 'ready' | 'failed';

export interface PageMetadata {
  pageNumber: number;
  wordCount: number;
  charCount: number;
  previewText: string;
}

export interface DocumentItem {
  _id: string;
  originalFileName: string;
  fileSize: number;
  pageCount: number;
  processingStatus: ProcessingStatus;
  pageMetadata?: PageMetadata[];
  createdAt: string;
  updatedAt?: string;
}

export interface DocumentListResponse {
  success: boolean;
  data: {
    documents: DocumentItem[];
  };
}

export interface DocumentDetailResponse {
  success: boolean;
  data: {
    document: DocumentItem & {
      contentHash?: string;
      pageMetadata: PageMetadata[];
    };
  };
}

export interface DocumentUploadResponse {
  success: boolean;
  message: string;
  data: {
    document: DocumentItem;
  };
}
