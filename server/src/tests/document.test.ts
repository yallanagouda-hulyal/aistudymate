import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel, DocumentPage } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Quiz } from '../models/Quiz.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { env } from '../config/env.js';
import { Server } from 'http';
import fs from 'fs';
import {
  buildValidPdf,
  buildPdfOfExactSize,
  buildScannedPdf,
  buildCorruptedPdf,
  buildEncryptedPdf,
  buildOversizedPdf,
} from './pdf-builder.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

async function runDocumentIntegrationTests() {
  console.log('🧪 Starting Phase 5: Study Library & PDF Processing Integration Tests...\n');

  await connectDatabase();
  const app = createApp();

  const TEST_PORT = 5097;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const docUrl = `http://127.0.0.1:${TEST_PORT}/api/documents`;

  // Student A credentials
  const emailA = `student_a_pdf_${Date.now()}@example.com`;
  const passwordA = 'StudyMate123!@#';
  let cookieA = '';

  // Student B credentials (for access isolation tests)
  const emailB = `student_b_pdf_${Date.now()}@example.com`;
  const passwordB = 'StudyMate123!@#';
  let cookieB = '';

  let studentADocumentId = '';
  let studentADocumentPath = '';

  try {
    // -------------------------------------------------------------
    // SETUP: Register Student A & Student B
    // -------------------------------------------------------------
    {
      const resA = await fetch(`${authUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Arjun Gowda',
          email: emailA,
          password: passwordA,
          preferredLanguage: 'English',
        }),
      });
      const rawCookieA = resA.headers.get('set-cookie');
      if (rawCookieA) cookieA = rawCookieA.split(';')[0];

      // Complete onboarding for Student A
      await fetch(`${authUrl}/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          name: 'Arjun Gowda',
          preferredLanguage: 'English',
          targetExams: ['ssc', 'railway'],
          subjects: ['gen_studies', 'quant'],
          dailyStudyGoal: 60,
        }),
      });

      // Register Student B
      const resB = await fetch(`${authUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Kavitha Patil',
          email: emailB,
          password: passwordB,
          preferredLanguage: 'English',
        }),
      });
      const rawCookieB = resB.headers.get('set-cookie');
      if (rawCookieB) cookieB = rawCookieB.split(';')[0];
    }

    // -------------------------------------------------------------
    // Test 1: Successful PDF Upload (2-page valid text PDF)
    // -------------------------------------------------------------
    {
      const validPdf = buildValidPdf(2);
      const formData = new FormData();
      formData.append('file', new Blob([validPdf], { type: 'application/pdf' }), 'polity_chapter1.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: formData,
      });

      const body: any = await res.json();
      const passed =
        res.status === 201 &&
        body.success === true &&
        body.data?.document?._id &&
        body.data.document.pageCount === 2 &&
        body.data.document.processingStatus === 'ready' &&
        !('storagePath' in body.data.document) &&
        !('storedFileName' in body.data.document) &&
        !('extractedText' in body.data.document);

      if (passed) {
        studentADocumentId = body.data.document._id;
      }

      results.push({
        scenario: '1. Successful PDF upload with page extraction & status ready',
        passed,
        details: passed
          ? `Document created with ID: ${studentADocumentId}, pages: ${body.data.document.pageCount}`
          : `Status: ${res.status}, body: ${JSON.stringify(body)}`,
      });
    }

    // -------------------------------------------------------------
    // Test 2: Reject non-PDF files (HTTP 400)
    // -------------------------------------------------------------
    {
      const fakeTextFile = Buffer.from('This is a plain text file, not a valid PDF.');
      const formData = new FormData();
      formData.append('file', new Blob([fakeTextFile], { type: 'text/plain' }), 'notes.txt');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: formData,
      });

      const body: any = await res.json();
      const passed = res.status === 400 && body.success === false;

      results.push({
        scenario: '2. Reject non-PDF files with HTTP 400',
        passed,
        details: passed ? `Rejected non-PDF with message: ${body.error?.message}` : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 3: Reject files over 20 MB (HTTP 400)
    // -------------------------------------------------------------
    {
      const oversized = buildOversizedPdf();
      const formData = new FormData();
      formData.append('file', new Blob([oversized], { type: 'application/pdf' }), 'giant_book.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: formData,
      });

      const body: any = await res.json();
      const passed = res.status === 400 && body.success === false && body.error?.message?.includes('20 MB');

      results.push({
        scenario: '3. Reject files exceeding 20 MB limit with HTTP 400',
        passed,
        details: passed
          ? `Rejected >20MB (${oversized.length} bytes) with: ${body.error?.message}`
          : `Status: ${res.status}, body: ${JSON.stringify(body)}`,
      });
    }

    // -------------------------------------------------------------
    // Test 4: Reject PDFs over 50 pages (51 pages -> HTTP 400)
    // -------------------------------------------------------------
    {
      const longPdf = buildValidPdf(51);
      const formData = new FormData();
      formData.append('file', new Blob([longPdf], { type: 'application/pdf' }), 'long_syllabus_51p.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: formData,
      });

      const body: any = await res.json();
      const passed =
        res.status === 400 &&
        body.success === false &&
        body.error?.message?.includes('50 pages') &&
        body.error?.message?.includes('51 pages');

      results.push({
        scenario: '4. Reject PDFs over 50 pages limit (51 pages) with HTTP 400',
        passed,
        details: passed
          ? `Rejected 51 pages with: ${body.error?.message}`
          : `Status: ${res.status}, body: ${JSON.stringify(body)}`,
      });
    }

    // -------------------------------------------------------------
    // Test 5: Reject corrupted PDFs (HTTP 400)
    // -------------------------------------------------------------
    {
      const corruptPdf = buildCorruptedPdf();
      const formData = new FormData();
      formData.append('file', new Blob([corruptPdf], { type: 'application/pdf' }), 'broken.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: formData,
      });

      const body: any = await res.json();
      const passed = res.status === 400 && body.success === false;

      results.push({
        scenario: '5. Reject corrupted / damaged PDFs with HTTP 400',
        passed,
        details: passed ? `Rejected corrupted PDF with: ${body.error?.message}` : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 6: Reject password-protected PDFs (HTTP 422)
    // -------------------------------------------------------------
    {
      const encPdf = buildEncryptedPdf();
      const formData = new FormData();
      formData.append('file', new Blob([encPdf], { type: 'application/pdf' }), 'protected.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: formData,
      });

      const body: any = await res.json();
      const passed = res.status === 422 && body.success === false && body.error?.message?.includes('password');

      results.push({
        scenario: '6. Reject password-protected PDFs with HTTP 422',
        passed,
        details: passed ? `Rejected encrypted PDF with: ${body.error?.message}` : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 7: Reject scanned/image-only PDFs (HTTP 422)
    // -------------------------------------------------------------
    {
      const scannedPdf = buildScannedPdf();
      const formData = new FormData();
      formData.append('file', new Blob([scannedPdf], { type: 'application/pdf' }), 'scanned_image.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieA },
        body: formData,
      });

      const body: any = await res.json();
      const passed = res.status === 422 && body.success === false && body.error?.message?.includes('scanned');

      results.push({
        scenario: '7. Reject scanned / non-selectable PDFs with HTTP 422',
        passed,
        details: passed ? `Rejected scanned PDF with: ${body.error?.message}` : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 8: Extract text successfully with pageMetadata & DocumentPages
    // -------------------------------------------------------------
    {
      const dbDoc = await DocumentModel.findById(studentADocumentId);
      const pageDocs = await DocumentPage.find({ documentId: studentADocumentId }).sort({ pageNumber: 1 });

      studentADocumentPath = dbDoc?.storagePath || '';

      const passed =
        !!dbDoc &&
        dbDoc.pageMetadata.length === 2 &&
        dbDoc.pageMetadata[0].wordCount > 0 &&
        dbDoc.pageMetadata[0].previewText.length > 0 &&
        pageDocs.length === 2 &&
        pageDocs[0].wordCount > 0;

      results.push({
        scenario: '8. Extract text successfully with pageMetadata and DocumentPage records',
        passed,
        details: passed
          ? `Page 1: ${dbDoc?.pageMetadata[0].wordCount} words, Page 2: ${dbDoc?.pageMetadata[1].wordCount} words`
          : 'Metadata or DocumentPage chunks missing',
      });
    }

    // -------------------------------------------------------------
    // Test 9: List only authenticated student's documents
    // -------------------------------------------------------------
    {
      const res = await fetch(`${docUrl}`, {
        headers: { Cookie: cookieA },
      });

      const body: any = await res.json();
      const docIds = body.data?.documents?.map((d: any) => d._id) || [];
      const passed = res.status === 200 && docIds.includes(studentADocumentId);

      results.push({
        scenario: '9. List only authenticated student documents',
        passed,
        details: passed ? `Student A owns ${body.data.documents.length} document(s)` : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 10: Prevent Student B from accessing Student A document (HTTP 404)
    // -------------------------------------------------------------
    {
      // Student B tries to fetch Student A's document details
      const resGet = await fetch(`${docUrl}/${studentADocumentId}`, {
        headers: { Cookie: cookieB },
      });

      // Student B tries to delete Student A's document
      const resDel = await fetch(`${docUrl}/${studentADocumentId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieB },
      });

      const passed = resGet.status === 404 && resDel.status === 404;

      results.push({
        scenario: '10. Prevent cross-student document access (Student B gets HTTP 404 for Student A doc)',
        passed,
        details: passed
          ? 'Secure multi-tenant ownership verified: HTTP 404 on GET & DELETE'
          : `GET status: ${resGet.status}, DELETE status: ${resDel.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 11: Download owned document file
    // -------------------------------------------------------------
    {
      const res = await fetch(`${docUrl}/${studentADocumentId}/file`, {
        headers: { Cookie: cookieA },
      });

      const contentType = res.headers.get('content-type');
      const arrayBuffer = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const isPdfHeader = buffer.toString('utf-8', 0, 5) === '%PDF-';

      const passed = res.status === 200 && contentType?.includes('pdf') && isPdfHeader;

      results.push({
        scenario: '11. Download owned document file securely with application/pdf streaming',
        passed,
        details: passed ? `Streamed ${buffer.length} bytes with valid %PDF- header` : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 12: Prevent internal storagePath / storedFileName exposure across upload, list, detail & toJSON
    // -------------------------------------------------------------
    {
      const [listRes, detailRes, dbDoc] = await Promise.all([
        fetch(`${docUrl}`, { headers: { Cookie: cookieA } }),
        fetch(`${docUrl}/${studentADocumentId}`, { headers: { Cookie: cookieA } }),
        DocumentModel.findById(studentADocumentId),
      ]);

      const listBody: any = await listRes.json();
      const detailBody: any = await detailRes.json();
      const listedDoc = listBody.data?.documents?.find((d: any) => d._id === studentADocumentId);
      const detailedDoc = detailBody.data?.document;
      const serializedJson = dbDoc ? dbDoc.toJSON() : {};

      const noLeakInList =
        !!listedDoc &&
        !('storagePath' in listedDoc) &&
        !('storedFileName' in listedDoc) &&
        !('extractedText' in listedDoc) &&
        !JSON.stringify(listBody).includes('uploads');

      const noLeakInDetail =
        !!detailedDoc &&
        !('storagePath' in detailedDoc) &&
        !('storedFileName' in detailedDoc) &&
        !('extractedText' in detailedDoc) &&
        !JSON.stringify(detailBody).includes('uploads');

      const noLeakInToJson =
        !('storagePath' in serializedJson) &&
        !('storedFileName' in serializedJson) &&
        !('extractedText' in serializedJson);

      const backendStillHasPath =
        !!dbDoc && typeof dbDoc.storagePath === 'string' && dbDoc.storagePath.length > 0;

      const passed = noLeakInList && noLeakInDetail && noLeakInToJson && backendStillHasPath;

      results.push({
        scenario: '12. Document list, detail, and toJSON never expose storagePath or storedFileName while backend retains internal access',
        passed,
        details: `noLeakList=${noLeakInList}, noLeakDetail=${noLeakInDetail}, noLeakToJson=${noLeakInToJson}, backendHasPath=${backendStillHasPath}`,
      });
    }

    // -------------------------------------------------------------
    // Test 13: Prevent Student B from downloading Student A's PDF file (HTTP 404)
    // -------------------------------------------------------------
    {
      const resFileB = await fetch(`${docUrl}/${studentADocumentId}/file`, {
        headers: { Cookie: cookieB },
      });

      const passed = resFileB.status === 404;
      results.push({
        scenario: '13. Prevent cross-student PDF file download (Student B gets HTTP 404 on /file)',
        passed,
        details: `GET /api/documents/:id/file by Student B returned status ${resFileB.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 14: Delete document and verify physical file cleanup
    // -------------------------------------------------------------
    {
      const res = await fetch(`${docUrl}/${studentADocumentId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA },
      });

      const body: any = await res.json();
      const dbDocAfter = await DocumentModel.findById(studentADocumentId);
      const dbPagesAfter = await DocumentPage.find({ documentId: studentADocumentId });
      const fileStillOnDisk = studentADocumentPath ? fs.existsSync(studentADocumentPath) : false;

      const passed =
        res.status === 200 &&
        body.success === true &&
        dbDocAfter === null &&
        dbPagesAfter.length === 0 &&
        !fileStillOnDisk;

      results.push({
        scenario: '14. Delete document with cascade cleanup of DocumentPage and disk storage',
        passed,
        details: passed
          ? 'MongoDB Document removed, DocumentPages removed, and physical disk file unlinked'
          : `Status: ${res.status}, dbDoc: ${!!dbDocAfter}, fileOnDisk: ${fileStillOnDisk}`,
      });
    }

    // -------------------------------------------------------------
    // Test 15: Accept valid PDF between 5 MB and 20 MB (e.g. 6 MB)
    // -------------------------------------------------------------
    {
      const sixMbBytes = 6 * 1024 * 1024;
      const sixMbPdf = buildPdfOfExactSize(sixMbBytes, 3);
      const formData = new FormData();
      formData.append('file', new Blob([sixMbPdf], { type: 'application/pdf' }), 'textbook_6mb.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieB },
        body: formData,
      });

      const body: any = await res.json();
      const docId = body.data?.document?._id;

      const passed =
        res.status === 201 &&
        body.success === true &&
        body.data?.document?.fileSize === sixMbBytes &&
        body.data?.document?.pageCount === 3;

      if (docId) {
        await fetch(`${docUrl}/${docId}`, { method: 'DELETE', headers: { Cookie: cookieB } });
      }

      results.push({
        scenario: '15. Accept valid PDF between 5 MB and 20 MB (6 MB, 3 pages)',
        passed,
        details: passed
          ? `Accepted 6 MB (${sixMbBytes} bytes) PDF with 3 extracted pages`
          : `Status: ${res.status}, body: ${JSON.stringify(body)}`,
      });
    }

    // -------------------------------------------------------------
    // Test 16: Accept valid PDF at exact 20 MB limit (20 * 1024 * 1024 bytes) & reject 20 MB + 1 byte
    // -------------------------------------------------------------
    {
      const exactTwentyMbBytes = 20 * 1024 * 1024;
      const exactPdf = buildPdfOfExactSize(exactTwentyMbBytes, 2);
      const formData = new FormData();
      formData.append('file', new Blob([exactPdf], { type: 'application/pdf' }), 'exact_20mb.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieB },
        body: formData,
      });

      const body: any = await res.json();
      const docId = body.data?.document?._id;

      // Also verify 20 MB + 1 byte is rejected by validatePdfBuffer
      const oneByteOverValidation = await DocumentProcessingService.validatePdfBuffer(
        Buffer.alloc(exactTwentyMbBytes + 1, 0x20)
      );

      const passed =
        res.status === 201 &&
        body.success === true &&
        body.data?.document?.fileSize === exactTwentyMbBytes &&
        body.data?.document?.pageCount === 2 &&
        oneByteOverValidation.isValid === false &&
        Boolean(oneByteOverValidation.errorMessage?.includes('20 MB'));

      if (docId) {
        await fetch(`${docUrl}/${docId}`, { method: 'DELETE', headers: { Cookie: cookieB } });
      }

      results.push({
        scenario: '16. Accept valid PDF at exact 20 MB limit (20,971,520 bytes) and reject 20 MB + 1 byte',
        passed,
        details: passed
          ? `Accepted exact 20 MB (${exactTwentyMbBytes} bytes); rejected ${exactTwentyMbBytes + 1} bytes`
          : `Status: ${res.status}, overValid: ${oneByteOverValidation.isValid}`,
      });
    }

    // -------------------------------------------------------------
    // Test 17: Accept valid 50-page PDF, extract all 50 DocumentPages & verify AI generation across 50 pages
    // -------------------------------------------------------------
    {
      const fiftyPagePdf = buildValidPdf(50);
      const formData = new FormData();
      formData.append('file', new Blob([fiftyPagePdf], { type: 'application/pdf' }), 'complete_50_pages.pdf');

      const res = await fetch(`${docUrl}/upload`, {
        method: 'POST',
        headers: { Cookie: cookieB },
        body: formData,
      });

      const body: any = await res.json();
      const doc50Id = body.data?.document?._id;
      const pageDocs = doc50Id
        ? await DocumentPage.find({ documentId: doc50Id }).sort({ pageNumber: 1 }).lean()
        : [];

      const studentB = await Student.findOne({ email: emailB });
      const prevMockMode = env.AI_MOCK_MODE;
      const prevInlineWorker = env.ENABLE_INLINE_WORKER;
      env.AI_MOCK_MODE = true;
      env.ENABLE_INLINE_WORKER = false;

      let ai50Passed = false;
      try {
        if (doc50Id && studentB) {
          const studentBIdStr = studentB._id.toString();

          const { job: notesJob } = await AIJobProcessorService.submitJob({
            studentId: studentBIdStr,
            documentId: doc50Id,
            jobType: 'notes',
            configuration: { noteType: 'detailed', pageRange: { allPages: true } },
          });
          const completedNotesJob = await AIJobProcessorService.processJob(notesJob._id.toString());

          const { job: summaryJob } = await AIJobProcessorService.submitJob({
            studentId: studentBIdStr,
            documentId: doc50Id,
            jobType: 'summary',
            configuration: { summaryType: 'short', pageRange: { allPages: true } },
          });
          const completedSummaryJob = await AIJobProcessorService.processJob(summaryJob._id.toString());

          const { job: quizJob } = await AIJobProcessorService.submitJob({
            studentId: studentBIdStr,
            documentId: doc50Id,
            jobType: 'quiz',
            configuration: { numQuestions: 10, difficulty: 'medium', pageRange: { allPages: true } },
          });
          const completedQuizJob = await AIJobProcessorService.processJob(quizJob._id.toString());

          const noteDoc = completedNotesJob?.resultId ? await Note.findById(completedNotesJob.resultId).lean() : null;
          const summaryDoc = completedSummaryJob?.resultId ? await Summary.findById(completedSummaryJob.resultId).lean() : null;
          const quizDoc = completedQuizJob?.resultId ? await Quiz.findById(completedQuizJob.resultId).lean() : null;

          ai50Passed =
            completedNotesJob?.status === 'completed' &&
            noteDoc?.pageReferences?.length === 50 &&
            noteDoc.pageReferences[0] === 1 &&
            noteDoc.pageReferences[49] === 50 &&
            completedSummaryJob?.status === 'completed' &&
            summaryDoc?.pageReferences?.length === 50 &&
            completedQuizJob?.status === 'completed' &&
            quizDoc?.questions?.length === 10;

          await Note.deleteMany({ studentId: studentB._id });
          await Summary.deleteMany({ studentId: studentB._id });
          await Quiz.deleteMany({ studentId: studentB._id });
          await AIJob.deleteMany({ studentId: studentB._id });
        }
      } finally {
        env.AI_MOCK_MODE = prevMockMode;
        env.ENABLE_INLINE_WORKER = prevInlineWorker;
        if (doc50Id) {
          await fetch(`${docUrl}/${doc50Id}`, { method: 'DELETE', headers: { Cookie: cookieB } });
        }
      }

      const passed =
        res.status === 201 &&
        body.success === true &&
        body.data?.document?.pageCount === 50 &&
        pageDocs.length === 50 &&
        pageDocs[0].pageNumber === 1 &&
        pageDocs[49].pageNumber === 50 &&
        ai50Passed;

      results.push({
        scenario: '17. Accept 50-page PDF, store all 50 DocumentPages, and complete Notes, Summary & Quiz generation across 50 pages',
        passed,
        details: passed
          ? `Uploaded 50 pages, stored ${pageDocs.length} DocumentPages (1..50), and generated Notes/Summary/Quiz across all 50 pages`
          : `Status: ${res.status}, pageDocs: ${pageDocs.length}, ai50Passed: ${ai50Passed}`,
      });
    }

    // -------------------------------------------------------------
    // SUMMARY REPORT
    // -------------------------------------------------------------
    console.log('\n======================================================');
    console.log('       PHASE 5 DOCUMENT INTEGRATION TEST RESULTS       ');
    console.log('======================================================');

    let allPassed = true;
    for (const res of results) {
      const mark = res.passed ? '✅ PASS' : '❌ FAIL';
      console.log(`${mark} | ${res.scenario}`);
      if (res.details) {
        console.log(`       ↳ ${res.details}`);
      }
      if (!res.passed) allPassed = false;
    }

    console.log('======================================================');
    const totalPassed = results.filter((r) => r.passed).length;
    console.log(`Total: ${totalPassed}/${results.length} scenarios passed.`);

    if (allPassed) {
      console.log(`🎉 ALL ${results.length} PHASE 5 DOCUMENT SCENARIOS PASSED 100%!\n`);
    } else {
      console.error('⚠️ Some tests failed. Please inspect logs above.\n');
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Fatal error during test execution:', err);
    process.exitCode = 1;
  } finally {
    // Cleanup test accounts
    await Student.deleteMany({ email: { $in: [emailA, emailB] } });
    server.close();
    await disconnectDatabase();
  }
}

runDocumentIntegrationTests();
