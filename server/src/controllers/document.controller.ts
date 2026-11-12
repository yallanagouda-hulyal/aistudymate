import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { DocumentModel } from '../models/Document.js';
import { DocumentProcessingService } from '../services/document.service.js';

export class DocumentController {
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
          document: {
            _id: document._id,
            originalFileName: document.originalFileName,
            fileSize: document.fileSize,
            pageCount: document.pageCount,
            processingStatus: document.processingStatus,
            pageMetadata: document.pageMetadata,
            createdAt: document.createdAt,
          },
        },
      });
    } catch (err: unknown) {
      const statusCode = (err as any)?.statusCode || 500;
      const message = err instanceof Error ? err.message : 'Failed to process document upload.';

      if (statusCode >= 500) {
        console.error('Document upload error:', err);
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
    }
  }

  /**
   * GET /api/documents
   * List all documents owned by the authenticated student
   */
  public static async listDocuments(req: Request, res: Response): Promise<void> {
    try {
      const studentId = req.student!._id;

      const documents = await DocumentModel.find({ studentId })
        .select('_id originalFileName fileSize pageCount processingStatus createdAt updatedAt')
        .sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        data: {
          documents,
        },
      });
    } catch (err: unknown) {
      console.error('Error listing documents:', err);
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

      const document = await DocumentModel.findOne({ _id: id, studentId }).select(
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
          document,
        },
      });
    } catch (err: unknown) {
      console.error('Error fetching document:', err);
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

      const document = await DocumentModel.findOne({ _id: id, studentId });

      if (!document) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Document not found or you do not have permission to download it.',
            statusCode: 404,
          },
        });
        return;
      }

      const filePath = path.resolve(document.storagePath);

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
      console.error('Error downloading document file:', err);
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
      console.error('Error deleting document:', err);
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
