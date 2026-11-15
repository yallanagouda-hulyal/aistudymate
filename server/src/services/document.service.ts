import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - Handle CJS/ESM interop for pdf-parse v2 with NodeNext
import * as pdfParseModule from 'pdf-parse';
import { DocumentModel, DocumentPage, IDocument, IPageMetadata } from '../models/Document.js';
import { env } from '../config/env.js';
import { sanitizeErrorMessage } from '../utils/sanitizer.js';

export interface ParsedPdfResult {
  numpages: number;
  text: string;
  pages: Array<{ text: string; num: number }>;
}

// Helper to reliably invoke pdf-parse across v1 and v2 CJS/ESM bundles
async function parsePdf(buffer: Buffer): Promise<ParsedPdfResult> {
  const mod: any = pdfParseModule;
  const PDFParse = mod.PDFParse || mod.default?.PDFParse;

  if (typeof PDFParse === 'function' && PDFParse.prototype?.getText) {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      const numpages = result.total || (result.pages ? result.pages.length : 1);
      return {
        numpages,
        text: result.text || '',
        pages: result.pages || [],
      };
    } finally {
      await parser.destroy?.().catch(() => {});
    }
  }

  // Fallback for function-based pdf-parse versions
  const fn: any = typeof mod === 'function' ? mod : mod.default;
  if (typeof fn === 'function') {
    const legacyResult = await fn(buffer);
    return {
      numpages: legacyResult.numpages,
      text: legacyResult.text || '',
      pages: [],
    };
  }

  throw new Error('PDF parsing engine could not be initialized.');
}

export interface DocumentValidationResult {
  isValid: boolean;
  errorMessage?: string;
  statusCode?: number;
  pageCount: number;
  extractedText: string;
  extractedPages?: string[];
  contentHash: string;
}

export class DocumentProcessingService {
  public static getStorageDirectory(): string {
    return path.resolve(process.cwd(), 'uploads', 'documents');
  }

  /**
   * Validate PDF buffer against platform requirements:
   * 1. Magic number check: must start with '%PDF-'
   * 2. Size limit: max 5 MB
   * 3. Page count: max 25 pages
   * 4. Corrupted / Password-protected checks
   * 5. Text-selectable check: reject scanned / image-only PDFs
   */
  public static async validatePdfBuffer(buffer: Buffer): Promise<DocumentValidationResult> {
    const maxBytes = env.MAX_PDF_FILE_SIZE_MB * 1024 * 1024;

    // 1. File size check
    if (buffer.length > maxBytes) {
      return {
        isValid: false,
        errorMessage: `PDF file exceeds the maximum allowed size of ${env.MAX_PDF_FILE_SIZE_MB} MB.`,
        statusCode: 400,
        pageCount: 0,
        extractedText: '',
        contentHash: '',
      };
    }

    // 2. Magic number verification (First 5 bytes must be '%PDF-')
    const header = buffer.toString('utf8', 0, 5);
    if (!header.startsWith('%PDF-')) {
      return {
        isValid: false,
        errorMessage: 'Invalid file format. The uploaded file is not a valid PDF document.',
        statusCode: 400,
        pageCount: 0,
        extractedText: '',
        contentHash: '',
      };
    }

    const contentHash = crypto.createHash('sha256').update(buffer).digest('hex');

    // 3. Parse and extract PDF text
    try {
      const parsed = await parsePdf(buffer);
      const pageCount = parsed.numpages;
      const rawText = parsed.text || '';
      const textLength = rawText.trim().length;

      // 4. Max page count check
      if (pageCount > env.MAX_PDF_PAGES) {
        return {
          isValid: false,
          errorMessage: `PDF exceeds the maximum limit of ${env.MAX_PDF_PAGES} pages (uploaded file has ${pageCount} pages).`,
          statusCode: 400,
          pageCount,
          extractedText: rawText,
          contentHash,
        };
      }

      // 5. Scanned / image-only check
      // Reject if less than 50 total characters or less than 20 characters per page average
      const avgCharsPerPage = textLength / Math.max(1, pageCount);
      if (textLength < 50 || avgCharsPerPage < 20) {
        return {
          isValid: false,
          errorMessage:
            'This PDF appears to be a scanned image or contains no selectable text. Please upload a clear text-selectable PDF.',
          statusCode: 422,
          pageCount,
          extractedText: rawText,
          contentHash,
        };
      }

      return {
        isValid: true,
        pageCount,
        extractedText: rawText,
        extractedPages: parsed.pages?.map((p) => p.text) || [],
        contentHash,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const errName = (err as any)?.name || '';

      // Check for password protection
      if (
        errName === 'PasswordException' ||
        msg.includes('password') ||
        msg.includes('encrypt') ||
        msg.includes('security') ||
        msg.includes('bad decrypt')
      ) {
        return {
          isValid: false,
          errorMessage:
            'This PDF is password-protected. Please remove the password protection before uploading.',
          statusCode: 422,
          pageCount: 0,
          extractedText: '',
          contentHash,
        };
      }

      // General corrupted / invalid PDF
      return {
        isValid: false,
        errorMessage:
          'Unable to process the PDF document. The file appears to be corrupted, damaged, or unreadable.',
        statusCode: 400,
        pageCount: 0,
        extractedText: '',
        contentHash,
      };
    }
  }

  /**
   * Process, extract, store and record uploaded student document
   */
  public static async processAndStoreDocument(params: {
    studentId: string;
    originalFileName: string;
    buffer: Buffer;
  }): Promise<IDocument> {
    const { studentId, originalFileName, buffer } = params;

    // Validate buffer
    const validation = await this.validatePdfBuffer(buffer);
    if (!validation.isValid) {
      const error: any = new Error(validation.errorMessage || 'Invalid PDF');
      error.statusCode = validation.statusCode || 400;
      throw error;
    }

    // Check for duplicate document already uploaded by this student
    const existing = await DocumentModel.findOne({
      studentId,
      contentHash: validation.contentHash,
    });

    if (existing) {
      return existing;
    }

    // Ensure storage directory exists
    const storageDir = this.getStorageDirectory();
    await fs.mkdir(storageDir, { recursive: true });

    // Generate safe unique filename
    const uniqueId = crypto.randomUUID();
    const sanitizedName = originalFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storedFileName = `doc_${uniqueId}_${sanitizedName}`;
    const storagePath = path.join(storageDir, storedFileName);

    // Save physical file privately
    await fs.writeFile(storagePath, buffer);

    // Segment text into page metadata
    const pages =
      validation.extractedPages && validation.extractedPages.length === validation.pageCount
        ? validation.extractedPages
        : this.splitIntoPages(validation.extractedText, validation.pageCount);
    const pageMetadata: IPageMetadata[] = pages.map((pageText, idx) => {
      const cleaned = pageText.replace(/\s+/g, ' ').trim();
      const words = cleaned ? cleaned.split(' ').length : 0;
      const preview = cleaned.substring(0, 150) + (cleaned.length > 150 ? '...' : '');
      return {
        pageNumber: idx + 1,
        wordCount: words,
        charCount: cleaned.length,
        previewText: preview,
      };
    });

    // Create MongoDB document record
    const document = await DocumentModel.create({
      studentId,
      originalFileName,
      storedFileName,
      storagePath,
      fileSize: buffer.length,
      pageCount: validation.pageCount,
      extractedText: validation.extractedText,
      pageMetadata,
      mimeType: 'application/pdf',
      processingStatus: 'ready',
      contentHash: validation.contentHash,
    });

    // Create DocumentPage records for AI chunking in later phases
    const pageDocs = pages.map((pageText, idx) => {
      const cleaned = pageText.replace(/\s+/g, ' ').trim();
      const words = cleaned ? cleaned.split(' ').length : 0;
      return {
        documentId: document._id,
        pageNumber: idx + 1,
        rawText: pageText,
        cleanedText: cleaned,
        wordCount: words,
        tokenEstimate: Math.round(words * 1.3),
      };
    });

    if (pageDocs.length > 0) {
      await DocumentPage.insertMany(pageDocs);
    }

    return document;
  }

  /**
   * Split full text into page chunks
   */
  private static splitIntoPages(fullText: string, pageCount: number): string[] {
    if (pageCount <= 1) {
      return [fullText];
    }

    const formFeedSplit = fullText.split(/\f/);
    if (formFeedSplit.length === pageCount) {
      return formFeedSplit;
    }

    const totalLength = fullText.length;
    const chunkSize = Math.ceil(totalLength / pageCount);
    const pages: string[] = [];

    for (let i = 0; i < pageCount; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, totalLength);
      pages.push(fullText.substring(start, end));
    }

    return pages;
  }

  /**
   * Delete document from MongoDB and remove physical file from disk
   */
  public static async deleteDocument(documentId: string, studentId: string): Promise<boolean> {
    const doc = await DocumentModel.findOne({ _id: documentId, studentId });
    if (!doc) {
      return false;
    }

    // 1. Remove physical file
    try {
      if (doc.storagePath) {
        await fs.unlink(doc.storagePath);
      }
    } catch (err: unknown) {
      // If file is already gone, continue deleting DB record
      console.warn(`Document file (${doc.storedFileName}) could not be deleted from disk:`, sanitizeErrorMessage(err));
    }

    // 2. Delete DocumentPages
    await DocumentPage.deleteMany({ documentId: doc._id });

    // 3. Delete Document record
    await DocumentModel.deleteOne({ _id: doc._id });

    return true;
  }

  /**
   * Retrieve extracted pages for future AI modules
   */
  public static async getDocumentContentForAI(
    documentId: string,
    maxPages?: number
  ): Promise<{ fullText: string; pages: Array<{ pageNumber: number; text: string }> }> {
    const query = DocumentPage.find({ documentId }).sort({ pageNumber: 1 });
    if (maxPages) {
      query.limit(maxPages);
    }

    const pages = await query.exec();
    const formattedPages = pages.map((p) => ({
      pageNumber: p.pageNumber,
      text: p.cleanedText,
    }));

    const fullText = formattedPages
      .map((p) => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
      .join('\n\n');

    return {
      fullText,
      pages: formattedPages,
    };
  }
}
