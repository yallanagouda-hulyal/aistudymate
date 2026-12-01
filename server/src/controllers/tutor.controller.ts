import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { TutorConversation, TutorMessage } from '../models/TutorConversation.js';
import { DocumentModel } from '../models/Document.js';
import { TutorRagService } from '../services/tutorRag.service.js';
import { AIProviderService } from '../services/aiProvider.service.js';
import {
  createConversationSchema,
  listConversationsQuerySchema,
  getConversationQuerySchema,
  sendTutorMessageSchema,
} from '../validators/tutor.validator.js';
import { sanitizeErrorMessage, sanitizeSecretStrings } from '../utils/sanitizer.js';

export class TutorController {
  /**
   * POST /api/ai/tutor/conversations
   * Create a new tutor conversation for a study document
   */
  public static async createConversation(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const validation = createConversationSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid conversation settings.',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const { documentId, title } = validation.data;

      // Verify document ownership and non-deleting status
      const document = await DocumentModel.findOne({
        _id: documentId,
        studentId: student._id,
        isDeleting: { $ne: true },
      }).select('_id originalFileName');

      if (!document) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Document not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      const conversationTitle =
        title && title.trim().length > 0
          ? title.trim()
          : `Study Session: ${document.originalFileName}`;

      const conversation = await TutorConversation.create({
        studentId: student._id,
        documentId: document._id,
        title: conversationTitle,
        messageCount: 0,
        lastInteractionAt: new Date(),
      });

      res.status(201).json({
        success: true,
        message: 'Tutor conversation created successfully.',
        data: {
          conversation,
        },
      });
    } catch (err: unknown) {
      console.error('Create conversation error:', sanitizeErrorMessage(err));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to create tutor conversation.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/tutor/conversations
   * List all conversations for the authenticated student (optionally filtered by document)
   */
  public static async listConversations(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const queryValidation = listConversationsQuerySchema.safeParse(req.query);

      if (!queryValidation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid query parameters.',
            details: queryValidation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const filter: Record<string, unknown> = {
        studentId: student._id,
      };

      if (queryValidation.data.documentId) {
        filter.documentId = queryValidation.data.documentId;
      }

      const conversations = await TutorConversation.find(filter)
        .populate('documentId', '_id originalFileName pageCount')
        .sort({ lastInteractionAt: -1 });

      res.status(200).json({
        success: true,
        data: {
          conversations,
        },
      });
    } catch (err: unknown) {
      console.error('List conversations error:', sanitizeErrorMessage(err));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve conversations.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/tutor/conversations/:id
   * Retrieve conversation details and recent message history
   */
  public static async getConversation(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid conversation ID format.',
            statusCode: 400,
          },
        });
        return;
      }

      const conversation = await TutorConversation.findOne({
        _id: id,
        studentId: student._id,
      }).populate('documentId', '_id originalFileName pageCount');

      if (!conversation) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Conversation not found or you do not have permission to view it.',
            statusCode: 404,
          },
        });
        return;
      }

      const queryValidation = getConversationQuerySchema.safeParse(req.query);
      const limit = queryValidation.success ? queryValidation.data.limit : 50;

      const messages = await TutorMessage.find({
        conversationId: conversation._id,
        studentId: student._id,
      })
        .sort({ createdAt: 1 })
        .limit(limit);

      res.status(200).json({
        success: true,
        data: {
          conversation,
          messages,
        },
      });
    } catch (err: unknown) {
      console.error('Get conversation error:', sanitizeErrorMessage(err));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve conversation history.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * POST /api/ai/tutor/conversations/:id/messages
   * Submit a student question, perform lexical RAG retrieval, generate grounded answer, and persist
   */
  public static async sendMessage(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid conversation ID format.',
            statusCode: 400,
          },
        });
        return;
      }

      const validation = sendTutorMessageSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid message payload.',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const { content } = validation.data;

      // 1. Verify conversation ownership
      const conversation = await TutorConversation.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!conversation) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Conversation not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      // 2. Verify associated document ownership and active status
      const document = await DocumentModel.findOne({
        _id: conversation.documentId,
        studentId: student._id,
        isDeleting: { $ne: true },
      }).select('_id originalFileName pageCount');

      if (!document) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Associated study document not found or has been deleted.',
            statusCode: 404,
          },
        });
        return;
      }

      // 3. Fetch recent conversation history for multi-turn follow-up context (last 6 messages)
      const rawHistory = await TutorMessage.find({
        conversationId: conversation._id,
        studentId: student._id,
      })
        .sort({ createdAt: -1 })
        .limit(6);

      const conversationHistory = rawHistory.reverse().map((m) => ({
        role: m.role,
        content: m.content,
      }));

      // 4. Retrieve top relevant pages using BM25 lexical ranking
      let retrievedPages = await TutorRagService.retrieveRelevantPages({
        documentId: document._id,
        studentId: student._id,
        query: content,
        topK: 5,
      });

      // Contextual query expansion for follow-up turns when initial search has zero hits
      // Only trigger if the question contains anaphora / demonstratives or is an elaboration inquiry
      const qLower = content.toLowerCase().trim();
      const isAnaphoraOrFollowUp =
        /\b(it|its|this|that|these|those|they|them|their|above|mentioned|more|example|elaborate|explain that|why is that)\b/i.test(qLower) ||
        (qLower.split(/\s+/).length <= 4 && !qLower.includes('how do') && !qLower.includes('what is'));

      if (retrievedPages.length === 0 && conversationHistory.length > 0 && isAnaphoraOrFollowUp) {
        const lastUserMsg = [...conversationHistory].reverse().find((m) => m.role === 'user');
        if (lastUserMsg) {
          retrievedPages = await TutorRagService.retrieveRelevantPages({
            documentId: document._id,
            studentId: student._id,
            query: `${lastUserMsg.content} ${content}`,
            topK: 5,
          });
        }
      }

      // 5. Generate grounded tutor response
      const tutorResult = await AIProviderService.askTutor({
        question: content,
        retrievedPages,
        conversationHistory,
        documentTitle: document.originalFileName,
      });

      // 6. Persist student user message
      const userMessage = await TutorMessage.create({
        conversationId: conversation._id,
        studentId: student._id,
        role: 'user',
        content,
        citedPages: [],
        retrievedPageReferences: retrievedPages.map((p) => p.pageNumber),
        grounded: true,
        confidence: 'high',
      });

      // 7. Persist tutor assistant message
      const assistantMessage = await TutorMessage.create({
        conversationId: conversation._id,
        studentId: student._id,
        role: 'assistant',
        content: tutorResult.output.answerText,
        citedPages: tutorResult.output.citedPages,
        retrievedPageReferences: retrievedPages.map((p) => p.pageNumber),
        grounded: tutorResult.output.grounded,
        confidence: tutorResult.output.confidence,
        tokenUsage: tutorResult.usage
          ? {
              promptTokens: tutorResult.usage.inputTokens,
              completionTokens: tutorResult.usage.outputTokens,
              totalTokens: tutorResult.usage.totalTokens,
            }
          : undefined,
      });

      // 8. Update conversation stats
      conversation.messageCount += 2;
      conversation.lastInteractionAt = new Date();
      if (
        conversation.title === 'New Study Conversation' ||
        conversation.title.startsWith('Study Session:')
      ) {
        conversation.title =
          content.length > 50 ? `${content.slice(0, 47)}...` : content;
      }
      await conversation.save();

      res.status(200).json({
        success: true,
        message: 'Message processed and answer generated successfully.',
        data: {
          userMessage,
          assistantMessage,
        },
      });
    } catch (err: unknown) {
      const statusCode = (err as any)?.statusCode || 500;
      const rawMessage = err instanceof Error ? err.message : 'Failed to process message.';
      const message = sanitizeSecretStrings(rawMessage) || 'Failed to process message.';

      console.error('Tutor message processing error:', sanitizeErrorMessage(err));
      res.status(statusCode).json({
        success: false,
        error: {
          message,
          statusCode,
        },
      });
    }
  }

  /**
   * DELETE /api/ai/tutor/conversations/:id
   * Delete conversation and safely cascade delete its messages
   */
  public static async deleteConversation(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid conversation ID format.',
            statusCode: 400,
          },
        });
        return;
      }

      const conversation = await TutorConversation.findOneAndDelete({
        _id: id,
        studentId: student._id,
      });

      if (!conversation) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Conversation not found or you do not have permission to delete it.',
            statusCode: 404,
          },
        });
        return;
      }

      // Safely cascade delete all messages belonging to this conversation
      await TutorMessage.deleteMany({
        conversationId: conversation._id,
        studentId: student._id,
      });

      res.status(200).json({
        success: true,
        message: 'Conversation and all associated messages deleted successfully.',
      });
    } catch (err: unknown) {
      console.error('Delete conversation error:', sanitizeErrorMessage(err));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete conversation.',
          statusCode: 500,
        },
      });
    }
  }
}
