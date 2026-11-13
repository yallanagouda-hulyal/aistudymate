import { apiClient } from './api';
import {
  DocumentItem,
  DocumentListResponse,
  DocumentDetailResponse,
  DocumentUploadResponse,
} from '../types/document';

export interface UploadProgressCallback {
  (percentage: number): void;
}

export const documentApi = {
  /**
   * Upload a PDF study document with upload progress tracking
   */
  async uploadDocument(
    file: File,
    onProgress?: UploadProgressCallback
  ): Promise<DocumentItem> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await apiClient.post<DocumentUploadResponse>(
      '/documents/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total && onProgress) {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            onProgress(percentCompleted);
          }
        },
      }
    );

    return res.data.data.document;
  },

  /**
   * List all documents belonging to current authenticated student
   */
  async listDocuments(): Promise<DocumentItem[]> {
    const res = await apiClient.get<DocumentListResponse>('/documents');
    return res.data.data.documents;
  },

  /**
   * Get single document details including page metadata breakdown
   */
  async getDocument(id: string): Promise<DocumentDetailResponse['data']['document']> {
    const res = await apiClient.get<DocumentDetailResponse>(`/documents/${id}`);
    return res.data.data.document;
  },

  /**
   * Download the original PDF document file as a blob and trigger browser download
   */
  async downloadDocumentFile(id: string, fileName: string): Promise<void> {
    const res = await apiClient.get(`/documents/${id}/file`, {
      responseType: 'blob',
    });

    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  /**
   * Fetch PDF blob and return an object URL for embedded preview
   */
  async getPreviewBlobUrl(id: string): Promise<string> {
    const res = await apiClient.get(`/documents/${id}/file`, {
      responseType: 'blob',
    });
    return window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  },

  /**
   * Delete document by ID
   */
  async deleteDocument(id: string): Promise<void> {
    await apiClient.delete(`/documents/${id}`);
  },
};
