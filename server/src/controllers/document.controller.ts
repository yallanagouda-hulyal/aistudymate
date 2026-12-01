import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { DocumentModel } from '../models/Document.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { sanitizeErrorMessage, sanitizeSecretStrings } from '../utils/sanitizer.js';

export class DocumentController {
  /**
   * Strip internal storage paths and raw extracted text from any document payload
   * before sending to API clients.
   */
  public static toPublicDocument(doc: unknown, includeDetails = false): Record<string, unknown> {
    if (!doc || typeof doc !== 'object') {
      return {};
    }

    const raw =
      typeof (doc as { toJSON?: () => Record<string, unknown> }).toJSON === 'function'
        ? (doc as { toJSON: () => Record<string, unknown> }).toJSON()
        : { ...(doc as Record<string, unknown>) };

    delete raw.storagePath;
    delete raw.storedFileName;
    delete raw.extractedText;
    delete raw.isDeleting;
    delete raw.__v;

    const safeDoc: Record<string, unknown> = {
      _id: raw._id,
      originalFileName: raw.originalFileName,
      fileSize: raw.fileSize,
      pageCount: raw.pageCount,
      processingStatus: raw.processingStatus,
      createdAt: raw.createdAt,
      ...(raw.updatedAt !== undefined ? { updatedAt: raw.updatedAt } : {}),
    };

    if (includeDetails) {
      if (raw.pageMetadata !== undefined) {
        safeDoc.pageMetadata = raw.pageMetadata;
      }
      if (raw.contentHash !== undefined) {
        safeDoc.contentHash = raw.contentHash;
      }
      if (raw.mimeType !== undefined) {
        safeDoc.mimeType = raw.mimeType;
      }
    }

    return safeDoc;
  }

  /**
   * POST /api/documents/upload
   * Upload and process a new PDF study document
   */
  public static async uploadDocument(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const file = req.file;

      if (!file) {
        res.status(400).json({
          success: false,
          error: {
            message: 'No PDF file was provided. Please select a PDF file to upload.',
            statusCode: 400,
          },
        });
        return;
      }

      // Process and store document
      const document = await DocumentProcessingService.processAndStoreDocument({
        studentId: student._id.toString(),
        originalFileName: file.originalname,
        buffer: file.buffer,
      });

      res.status(201).json({
        success: true,
        message: 'Document uploaded and processed successfully!',
        data: {
          document: DocumentController.toPublicDocument(document, true),
        },
      });
    } catch (err: unknown) {
      const statusCode = (err as any)?.statusCode || 500;
      const rawMessage = err instanceof Error ? err.message : 'Failed to process document upload.';
      const message = sanitizeSecretStrings(rawMessage) || 'Failed to process document upload.';

      if (statusCode >= 500) {
        console.error('Document upload error:', sanitizeErrorMessage(err));
      } else {
        console.warn(`[Document Upload Warning (${statusCode})]:`, message);
      }

      res.status(statusCode).json({
        success: false,
        error: {
          message,
          statusCode,
        },
      });
    } finally {
      // Release Multer buffer reference immediately after upload processing completes
      if (req.file) {
        (req as unknown as { file?: undefined }).file = undefined;
      }
    }
  }

  /**
   * GET /api/documents
   * List all documents owned by the authenticated student
   */
  public static async listDocuments(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.student!._id;

      const documents = await DocumentModel.find({
        studentId,
        isDeleting: { $ne: true },
      })
        .select('_id originalFileName fileSize pageCount processingStatus createdAt updatedAt')
        .sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        data: {
          documents: documents.map((doc) => DocumentController.toPublicDocument(doc, false)),
        },
      });
    } catch (err: unknown) {
      console.error('Error listing documents:', sanitizeErrorMessage(err));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve study documents.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/documents/:id
   * Get document details and page breakdown for an owned document
   */
  public static async getDocumentById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const studentId = req.student!._id;

      const document = await DocumentModel.findOne({
        _id: id,
        studentId,
        isDeleting: { $ne: true },
      }).select(
        '_id originalFileName fileSize pageCount processingStatus pageMetadata contentHash createdAt updatedAt'
      );

      if (!document) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Document not found or you do not have permission to view it.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          document: DocumentController.toPublicDocument(document, true),
        },
      });
    } catch (err: unknown) {
      console.error('Error fetching document:', sanitizeErrorMessage(err));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve document details.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/documents/:id/file
   * Securely stream/download the private PDF file
   */
  public static async downloadDocumentFile(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const studentId = req.student!._id;

      const document = await DocumentModel.findOne({
        _id: id,
        studentId,
        isDeleting: { $ne: true },
      }).select('_id originalFileName storagePath');

      if (!document || !document.storagePath) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Document not found or you do not have permission to download it.',
            statusCode: 404,
          },
        });
        return;
      }

      const storageDir = path.resolve(DocumentProcessingService.getStorageDirectory());
      const filePath = path.resolve(document.storagePath);

      // Guard against directory traversal outside the storage directory
      const relativeToStorage = path.relative(storageDir, filePath);
      if (relativeToStorage.startsWith('..') || path.isAbsolute(relativeToStorage)) {
        res.status(404).json({
          success: false,
          error: {
            message: 'File not found on storage disk.',
            statusCode: 404,
          },
        });
        return;
      }

      if (!fs.existsSync(filePath)) {
        res.status(404).json({
          success: false,
          error: {
            message: 'File not found on storage disk.',
            statusCode: 404,
          },
        });
        return;
      }

      // Safe filename for header
      const safeFilename = encodeURIComponent(document.originalFileName);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);
      res.sendFile(filePath);
    } catch (err: unknown) {
      console.error('Error downloading document file:', sanitizeErrorMessage(err));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to download document file.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * DELETE /api/documents/:id
   * Delete document and clean up disk storage
   */
  public static async deleteDocument(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const studentId = req.student!._id.toString();

      const deleted = await DocumentProcessingService.deleteDocument(id, studentId);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Document not found or you do not have permission to delete it.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Document deleted successfully and removed from study space.',
      });
    } catch (err: unknown) {
      console.error('Error deleting document:', sanitizeErrorMessage(err));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete document.',
          statusCode: 500,
        },
      });
    }
  }
}
