import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import mongoose from 'mongoose';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - Handle CJS/ESM interop for pdf-parse v2 with NodeNext
import * as pdfParseModule from 'pdf-parse';
import { DocumentModel, DocumentPage, IDocument, IPageMetadata } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Quiz, QuizAttempt } from '../models/Quiz.js';
import { TutorConversation, TutorMessage } from '../models/TutorConversation.js';
import { env } from '../config/env.js';
import { sanitizeErrorMessage } from '../utils/sanitizer.js';

export interface TextStorageMigrationDocumentDetail {
  documentId: string;
  action: 'already_consolidated' | 'migrated' | 'skipped_invalid';
  pagesBackfilled: number;
  pagesNormalizedFromRaw: number;
  retiredDocumentExtractedText: boolean;
  retiredPageRawTextCount: number;
  reason?: string;
}

export interface TextStorageMigrationReport {
  dryRun: boolean;
  inspectedDocuments: number;
  alreadyConsolidatedCount: number;
  migratedDocumentsCount: number;
  backfilledPagesCount: number;
  normalizedPagesFromRawCount: number;
  retiredDocumentExtractedTextCount: number;
  retiredPageRawTextCount: number;
  skippedInvalidDocumentsCount: number;
  details: TextStorageMigrationDocumentDetail[];
}

export interface ParsedPdfResult {
  numpages: number;
  text: string;
  pages: Array<{ text: string; num: number }>;
}

// Helper to reliably invoke pdf-parse across v1 and v2 CJS/ESM bundles
// Uses a zero-copy Uint8Array view over the existing Buffer and checks page count
// immediately after loading the PDF catalog before extracting page text when over maxPages.
async function parsePdf(buffer: Buffer, maxPages?: number): Promise<ParsedPdfResult> {
  const mod: any = pdfParseModule;
  const PDFParse = mod.PDFParse || mod.default?.PDFParse;

  if (typeof PDFParse === 'function' && PDFParse.prototype?.getText) {
    const parser = new PDFParse({ data: buffer });
    try {
      if (maxPages && maxPages > 0 && typeof parser.load === 'function') {
        const doc = await parser.load();
        const totalPages = typeof doc?.numPages === 'number' ? doc.numPages : 0;
        if (totalPages > maxPages) {
          return {
            numpages: totalPages,
            text: '',
            pages: [],
          };
        }
      }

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
   * Normalize raw page text into canonical cleanedText
   */
  public static normalizePageText(text: string): string {
    return (text || '').replace(/\s+/g, ' ').trim();
  }

  /**
   * Verify that a target file path resolves strictly inside the private document storage directory.
   * Prevents deleting or accessing any file outside `uploads/documents`.
   */
  public static isPathWithinStorageDirectory(targetPath: string): boolean {
    if (!targetPath || typeof targetPath !== 'string' || targetPath.trim().length === 0) {
      return false;
    }

    const storageDir = path.resolve(this.getStorageDirectory());
    const resolvedTarget = path.resolve(targetPath);

    if (resolvedTarget === storageDir) {
      return false;
    }

    const relative = path.relative(storageDir, resolvedTarget);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      return false;
    }

    return true;
  }

  /**
   * Safely unlink a stored PDF file only if it resides inside the intended storage directory.
   * Logs failures via sanitizeErrorMessage without throwing or exposing secrets.
   */
  public static async safeUnlinkStoredFile(
    storagePath?: string | null,
    storedFileName?: string | null
  ): Promise<{ fileDeleted: boolean; reason?: string }> {
    if (!storagePath) {
      return { fileDeleted: false, reason: 'missing_path' };
    }

    if (!this.isPathWithinStorageDirectory(storagePath)) {
      console.warn(
        `[DocumentStorage] Refusing to delete file outside storage directory (${storedFileName || 'unknown'}).`
      );
      return { fileDeleted: false, reason: 'outside_storage_directory' };
    }

    const resolvedTarget = path.resolve(storagePath);
    try {
      await fs.unlink(resolvedTarget);
      return { fileDeleted: true };
    } catch (err: unknown) {
      const code = (err as any)?.code;
      if (code === 'ENOENT') {
        return { fileDeleted: false, reason: 'already_absent' };
      }
      console.warn(
        `Document file (${storedFileName || 'unknown'}) could not be deleted from disk:`,
        sanitizeErrorMessage(err)
      );
      return { fileDeleted: false, reason: 'unlink_error' };
    }
  }

  /**
   * Validate PDF buffer against platform requirements:
   * 1. Magic number check: must start with '%PDF-'
   * 2. Size limit: max 20 MB (20 * 1024 * 1024 bytes)
   * 3. Page count: max 50 pages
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
      const parsed = await parsePdf(buffer, env.MAX_PDF_PAGES);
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
          extractedText: '',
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

    // Check for duplicate active document already uploaded by this student
    const existing = await DocumentModel.findOne({
      studentId,
      contentHash: validation.contentHash,
      isDeleting: { $ne: true },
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

    // Segment text into canonical cleaned pages and lightweight pageMetadata previews
    const pages =
      validation.extractedPages && validation.extractedPages.length === validation.pageCount
        ? validation.extractedPages
        : this.splitIntoPages(validation.extractedText, validation.pageCount);

    const normalizedPages = pages.map((pageText, idx) => {
      const cleaned = this.normalizePageText(pageText);
      const words = cleaned ? cleaned.split(' ').length : 0;
      const preview = cleaned.substring(0, 150) + (cleaned.length > 150 ? '...' : '');
      return {
        pageNumber: idx + 1,
        cleanedText: cleaned,
        wordCount: words,
        charCount: cleaned.length,
        previewText: preview,
        tokenEstimate: Math.round(words * 1.3),
      };
    });

    const pageMetadata: IPageMetadata[] = normalizedPages.map((p) => ({
      pageNumber: p.pageNumber,
      wordCount: p.wordCount,
      charCount: p.charCount,
      previewText: p.previewText,
    }));

    // Create MongoDB document record without storing duplicate full-document extractedText
    const document = await DocumentModel.create({
      studentId,
      originalFileName,
      storedFileName,
      storagePath,
      fileSize: buffer.length,
      pageCount: validation.pageCount,
      extractedText: '',
      pageMetadata,
      mimeType: 'application/pdf',
      processingStatus: 'ready',
      isDeleting: false,
      contentHash: validation.contentHash,
    });

    // Store canonical per-page cleanedText in DocumentPage without duplicating rawText
    const pageDocs = normalizedPages.map((p) => ({
      documentId: document._id,
      pageNumber: p.pageNumber,
      rawText: '',
      cleanedText: p.cleanedText,
      wordCount: p.wordCount,
      tokenEstimate: p.tokenEstimate,
    }));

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
   * Delete document with full lifecycle safety:
   * 1. Atomically mark Document with `isDeleting: true` (verifying student ownership).
   * 2. Cancel all pending/processing AIJobs for this document and invalidate their claimTokens.
   * 3. Preserve student-generated learning resources (Note, Summary, Quiz, QuizAttempt) by unlinking `documentId: null`.
   * 4. Delete DocumentPage records.
   * 5. Delete DocumentModel record.
   * 6. Safely remove physical PDF file within the storage directory.
   */
  public static async deleteDocument(documentId: string, studentId: string): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(documentId) || !mongoose.Types.ObjectId.isValid(studentId)) {
      return false;
    }

    // 1. Mark document as deleting so concurrent workers and job submissions immediately stop
    const doc = await DocumentModel.findOneAndUpdate(
      { _id: documentId, studentId },
      { $set: { isDeleting: true } },
      { new: true }
    ).select('_id studentId storagePath storedFileName isDeleting');

    if (!doc) {
      return false;
    }

    // 2. Cancel all pending and processing AIJobs for this document and clear claimToken fencing
    await AIJob.updateMany(
      {
        documentId: doc._id,
        studentId: doc.studentId,
        status: { $in: ['pending', 'processing'] },
      },
      {
        $set: {
          status: 'failed',
          lastErrorCategory: 'permanent',
          errorMessage: 'Job cancelled because the associated study document was deleted.',
          claimedBy: null,
          claimToken: null,
          leaseExpiresAt: null,
          nextRetryAt: null,
        },
      }
    );

    // 3. Preserve student-generated resources while unlinking their source document reference
    await Promise.all([
      Note.updateMany(
        { documentId: doc._id, studentId: doc.studentId },
        { $set: { documentId: null } }
      ),
      Summary.updateMany(
        { documentId: doc._id, studentId: doc.studentId },
        { $set: { documentId: null } }
      ),
      Quiz.updateMany(
        { documentId: doc._id, studentId: doc.studentId },
        { $set: { documentId: null } }
      ),
      QuizAttempt.updateMany(
        { documentId: doc._id, studentId: doc.studentId },
        { $set: { documentId: null } }
      ),
    ]);

    // 4. Delete Tutor conversations and messages for this document
    const tutorConvs = await TutorConversation.find({
      documentId: doc._id,
      studentId: doc.studentId,
    }).select('_id');
    if (tutorConvs.length > 0) {
      const convIds = tutorConvs.map((c) => c._id);
      await TutorMessage.deleteMany({ conversationId: { $in: convIds } });
      await TutorConversation.deleteMany({ _id: { $in: convIds } });
    }

    // 5. Delete DocumentPage chunks
    await DocumentPage.deleteMany({ documentId: doc._id });

    // 6. Safely unlink physical PDF file (only if inside intended storage directory)
    // Perform file cleanup BEFORE removing the Document tombstone so that if fs.unlink
    // encounters a transient filesystem error on a valid stored file, the tombstone record
    // (`isDeleting: true`) remains in MongoDB for retryable cleanup rather than orphaning the file.
    const unlinkResult = await this.safeUnlinkStoredFile(doc.storagePath, doc.storedFileName);

    if (unlinkResult.reason === 'unlink_error') {
      await DocumentModel.updateOne(
        { _id: doc._id, studentId: doc.studentId },
        {
          $set: {
            isDeleting: true,
            errorMessage: 'Pending physical file cleanup retry after transient unlink error.',
          },
        }
      );
      return true;
    }

    // 6. Delete Document record once database relations and physical file are cleaned up
    await DocumentModel.deleteOne({ _id: doc._id, studentId: doc.studentId });

    return true;
  }

  /**
   * Recover and complete any interrupted document deletions (`isDeleting: true`),
   * including documents where a mid-deletion database step failed or where a transient
   * filesystem `fs.unlink` failure left a tombstoned document pending file removal.
   */
  public static async recoverInterruptedDeletions(options?: {
    studentId?: string | mongoose.Types.ObjectId;
    documentId?: string | mongoose.Types.ObjectId;
    limit?: number;
  }): Promise<{
    inspectedCount: number;
    completedCount: number;
    pendingFileRetryCount: number;
  }> {
    const filter: Record<string, unknown> = {
      isDeleting: true,
    };

    if (options?.studentId) {
      filter.studentId = options.studentId;
    }
    if (options?.documentId) {
      filter._id = options.documentId;
    }

    const stuckDocs = await DocumentModel.find(filter)
      .select('_id studentId storagePath storedFileName')
      .limit(options?.limit ?? 50)
      .lean();

    let completedCount = 0;
    let pendingFileRetryCount = 0;

    for (const stuck of stuckDocs) {
      await this.deleteDocument(stuck._id.toString(), stuck.studentId.toString());
      const stillExists = await DocumentModel.exists({ _id: stuck._id });
      if (stillExists) {
        pendingFileRetryCount += 1;
      } else {
        completedCount += 1;
      }
    }

    return {
      inspectedCount: stuckDocs.length,
      completedCount,
      pendingFileRetryCount,
    };
  }

  /**
   * Read canonical cleaned page text for AI generation and page range queries.
   * Uses `DocumentPage.cleanedText` as the primary canonical source, preserving page order and citations.
   * Falls back to legacy `Document.extractedText` ONLY when a legacy/synthetic document has zero `DocumentPage` rows,
   * avoiding loading `Document.extractedText` into memory during normal operation.
   */
  public static async getCanonicalPagesForAI(params: {
    documentId: string | mongoose.Types.ObjectId;
    pageCount?: number;
    pageRange?: {
      allPages?: boolean;
      startPage?: number;
      endPage?: number;
    };
    maxPages?: number;
  }): Promise<Array<{ pageNumber: number; text: string }>> {
    const { documentId, pageCount, pageRange, maxPages } = params;

    const pageQuery: Record<string, unknown> = { documentId };
    const hasExplicitRange =
      pageRange && !pageRange.allPages && pageRange.startPage && pageRange.endPage;

    if (hasExplicitRange) {
      pageQuery.pageNumber = {
        $gte: pageRange!.startPage,
        $lte: pageRange!.endPage,
      };
    }

    let query = DocumentPage.find(pageQuery)
      .select('pageNumber cleanedText rawText')
      .sort({ pageNumber: 1 });

    if (maxPages && maxPages > 0) {
      query = query.limit(maxPages);
    }

    const pageDocs = await query.lean().exec();

    if (pageDocs && pageDocs.length > 0) {
      return pageDocs.map((p) => {
        const canonical =
          typeof p.cleanedText === 'string' && p.cleanedText.trim().length > 0
            ? p.cleanedText.trim()
            : this.normalizePageText(p.rawText || '');
        return {
          pageNumber: p.pageNumber,
          text: canonical,
        };
      });
    }

    // Check if the document has any DocumentPage records at all (in case an out-of-bounds range matched 0)
    const totalPageDocsCount = await DocumentPage.countDocuments({ documentId });
    if (totalPageDocsCount > 0) {
      return [];
    }

    // Legacy fallback: only query Document.extractedText when zero DocumentPage rows exist
    const legacyDoc = await DocumentModel.findById(documentId)
      .select('extractedText pageCount')
      .lean();

    if (!legacyDoc || !legacyDoc.extractedText || legacyDoc.extractedText.trim().length === 0) {
      return [];
    }

    const effectivePageCount = Math.max(1, pageCount || legacyDoc.pageCount || 1);
    const segmented = this.splitIntoPages(legacyDoc.extractedText, effectivePageCount);

    let pages = segmented.map((segment, idx) => ({
      pageNumber: idx + 1,
      text: this.normalizePageText(segment),
    }));

    if (hasExplicitRange) {
      const validStart = Math.max(1, pageRange!.startPage!);
      const validEnd = Math.min(effectivePageCount, pageRange!.endPage!);
      pages = pages.filter((p) => p.pageNumber >= validStart && p.pageNumber <= validEnd);
    }

    if (maxPages && maxPages > 0) {
      pages = pages.slice(0, maxPages);
    }

    return pages;
  }

  /**
   * Retrieve extracted pages for AI modules using canonical `DocumentPage.cleanedText`
   */
  public static async getDocumentContentForAI(
    documentId: string,
    maxPages?: number
  ): Promise<{ fullText: string; pages: Array<{ pageNumber: number; text: string }> }> {
    const formattedPages = await this.getCanonicalPagesForAI({
      documentId,
      maxPages,
    });

    const fullText = formattedPages
      .map((p) => `--- PAGE ${p.pageNumber} ---\n${p.text}`)
      .join('\n\n');

    return {
      fullText,
      pages: formattedPages,
    };
  }

  /**
   * Idempotent, backward-compatible migration to consolidate legacy `Document.extractedText`
   * and `DocumentPage.rawText` into canonical `DocumentPage.cleanedText`.
   *
   * Safety guarantees:
   * - Supports `dryRun: true` (default) to produce a verification report without writing to MongoDB.
   * - Backfills missing or incomplete `DocumentPage` rows from `Document.extractedText` before retiring it.
   * - Normalizes any `DocumentPage` row where `cleanedText` is empty but `rawText` is present.
   * - Validates that canonical `DocumentPage.cleanedText` exists for all expected pages before clearing
   *   `Document.extractedText` or `DocumentPage.rawText`.
   * - Skips documents that have no valid selectable text in any field.
   */
  public static async migrateLegacyExtractedText(options?: {
    dryRun?: boolean;
    documentIds?: Array<string | mongoose.Types.ObjectId>;
  }): Promise<TextStorageMigrationReport> {
    const dryRun = options?.dryRun ?? true;

    const filter: Record<string, unknown> = {
      isDeleting: { $ne: true },
    };
    if (options?.documentIds && options.documentIds.length > 0) {
      filter._id = { $in: options.documentIds };
    }

    const docs = await DocumentModel.find(filter)
      .select('_id pageCount extractedText')
      .lean();

    const report: TextStorageMigrationReport = {
      dryRun,
      inspectedDocuments: docs.length,
      alreadyConsolidatedCount: 0,
      migratedDocumentsCount: 0,
      backfilledPagesCount: 0,
      normalizedPagesFromRawCount: 0,
      retiredDocumentExtractedTextCount: 0,
      retiredPageRawTextCount: 0,
      skippedInvalidDocumentsCount: 0,
      details: [],
    };

    for (const doc of docs) {
      const docIdStr = doc._id.toString();
      const legacyExtractedText = typeof doc.extractedText === 'string' ? doc.extractedText : '';
      const hasLegacyDocText = legacyExtractedText.trim().length > 0;

      const existingPages = await DocumentPage.find({ documentId: doc._id })
        .sort({ pageNumber: 1 })
        .lean();

      const maxExistingPageNum = existingPages.reduce(
        (max, p) => Math.max(max, p.pageNumber || 0),
        0
      );
      const expectedPages = Math.max(
        1,
        doc.pageCount || 0,
        existingPages.length,
        maxExistingPageNum
      );

      const pageByNumber = new Map<number, (typeof existingPages)[number]>();
      for (const p of existingPages) {
        pageByNumber.set(p.pageNumber, p);
      }

      const segmentedFallback = hasLegacyDocText
        ? this.splitIntoPages(legacyExtractedText, expectedPages)
        : [];

      let pagesBackfilled = 0;
      let pagesNormalizedFromRaw = 0;
      let retiredPageRawTextCount = 0;
      let allPagesHaveCanonicalText = true;

      // Phase 1 ops: only populate missing/empty canonical cleanedText (never clear rawText or extractedText yet)
      const populateCanonicalOps: Array<() => Promise<unknown>> = [];
      // Phase 2 ops: retire duplicate rawText only after canonical cleanedText completeness is verified
      const retireRawTextPageIds: mongoose.Types.ObjectId[] = [];

      for (let pageNum = 1; pageNum <= expectedPages; pageNum++) {
        const existingPage = pageByNumber.get(pageNum);

        if (!existingPage) {
          const fallbackSegment = segmentedFallback[pageNum - 1] || '';
          const cleaned = this.normalizePageText(fallbackSegment);
          if (!cleaned) {
            allPagesHaveCanonicalText = false;
            continue;
          }
          const words = cleaned.split(' ').length;
          pagesBackfilled += 1;
          populateCanonicalOps.push(() =>
            DocumentPage.findOneAndUpdate(
              { documentId: doc._id, pageNumber: pageNum },
              {
                $set: {
                  cleanedText: cleaned,
                  rawText: '',
                  wordCount: words,
                  tokenEstimate: Math.round(words * 1.3),
                },
              },
              { upsert: true, new: true }
            )
          );
        } else {
          const currentCleaned = this.normalizePageText(existingPage.cleanedText || '');
          const currentRaw = existingPage.rawText || '';
          const hasRaw = currentRaw.length > 0;

          if (currentCleaned.length > 0) {
            if (hasRaw) {
              retiredPageRawTextCount += 1;
              retireRawTextPageIds.push(existingPage._id as mongoose.Types.ObjectId);
            }
          } else {
            const fallbackSource =
              currentRaw.trim().length > 0
                ? currentRaw
                : segmentedFallback[pageNum - 1] || '';
            const normalized = this.normalizePageText(fallbackSource);
            if (!normalized) {
              allPagesHaveCanonicalText = false;
              continue;
            }
            const words = normalized.split(' ').length;
            pagesNormalizedFromRaw += 1;
            if (hasRaw) {
              retiredPageRawTextCount += 1;
              retireRawTextPageIds.push(existingPage._id as mongoose.Types.ObjectId);
            }
            populateCanonicalOps.push(() =>
              DocumentPage.updateOne(
                { _id: existingPage._id },
                {
                  $set: {
                    cleanedText: normalized,
                    wordCount: words,
                    tokenEstimate: Math.round(words * 1.3),
                  },
                }
              )
            );
          }
        }
      }

      if (!allPagesHaveCanonicalText) {
        report.skippedInvalidDocumentsCount += 1;
        report.details.push({
          documentId: docIdStr,
          action: 'skipped_invalid',
          pagesBackfilled: 0,
          pagesNormalizedFromRaw: 0,
          retiredDocumentExtractedText: false,
          retiredPageRawTextCount: 0,
          reason: 'Missing selectable canonical text for one or more pages; legacy fields retained.',
        });
        continue;
      }

      const needsDocTextRetirement = legacyExtractedText.length > 0;
      const hasChanges =
        pagesBackfilled > 0 ||
        pagesNormalizedFromRaw > 0 ||
        retiredPageRawTextCount > 0 ||
        needsDocTextRetirement;

      if (!hasChanges) {
        report.alreadyConsolidatedCount += 1;
        report.details.push({
          documentId: docIdStr,
          action: 'already_consolidated',
          pagesBackfilled: 0,
          pagesNormalizedFromRaw: 0,
          retiredDocumentExtractedText: false,
          retiredPageRawTextCount: 0,
        });
        continue;
      }

      if (!dryRun) {
        // Step 1: Persist canonical cleanedText backfills/normalizations first
        for (const op of populateCanonicalOps) {
          await op();
        }

        // Step 2: Strictly verify page ordering (1..expectedPages) and non-empty cleanedText completeness
        // before retiring any legacy rawText or Document.extractedText
        const verifiedPages = await DocumentPage.find({ documentId: doc._id })
          .select('pageNumber cleanedText')
          .sort({ pageNumber: 1 })
          .lean();

        const isOrderAndCompletenessValid =
          verifiedPages.length >= expectedPages &&
          Array.from({ length: expectedPages }, (_, idx) => idx + 1).every((expectedPageNum, idx) => {
            const p = verifiedPages[idx];
            return (
              p &&
              p.pageNumber === expectedPageNum &&
              typeof p.cleanedText === 'string' &&
              p.cleanedText.trim().length > 0
            );
          });

        if (!isOrderAndCompletenessValid) {
          report.skippedInvalidDocumentsCount += 1;
          report.details.push({
            documentId: docIdStr,
            action: 'skipped_invalid',
            pagesBackfilled: 0,
            pagesNormalizedFromRaw: 0,
            retiredDocumentExtractedText: false,
            retiredPageRawTextCount: 0,
            reason: 'Post-backfill verification failed page order or completeness check; legacy fields retained.',
          });
          continue;
        }

        // Step 3: Retire duplicate rawText and Document.extractedText only after verification succeeds
        if (retireRawTextPageIds.length > 0) {
          await DocumentPage.updateMany(
            { _id: { $in: retireRawTextPageIds }, documentId: doc._id },
            { $set: { rawText: '' } }
          );
        }

        if (needsDocTextRetirement) {
          await DocumentModel.updateOne(
            { _id: doc._id },
            { $set: { extractedText: '' } }
          );
        }
      }

      report.migratedDocumentsCount += 1;
      report.backfilledPagesCount += pagesBackfilled;
      report.normalizedPagesFromRawCount += pagesNormalizedFromRaw;
      if (needsDocTextRetirement) {
        report.retiredDocumentExtractedTextCount += 1;
      }
      report.retiredPageRawTextCount += retiredPageRawTextCount;

      report.details.push({
        documentId: docIdStr,
        action: 'migrated',
        pagesBackfilled,
        pagesNormalizedFromRaw,
        retiredDocumentExtractedText: needsDocTextRetirement,
        retiredPageRawTextCount,
      });
    }

    return report;
  }
}
