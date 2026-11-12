import crypto from 'crypto';
import fs from 'fs/promises';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - Handle CJS/ESM interop for pdf-parse with NodeNext
import pdfParseFn from 'pdf-parse';
import { DocumentModel, DocumentPage, IDocument } from '../models/Document.js';
import { env } from '../config/env.js';

// Helper to reliably invoke pdf-parse across CJS/ESM bundles
async function parsePdf(buffer: Buffer): Promise<{ numpages: number; text: string }> {
  const fn: any = typeof pdfParseFn === 'function' ? pdfParseFn : (pdfParseFn as any).default;
  return fn(buffer);
}

export interface DocumentValidationResult {
  isValid: boolean;
  errorMessage?: string;
  pageCount: number;
  extractedTextLength: number;
  contentHash: string;
}

export class DocumentProcessingService {
  /**
   * Validate a PDF file buffer against platform rules:
   * 1. Max file size: 5 MB
   * 2. Max page count: 25 pages
   * 3. Must contain text-selectable content (reject scanned/image-only PDFs)
   */
  public static async validatePdfBuffer(
    buffer: Buffer
  ): Promise<DocumentValidationResult> {
    const maxBytes = env.MAX_PDF_FILE_SIZE_MB * 1024 * 1024;

    if (buffer.length > maxBytes) {
      return {
        isValid: false,
        errorMessage: `PDF file exceeds the maximum limit of ${env.MAX_PDF_FILE_SIZE_MB} MB.`,
        pageCount: 0,
        extractedTextLength: 0,
        contentHash: '',
      };
    }

    const contentHash = crypto.createHash('sha256').update(buffer).digest('hex');

    try {
      const parsed = await parsePdf(buffer);
      const pageCount = parsed.numpages;
      const rawText = parsed.text || '';
      const textLength = rawText.trim().length;

      if (pageCount > env.MAX_PDF_PAGES) {
        return {
          isValid: false,
          errorMessage: `PDF exceeds the maximum limit of ${env.MAX_PDF_PAGES} pages (uploaded file has ${pageCount} pages).`,
          pageCount,
          extractedTextLength: textLength,
          contentHash,
        };
      }

      // Check for scanned / image-only PDFs (average less than 25 characters per page is likely scanned/empty)
      if (textLength < 50 || (textLength / Math.max(1, pageCount)) < 20) {
        return {
          isValid: false,
          errorMessage:
            'This PDF appears to be a scanned image or contains no selectable text. Please upload a clear text-selectable PDF.',
          pageCount,
          extractedTextLength: textLength,
          contentHash,
        };
      }

      return {
        isValid: true,
        pageCount,
        extractedTextLength: textLength,
        contentHash,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown PDF parsing error';
      return {
        isValid: false,
        errorMessage: `Unable to read PDF file format: ${msg}. Please ensure the file is not corrupted or password-protected.`,
        pageCount: 0,
        extractedTextLength: 0,
        contentHash,
      };
    }
  }

  /**
   * Single-source ingestion: Processes and stores an uploaded document once.
   * Chunks into DocumentPages for reuse by Notes, Summaries, Quizzes, Flashcards, and Tutor.
   */
  public static async ingestStudentDocument(params: {
    userId: string;
    filePath: string;
    originalFileName: string;
    title: string;
    examCode?: string;
    language?: 'en' | 'kn' | 'bilingual';
  }): Promise<IDocument> {
    const fileBuffer = await fs.readFile(params.filePath);
    const validation = await this.validatePdfBuffer(fileBuffer);

    if (!validation.isValid) {
      throw new Error(validation.errorMessage || 'Invalid PDF document');
    }

    // Check if duplicate document already exists for this user
    const existing = await DocumentModel.findOne({
      userId: params.userId,
      contentHash: validation.contentHash,
    });

    if (existing) {
      return existing;
    }

    // Parse document content
    const parsed = await parsePdf(fileBuffer);
    const rawFullText = parsed.text;

    // Create primary document record
    const doc = await DocumentModel.create({
      userId: params.userId,
      sourceType: 'student_upload',
      title: params.title || params.originalFileName.replace(/\.pdf$/i, ''),
      originalFileName: params.originalFileName,
      storagePath: params.filePath,
      fileSizeBytes: fileBuffer.length,
      mimeType: 'application/pdf',
      pageCount: validation.pageCount,
      extractedTextLength: validation.extractedTextLength,
      contentHash: validation.contentHash,
      status: 'ready',
      examCode: params.examCode || 'ssc',
      language: params.language || 'en',
      isApprovedPlatformMaterial: false,
    });

    // Chunk and create page records (splitting text approximately or by page markers)
    // Note: pdf-parse provides full text; we split cleanly into logical page chunks
    const pages = this.splitIntoPages(rawFullText, validation.pageCount);

    const pageDocs = pages.map((pageText, index) => {
      const cleaned = pageText.replace(/\s+/g, ' ').trim();
      const words = cleaned ? cleaned.split(' ').length : 0;
      return {
        documentId: doc._id,
        pageNumber: index + 1,
        rawText: pageText,
        cleanedText: cleaned,
        wordCount: words,
        tokenEstimate: Math.round(words * 1.3),
      };
    });

    if (pageDocs.length > 0) {
      await DocumentPage.insertMany(pageDocs);
    }

    return doc;
  }

  /**
   * Helper to segment full text across detected page boundaries
   */
  private static splitIntoPages(fullText: string, pageCount: number): string[] {
    if (pageCount <= 1) {
      return [fullText];
    }

    // Check for form feed or standard page markers
    const formFeedSplit = fullText.split(/\f/);
    if (formFeedSplit.length === pageCount) {
      return formFeedSplit;
    }

    // Fallback: divide proportionally by length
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
   * Retrieve extracted pages for a document to supply to any AI generation module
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
