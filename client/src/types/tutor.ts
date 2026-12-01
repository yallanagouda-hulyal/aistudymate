/**
 * Type definitions for AI StudyMate — Feature 7: AI Study Tutor
 */

export interface TutorMessageTokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface TutorMessage {
  _id: string;
  conversationId: string;
  studentId: string;
  role: 'user' | 'assistant';
  content: string;
  citedPages: number[];
  retrievedPageReferences: number[];
  confidence: 'high' | 'medium' | 'low';
  grounded: boolean;
  tokenUsage?: TutorMessageTokenUsage;
  createdAt: string;
  updatedAt: string;
}

export interface TutorConversationDocument {
  _id: string;
  originalFileName: string;
  pageCount?: number;
  targetExam?: string;
}

export interface TutorConversation {
  _id: string;
  studentId: string;
  documentId: string | TutorConversationDocument;
  title: string;
  messageCount: number;
  lastInteractionAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConversationRequest {
  documentId: string;
  title?: string;
}

export interface CreateConversationResponse {
  success: boolean;
  message: string;
  data: {
    conversation: TutorConversation;
  };
}

export interface ListConversationsResponse {
  success: boolean;
  data: {
    conversations: TutorConversation[];
  };
}

export interface GetConversationResponse {
  success: boolean;
  data: {
    conversation: TutorConversation;
    messages: TutorMessage[];
  };
}

export interface SendTutorMessageRequest {
  content: string;
}

export interface SendTutorMessageResponse {
  success: boolean;
  message: string;
  data: {
    userMessage: TutorMessage;
    assistantMessage: TutorMessage;
  };
}

export interface DeleteConversationResponse {
  success: boolean;
  message: string;
}
