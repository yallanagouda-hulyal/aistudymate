import { apiClient } from './api';
import {
  CreateConversationRequest,
  CreateConversationResponse,
  ListConversationsResponse,
  GetConversationResponse,
  SendTutorMessageRequest,
  SendTutorMessageResponse,
  DeleteConversationResponse,
  TutorConversation,
  TutorMessage,
} from '../types/tutor';

export class TutorApiError extends Error {
  public statusCode?: number;
  public details?: any;

  constructor(message: string, statusCode?: number, details?: any) {
    super(message);
    this.name = 'TutorApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Service client for AI Study Tutor endpoints (/api/ai/tutor/*)
 */
export const tutorApi = {
  /**
   * Create a new tutor conversation for a study document
   * POST /api/ai/tutor/conversations
   */
  async createConversation(data: CreateConversationRequest): Promise<TutorConversation> {
    try {
      const response = await apiClient.post<CreateConversationResponse>(
        '/ai/tutor/conversations',
        data
      );
      if (!response.data.success || !response.data.data?.conversation) {
        throw new TutorApiError(
          response.data.message || 'Failed to create conversation',
          response.status
        );
      }
      return response.data.data.conversation;
    } catch (err: any) {
      const message =
        err.response?.data?.error?.message ||
        err.message ||
        'Failed to create conversation. Please try again.';
      const statusCode = err.response?.status;
      const details = err.response?.data?.error?.details;
      throw new TutorApiError(message, statusCode, details);
    }
  },

  /**
   * List all conversations for the student, optionally filtered by documentId
   * GET /api/ai/tutor/conversations?documentId=...
   */
  async listConversations(documentId?: string): Promise<TutorConversation[]> {
    try {
      const params = documentId ? { documentId } : {};
      const response = await apiClient.get<ListConversationsResponse>(
        '/ai/tutor/conversations',
        { params }
      );
      if (!response.data.success || !Array.isArray(response.data.data?.conversations)) {
        throw new TutorApiError('Failed to list conversations', response.status);
      }
      return response.data.data.conversations;
    } catch (err: any) {
      const message =
        err.response?.data?.error?.message ||
        err.message ||
        'Failed to retrieve conversations.';
      const statusCode = err.response?.status;
      throw new TutorApiError(message, statusCode);
    }
  },

  /**
   * Get conversation details and recent message history
   * GET /api/ai/tutor/conversations/:id?limit=50
   */
  async getConversation(
    id: string,
    limit: number = 50
  ): Promise<{ conversation: TutorConversation; messages: TutorMessage[] }> {
    try {
      const response = await apiClient.get<GetConversationResponse>(
        `/ai/tutor/conversations/${encodeURIComponent(id)}`,
        { params: { limit } }
      );
      if (!response.data.success || !response.data.data?.conversation) {
        throw new TutorApiError('Failed to load conversation history', response.status);
      }
      return {
        conversation: response.data.data.conversation,
        messages: response.data.data.messages || [],
      };
    } catch (err: any) {
      const message =
        err.response?.data?.error?.message ||
        err.message ||
        'Failed to load conversation history.';
      const statusCode = err.response?.status;
      throw new TutorApiError(message, statusCode);
    }
  },

  /**
   * Send student question to AI Tutor and receive grounded response
   * POST /api/ai/tutor/conversations/:id/messages
   */
  async sendMessage(
    id: string,
    content: string
  ): Promise<{ userMessage: TutorMessage; assistantMessage: TutorMessage }> {
    try {
      const payload: SendTutorMessageRequest = { content };
      const response = await apiClient.post<SendTutorMessageResponse>(
        `/ai/tutor/conversations/${encodeURIComponent(id)}/messages`,
        payload
      );
      if (
        !response.data.success ||
        !response.data.data?.userMessage ||
        !response.data.data?.assistantMessage
      ) {
        throw new TutorApiError(
          response.data.message || 'Failed to generate tutor response',
          response.status
        );
      }
      return {
        userMessage: response.data.data.userMessage,
        assistantMessage: response.data.data.assistantMessage,
      };
    } catch (err: any) {
      const message =
        err.response?.data?.error?.message ||
        err.message ||
        'Failed to get a response from the AI Tutor. Please try again.';
      const statusCode = err.response?.status;
      const details = err.response?.data?.error?.details;
      throw new TutorApiError(message, statusCode, details);
    }
  },

  /**
   * Delete a conversation and cascade remove its messages
   * DELETE /api/ai/tutor/conversations/:id
   */
  async deleteConversation(id: string): Promise<void> {
    try {
      const response = await apiClient.delete<DeleteConversationResponse>(
        `/ai/tutor/conversations/${encodeURIComponent(id)}`
      );
      if (!response.data.success) {
        throw new TutorApiError(
          response.data.message || 'Failed to delete conversation',
          response.status
        );
      }
    } catch (err: any) {
      const message =
        err.response?.data?.error?.message ||
        err.message ||
        'Failed to delete conversation.';
      const statusCode = err.response?.status;
      throw new TutorApiError(message, statusCode);
    }
  },
};
