import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { Server } from 'http';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { Student } from '../models/Student.js';
import { DocumentModel, DocumentPage } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Quiz, QuizAttempt } from '../models/Quiz.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { generateToken, AUTH_COOKIE_NAME } from '../utils/token.js';
import { buildValidPdf } from './pdf-builder.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function recordResult(scenario: string, passed: boolean, details?: string) {
  results.push({ scenario, passed, details });
  const badge = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${badge} | ${scenario}`);
  if (details) {
    console.log(`       ↳ ${details}`);
  }
}

async function runDataIntegrityTests() {
  console.log('🧪 Starting Task 1J: Data Integrity & Extracted Text Consolidation Tests...\n');

  env.AI_MOCK_MODE = true;
  env.ENABLE_INLINE_WORKER = false;

  await connectDatabase();
  AIJobProcessorService.stopBackgroundQueue();
  AIJobProcessorService.resetShutdownState();

  const app = createApp();
  const TEST_PORT = 5091;
  const server: Server = app.listen(TEST_PORT);
  const docUrl = `http://127.0.0.1:${TEST_PORT}/api/documents`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  const ts = Date.now();
  const emailA = `student_a_1j_${ts}@example.com`;
  const emailB = `student_b_1j_${ts}@example.com`;
  const createdDocIds: string[] = [];
  const tempExternalFiles: string[] = [];
  let studentA: any = null;
  let studentB: any = null;

  try {
    studentA = await Student.create({
      name: 'Student A Integrity',
      email: emailA,
      password: 'Password123!@#',
      preferredLanguage: 'English',
      onboardingCompleted: true,
      targetExams: ['ssc'],
      subjects: ['polity'],
      dailyStudyGoal: 60,
    });
    const cookieA = `${AUTH_COOKIE_NAME}=${generateToken(studentA._id.toString())}`;

    studentB = await Student.create({
      name: 'Student B Integrity',
      email: emailB,
      password: 'Password123!@#',
      preferredLanguage: 'English',
      onboardingCompleted: true,
      targetExams: ['railway'],
      subjects: ['science'],
      dailyStudyGoal: 45,
    });
    const cookieB = `${AUTH_COOKIE_NAME}=${generateToken(studentB._id.toString())}`;

    // =========================================================================
    // Scenario 1: Upload stores canonical DocumentPage.cleanedText without duplicating
    // full Document.extractedText or DocumentPage.rawText, while retaining pageMetadata
    // =========================================================================
    let uploadedDocAId = '';
    let uploadedDocAPath = '';
    {
      const pdfBuffer = buildValidPdf(3);
      const uploadedDoc = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentA._id.toString(),
        originalFileName: 'Canonical_Polity_3Pages.pdf',
        buffer: pdfBuffer,
      });
      uploadedDocAId = uploadedDoc._id.toString();
      uploadedDocAPath = uploadedDoc.storagePath;
      createdDocIds.push(uploadedDocAId);

      const rawDbDoc = await DocumentModel.findById(uploadedDoc._id).lean();
      const pageDocs = await DocumentPage.find({ documentId: uploadedDoc._id })
        .sort({ pageNumber: 1 })
        .lean();

      const noDuplicateFullTextOnDoc = !!rawDbDoc && rawDbDoc.extractedText === '';
      const pageMetadataRetained =
        !!rawDbDoc &&
        rawDbDoc.pageMetadata.length === 3 &&
        rawDbDoc.pageMetadata.every((m, idx) => m.pageNumber === idx + 1 && m.previewText.length > 0);
      const canonicalCleanedTextPopulated =
        pageDocs.length === 3 &&
        pageDocs.every(
          (p, idx) =>
            p.pageNumber === idx + 1 &&
            p.cleanedText.trim().length > 20 &&
            (p.rawText === '' || p.rawText === undefined)
        );

      const passed = noDuplicateFullTextOnDoc && pageMetadataRetained && canonicalCleanedTextPopulated;
      recordResult(
        '1. PDF ingestion stores canonical DocumentPage.cleanedText without duplicating Document.extractedText or DocumentPage.rawText',
        passed,
        `docExtractedTextLen=${rawDbDoc?.extractedText?.length ?? -1}, pageCount=${pageDocs.length}, previews=${rawDbDoc?.pageMetadata?.length ?? 0}, rawTextEmpty=${pageDocs.every((p) => !p.rawText)}`
      );
    }

    // =========================================================================
    // Scenario 2: Page ordering & page-range citation grounding from canonical cleanedText
    // =========================================================================
    {
      const orderDoc = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Page_Order_Test.pdf',
        storedFileName: `doc_order_${ts}.pdf`,
        storagePath: 'uploads/documents/dummy_test_path.pdf',
        fileSize: 1024,
        pageCount: 3,
        extractedText: '',
        pageMetadata: [
          { pageNumber: 1, wordCount: 25, charCount: 150, previewText: 'Page 1 preview' },
          { pageNumber: 2, wordCount: 25, charCount: 150, previewText: 'Page 2 preview' },
          { pageNumber: 3, wordCount: 25, charCount: 150, previewText: 'Page 3 preview' },
        ],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_order_${ts}`,
      });
      createdDocIds.push(orderDoc._id.toString());

      // Insert pages out of order (3, 1, 2)
      await DocumentPage.insertMany([
        {
          documentId: orderDoc._id,
          pageNumber: 3,
          rawText: '',
          cleanedText:
            'Page 3 covers Article 32 Constitutional Remedies and writs of Habeas Corpus, Mandamus, Prohibition, Certiorari, and Quo Warranto.',
          wordCount: 20,
          tokenEstimate: 26,
        },
        {
          documentId: orderDoc._id,
          pageNumber: 1,
          rawText: '',
          cleanedText:
            'Page 1 covers Article 14 Equality before law and equal protection of laws under Part III of the Indian Constitution.',
          wordCount: 20,
          tokenEstimate: 26,
        },
        {
          documentId: orderDoc._id,
          pageNumber: 2,
          rawText: '',
          cleanedText:
            'Page 2 covers Article 19 six fundamental freedoms including speech and expression, assembly, association, movement, residence, and profession.',
          wordCount: 20,
          tokenEstimate: 26,
        },
      ]);

      const allPages = await DocumentProcessingService.getCanonicalPagesForAI({
        documentId: orderDoc._id,
        pageCount: 3,
      });

      const rangePages = await DocumentProcessingService.getCanonicalPagesForAI({
        documentId: orderDoc._id,
        pageCount: 3,
        pageRange: { allPages: false, startPage: 2, endPage: 3 },
      });

      const orderCorrect =
        allPages.length === 3 &&
        allPages[0]?.pageNumber === 1 &&
        allPages[1]?.pageNumber === 2 &&
        allPages[2]?.pageNumber === 3 &&
        allPages[0].text.includes('Article 14') &&
        allPages[1].text.includes('Article 19') &&
        allPages[2].text.includes('Article 32');

      const rangeCorrect =
        rangePages.length === 2 &&
        rangePages[0]?.pageNumber === 2 &&
        rangePages[1]?.pageNumber === 3;

      const passed = orderCorrect && rangeCorrect;
      recordResult(
        '2. Canonical page retrieval preserves strict ascending page order and page-range filtering',
        passed,
        `allPages=[${allPages.map((p) => p.pageNumber).join(',')}], rangePages=[${rangePages.map((p) => p.pageNumber).join(',')}]`
      );
    }

    // =========================================================================
    // Scenario 3: Notes, Summary, and Quiz generation all succeed using only DocumentPage.cleanedText
    // and produce accurate page citations
    // =========================================================================
    let noteAId = '';
    let summaryAId = '';
    let quizAId = '';
    let attemptAId = '';
    {
      const notesJob = await AIJob.create({
        studentId: studentA._id,
        documentId: uploadedDocAId,
        jobType: 'notes',
        configuration: {
          noteType: 'detailed',
          pageRange: { allPages: false, startPage: 2, endPage: 3 },
          targetExam: 'ssc',
          customFocus: 'Constitutional Governance',
        },
        status: 'pending',
      });

      const summaryJob = await AIJob.create({
        studentId: studentA._id,
        documentId: uploadedDocAId,
        jobType: 'summary',
        configuration: {
          summaryType: 'short',
          pageRange: { allPages: true },
          targetExam: 'ssc',
        },
        status: 'pending',
      });

      const quizJob = await AIJob.create({
        studentId: studentA._id,
        documentId: uploadedDocAId,
        jobType: 'quiz',
        configuration: {
          numQuestions: 5,
          difficulty: 'medium',
          pageRange: { allPages: false, startPage: 1, endPage: 2 },
          targetExam: 'ssc',
        },
        status: 'pending',
      });

      const [doneNotes, doneSummary, doneQuiz] = await Promise.all([
        AIJobProcessorService.processJob(notesJob._id.toString()),
        AIJobProcessorService.processJob(summaryJob._id.toString()),
        AIJobProcessorService.processJob(quizJob._id.toString()),
      ]);

      const noteDoc = doneNotes?.resultId ? await Note.findById(doneNotes.resultId) : null;
      const summaryDoc = doneSummary?.resultId ? await Summary.findById(doneSummary.resultId) : null;
      const quizDoc = doneQuiz?.resultId ? await Quiz.findById(doneQuiz.resultId) : null;

      if (noteDoc) noteAId = noteDoc._id.toString();
      if (summaryDoc) summaryAId = summaryDoc._id.toString();
      if (quizDoc) quizAId = quizDoc._id.toString();

      // Submit a quiz attempt on quizDoc
      const submitRes = await fetch(`${aiUrl}/quizzes/${quizAId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          answers: [
            { questionIndex: 0, selectedOptionIndex: 0 },
            { questionIndex: 1, selectedOptionIndex: 1 },
          ],
          timeSpentSeconds: 45,
        }),
      });
      const submitBody: any = await submitRes.json();
      attemptAId = submitBody.data?.attempt?._id || '';

      const notesPageRefsValid =
        !!noteDoc &&
        noteDoc.pageReferences.length > 0 &&
        noteDoc.pageReferences.every((p) => p >= 2 && p <= 3);

      const quizPageRefsValid =
        !!quizDoc &&
        quizDoc.questions.length === 5 &&
        quizDoc.questions.every((q) => q.sourcePageNumber >= 1 && q.sourcePageNumber <= 2);

      const passed =
        doneNotes?.status === 'completed' &&
        doneSummary?.status === 'completed' &&
        doneQuiz?.status === 'completed' &&
        notesPageRefsValid &&
        !!summaryDoc &&
        summaryDoc.content.length > 30 &&
        quizPageRefsValid &&
        submitRes.status === 200 &&
        Boolean(attemptAId);

      recordResult(
        '3. AI Notes, Summary, and Quiz generation succeed from canonical DocumentPage.cleanedText with grounded page citations',
        passed,
        `notesRefs=[${noteDoc?.pageReferences.join(',')}], summaryLen=${summaryDoc?.content.length}, quizQuestions=${quizDoc?.questions.length}, attemptId=${attemptAId}`
      );
    }

    // =========================================================================
    // Scenario 4: Missing or incomplete page text is handled safely without crashing
    // =========================================================================
    {
      const emptyPageDoc = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Missing_Text_Doc.pdf',
        storedFileName: `doc_missing_text_${ts}.pdf`,
        storagePath: 'uploads/documents/dummy_test_path.pdf',
        fileSize: 256,
        pageCount: 2,
        extractedText: '',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_missing_${ts}`,
      });
      createdDocIds.push(emptyPageDoc._id.toString());

      await DocumentPage.create({
        documentId: emptyPageDoc._id,
        pageNumber: 1,
        rawText: '',
        cleanedText: '   ',
        wordCount: 0,
        tokenEstimate: 0,
      });

      const emptyJob = await AIJob.create({
        studentId: studentA._id,
        documentId: emptyPageDoc._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'pending',
      });

      const processed = await AIJobProcessorService.processJob(emptyJob._id.toString());
      const passed =
        processed?.status === 'failed' &&
        processed?.lastErrorCategory === 'permanent' &&
        processed?.attempts === 1 &&
        Boolean(processed?.errorMessage?.includes('No selectable text'));

      recordResult(
        '4. Missing or empty canonical page text fails permanently and safely on first attempt',
        passed,
        `status=${processed?.status}, category=${processed?.lastErrorCategory}, error="${processed?.errorMessage}"`
      );
    }

    // =========================================================================
    // Scenario 5: Backward-compatible migration dry-run, execution, and idempotency
    // (Backfills missing pages from legacy extractedText, normalizes rawText, skips invalid docs)
    // =========================================================================
    {
      // Doc 1: Legacy document with extractedText and zero DocumentPage records
      const legacyDocNoPages = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Legacy_No_Pages.pdf',
        storedFileName: `doc_leg_nopages_${ts}.pdf`,
        storagePath: 'uploads/documents/dummy_test_path.pdf',
        fileSize: 512,
        pageCount: 2,
        extractedText:
          'Page one legacy constitutional history text.\fPage two legacy parliamentary system text.',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_leg1_${ts}`,
      });
      createdDocIds.push(legacyDocNoPages._id.toString());

      // Doc 2: Legacy document with DocumentPage having rawText and unretired Document.extractedText
      const legacyDocWithRaw = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Legacy_With_Raw.pdf',
        storedFileName: `doc_leg_raw_${ts}.pdf`,
        storagePath: 'uploads/documents/dummy_test_path.pdf',
        fileSize: 512,
        pageCount: 1,
        extractedText: 'Duplicate full text on parent document.',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_leg2_${ts}`,
      });
      createdDocIds.push(legacyDocWithRaw._id.toString());

      await DocumentPage.create({
        documentId: legacyDocWithRaw._id,
        pageNumber: 1,
        rawText: '  Raw   uncleaned   text   from   legacy   page  ',
        cleanedText: 'Raw uncleaned text from legacy page',
        wordCount: 6,
        tokenEstimate: 8,
      });

      // Doc 3: Invalid document with neither extractedText nor DocumentPage text
      const invalidDoc = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Legacy_Invalid_Empty.pdf',
        storedFileName: `doc_leg_invalid_${ts}.pdf`,
        storagePath: 'uploads/documents/dummy_test_path.pdf',
        fileSize: 128,
        pageCount: 1,
        extractedText: '   ',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_leg3_${ts}`,
      });
      createdDocIds.push(invalidDoc._id.toString());

      const targetIds = [legacyDocNoPages._id, legacyDocWithRaw._id, invalidDoc._id];

      // 1. Dry-run first
      const dryRunReport = await DocumentProcessingService.migrateLegacyExtractedText({
        dryRun: true,
        documentIds: targetIds,
      });

      // Verify dry-run did not mutate database
      const doc1AfterDryRun = await DocumentModel.findById(legacyDocNoPages._id).lean();
      const pages1AfterDryRun = await DocumentPage.countDocuments({ documentId: legacyDocNoPages._id });

      // 2. Execute live migration
      const liveReport = await DocumentProcessingService.migrateLegacyExtractedText({
        dryRun: false,
        documentIds: targetIds,
      });

      const doc1AfterLive = await DocumentModel.findById(legacyDocNoPages._id).lean();
      const pages1AfterLive = await DocumentPage.find({ documentId: legacyDocNoPages._id })
        .sort({ pageNumber: 1 })
        .lean();
      const doc2AfterLive = await DocumentModel.findById(legacyDocWithRaw._id).lean();
      const page2AfterLive = await DocumentPage.findOne({ documentId: legacyDocWithRaw._id }).lean();

      // 3. Re-run migration to verify idempotency
      const idempotentReport = await DocumentProcessingService.migrateLegacyExtractedText({
        dryRun: false,
        documentIds: targetIds,
      });

      const passed =
        dryRunReport.dryRun === true &&
        dryRunReport.migratedDocumentsCount === 2 &&
        dryRunReport.skippedInvalidDocumentsCount === 1 &&
        pages1AfterDryRun === 0 &&
        (doc1AfterDryRun?.extractedText?.length || 0) > 0 &&
        liveReport.migratedDocumentsCount === 2 &&
        liveReport.backfilledPagesCount === 2 &&
        liveReport.retiredDocumentExtractedTextCount === 2 &&
        liveReport.retiredPageRawTextCount === 1 &&
        doc1AfterLive?.extractedText === '' &&
        pages1AfterLive.length === 2 &&
        pages1AfterLive[0]?.cleanedText === 'Page one legacy constitutional history text.' &&
        pages1AfterLive[1]?.cleanedText === 'Page two legacy parliamentary system text.' &&
        doc2AfterLive?.extractedText === '' &&
        page2AfterLive?.rawText === '' &&
        page2AfterLive?.cleanedText === 'Raw uncleaned text from legacy page' &&
        idempotentReport.migratedDocumentsCount === 0 &&
        idempotentReport.alreadyConsolidatedCount === 2 &&
        idempotentReport.skippedInvalidDocumentsCount === 1;

      recordResult(
        '5. Legacy text migration supports dry-run, backfills missing pages, retires duplicate fields, skips invalid docs, and is idempotent',
        passed,
        `dryRunMigrated=${dryRunReport.migratedDocumentsCount}, liveBackfilled=${liveReport.backfilledPagesCount}, secondRunMigrated=${idempotentReport.migratedDocumentsCount}, alreadyConsolidated=${idempotentReport.alreadyConsolidatedCount}`
      );
    }

    // =========================================================================
    // Scenario 6: Another student cannot delete Student A's document (HTTP 404)
    // =========================================================================
    {
      const resB = await fetch(`${docUrl}/${uploadedDocAId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieB },
      });

      const docStillThere = await DocumentModel.findById(uploadedDocAId);
      const pagesStillThere = await DocumentPage.countDocuments({ documentId: uploadedDocAId });

      const passed = resB.status === 404 && !!docStillThere && pagesStillThere === 3;
      recordResult(
        '6. Cross-student deletion blocked: Student B cannot delete Student A document',
        passed,
        `status=${resB.status}, docExists=${!!docStillThere}, pages=${pagesStillThere}`
      );
    }

    // =========================================================================
    // Scenario 7: Create Student B unrelated data and a pending job for Student A's document,
    // then delete Student A's document -> verify:
    // - Document & DocumentPages deleted
    // - Physical PDF removed from disk
    // - Pending AIJob cancelled & cannot be claimed
    // - Notes, Summaries, Quizzes, QuizAttempts preserved with documentId: null
    // - Preserved Quiz can still be practiced/submitted after source document deletion
    // - Unrelated Student B data is completely unaffected
    // =========================================================================
    {
      // Seed Student B document, note, and pending job
      const docB = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentB._id.toString(),
        originalFileName: 'StudentB_Science.pdf',
        buffer: buildValidPdf(2),
      });
      createdDocIds.push(docB._id.toString());

      const noteB = await Note.create({
        studentId: studentB._id,
        documentId: docB._id,
        title: 'Student B Science Note',
        noteType: 'short',
        content: 'Newton laws of motion summary note.',
        keyPoints: ['First Law'],
        pageReferences: [1],
      });

      const pendingJobB = await AIJob.create({
        studentId: studentB._id,
        documentId: docB._id,
        jobType: 'summary',
        configuration: { summaryType: 'short' },
        status: 'pending',
      });

      // Seed a pending AI job on Student A's document before deletion
      const pendingJobA = await AIJob.create({
        studentId: studentA._id,
        documentId: uploadedDocAId,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'pending',
      });

      const fileExistedBefore = fs.existsSync(uploadedDocAPath);

      // Student A deletes their document via HTTP API
      const delRes = await fetch(`${docUrl}/${uploadedDocAId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA },
      });
      const delBody: any = await delRes.json();

      const docAAfter = await DocumentModel.findById(uploadedDocAId);
      const pagesAAfter = await DocumentPage.countDocuments({ documentId: uploadedDocAId });
      const fileExistsAfter = fs.existsSync(uploadedDocAPath);

      // Check pendingJobA state & verify worker cannot claim it
      const pendingJobAAfter = await AIJob.findById(pendingJobA._id);
      const claimAttemptOnCancelled = await AIJobProcessorService.claimJob(
        pendingJobA._id.toString()
      );

      // Check preserved Note, Summary, Quiz, QuizAttempt for Student A
      const preservedNote = await Note.findById(noteAId);
      const preservedSummary = await Summary.findById(summaryAId);
      const preservedQuiz = await Quiz.findById(quizAId);
      const preservedAttempt = await QuizAttempt.findById(attemptAId);

      // Also verify Student A can still fetch their Notes, Summaries, Quizzes via API and submit a new QuizAttempt!
      const [notesListRes, summariesListRes, quizzesListRes, retakeRes] = await Promise.all([
        fetch(`${aiUrl}/notes`, { headers: { Cookie: cookieA } }),
        fetch(`${aiUrl}/summaries`, { headers: { Cookie: cookieA } }),
        fetch(`${aiUrl}/quizzes`, { headers: { Cookie: cookieA } }),
        fetch(`${aiUrl}/quizzes/${quizAId}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookieA },
          body: JSON.stringify({
            answers: [{ questionIndex: 0, selectedOptionIndex: 0 }],
            timeSpentSeconds: 30,
          }),
        }),
      ]);

      // Check Student B unrelated data
      const docBAfter = await DocumentModel.findById(docB._id);
      const pagesBAfter = await DocumentPage.countDocuments({ documentId: docB._id });
      const noteBAfter = await Note.findById(noteB._id);
      const pendingJobBAfter = await AIJob.findById(pendingJobB._id);

      const docAndPagesCleaned =
        delRes.status === 200 &&
        delBody.success === true &&
        fileExistedBefore &&
        !fileExistsAfter &&
        docAAfter === null &&
        pagesAAfter === 0;

      const pendingJobCancelledAndUnclaimable =
        pendingJobAAfter?.status === 'failed' &&
        pendingJobAAfter?.lastErrorCategory === 'permanent' &&
        pendingJobAAfter?.claimToken === null &&
        claimAttemptOnCancelled === null;

      const resourcesPreservedWithNullDocRef =
        !!preservedNote &&
        preservedNote.studentId.toString() === studentA._id.toString() &&
        preservedNote.documentId === null &&
        preservedNote.title.length > 0 &&
        !!preservedSummary &&
        preservedSummary.studentId.toString() === studentA._id.toString() &&
        preservedSummary.documentId === null &&
        !!preservedQuiz &&
        preservedQuiz.studentId.toString() === studentA._id.toString() &&
        preservedQuiz.documentId === null &&
        preservedQuiz.questions.length === 5 &&
        !!preservedAttempt &&
        preservedAttempt.studentId.toString() === studentA._id.toString() &&
        preservedAttempt.documentId === null &&
        notesListRes.status === 200 &&
        summariesListRes.status === 200 &&
        quizzesListRes.status === 200 &&
        retakeRes.status === 200;

      const studentBUnaffected =
        !!docBAfter &&
        pagesBAfter === 2 &&
        noteBAfter?.documentId?.toString() === docB._id.toString() &&
        pendingJobBAfter?.status === 'pending';

      recordResult(
        '7. Owner deletion removes Document, DocumentPages, and PDF file while cancelling pending AIJob',
        docAndPagesCleaned && pendingJobCancelledAndUnclaimable,
        `httpStatus=${delRes.status}, fileRemoved=${!fileExistsAfter}, pagesAfter=${pagesAAfter}, cancelledJobStatus=${pendingJobAAfter?.status}, claimable=${claimAttemptOnCancelled !== null}`
      );

      recordResult(
        '8. Student-generated Notes, Summaries, Quizzes, and QuizAttempts are preserved with documentId=null and remain usable',
        resourcesPreservedWithNullDocRef,
        `noteDocId=${preservedNote?.documentId}, summaryDocId=${preservedSummary?.documentId}, quizDocId=${preservedQuiz?.documentId}, attemptDocId=${preservedAttempt?.documentId}, retakeStatus=${retakeRes.status}`
      );

      recordResult(
        '9. Unrelated student documents, pages, notes, and pending jobs remain completely unaffected',
        studentBUnaffected,
        `docBExists=${!!docBAfter}, pagesB=${pagesBAfter}, noteBDocId=${noteBAfter?.documentId}, jobBStatus=${pendingJobBAfter?.status}`
      );
    }

    // =========================================================================
    // Scenario 10: Repeated deletion request is safe and idempotent
    // =========================================================================
    {
      const secondDeleteServiceResult = await DocumentProcessingService.deleteDocument(
        uploadedDocAId,
        studentA._id.toString()
      );
      const secondDeleteHttpRes = await fetch(`${docUrl}/${uploadedDocAId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA },
      });

      // Verify preserved resources are still intact after repeated delete calls
      const noteStillExists = await Note.findById(noteAId);
      const quizStillExists = await Quiz.findById(quizAId);

      const passed =
        secondDeleteServiceResult === false &&
        secondDeleteHttpRes.status === 404 &&
        !!noteStillExists &&
        !!quizStillExists;

      recordResult(
        '10. Repeated document deletion requests are safe and idempotent',
        passed,
        `serviceReturned=${secondDeleteServiceResult}, httpStatus=${secondDeleteHttpRes.status}, noteIntact=${!!noteStillExists}`
      );
    }

    // =========================================================================
    // Scenario 11: Race condition — Worker claims job & finishes Gemini, Student deletes
    // document right before worker persists output -> Worker must NOT create Note/Summary/Quiz
    // =========================================================================
    {
      const raceDoc = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentA._id.toString(),
        originalFileName: 'InFlight_Race_Document.pdf',
        buffer: buildValidPdf(2),
      });
      createdDocIds.push(raceDoc._id.toString());

      const inFlightNotesJob = await AIJob.create({
        studentId: studentA._id,
        documentId: raceDoc._id,
        jobType: 'notes',
        configuration: { noteType: 'detailed', targetExam: 'ssc' },
        status: 'pending',
      });

      // Execute job, and inside onBeforeComplete (after Gemini returns, right before Note persistence),
      // student deletes the document!
      let deletedDuringWorkerRun = false;
      const workerResult = await AIJobProcessorService.processJob(
        inFlightNotesJob._id.toString(),
        {
          workerId: 'worker-inflight-race',
          onBeforeComplete: async () => {
            deletedDuringWorkerRun = await DocumentProcessingService.deleteDocument(
              raceDoc._id.toString(),
              studentA._id.toString()
            );
          },
        }
      );

      const jobInDb = await AIJob.findById(inFlightNotesJob._id);
      const noteCreatedForJob = await Note.findOne({ sourceJobId: inFlightNotesJob._id });
      const notesWithDeletedDocId = await Note.countDocuments({ documentId: raceDoc._id });

      const passed =
        deletedDuringWorkerRun === true &&
        workerResult === null &&
        jobInDb?.status === 'failed' &&
        jobInDb?.lastErrorCategory === 'permanent' &&
        jobInDb?.claimToken === null &&
        jobInDb?.resultId === null &&
        noteCreatedForJob === null &&
        notesWithDeletedDocId === 0;

      recordResult(
        '11. Processing worker race protection: deleting document after LLM completion prevents saving new resources',
        passed,
        `deletedDuringRun=${deletedDuringWorkerRun}, workerReturned=${workerResult}, jobStatus=${jobInDb?.status}, noteCreated=${!!noteCreatedForJob}`
      );
    }

    // =========================================================================
    // Scenario 12: Stale worker with old claimToken cannot recreate resources or complete
    // a job after document deletion
    // =========================================================================
    {
      const staleDoc = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentA._id.toString(),
        originalFileName: 'Stale_Worker_Delete_Doc.pdf',
        buffer: buildValidPdf(2),
      });
      createdDocIds.push(staleDoc._id.toString());

      const staleJob = await AIJob.create({
        studentId: studentA._id,
        documentId: staleDoc._id,
        jobType: 'quiz',
        configuration: { numQuestions: 5, difficulty: 'medium' },
        status: 'pending',
      });

      // Worker claims job
      const claimed = await AIJobProcessorService.claimJob(staleJob._id.toString(), {
        workerId: 'stale-worker-after-delete',
      });

      // Student deletes the document while worker holds the claim
      const deleted = await DocumentProcessingService.deleteDocument(
        staleDoc._id.toString(),
        studentA._id.toString()
      );

      // Now the stale worker tries to run executeClaimedJob and also tries direct verifyJobAndDocumentForPersistence / completeJobWithOwnership
      const canPersist = await AIJobProcessorService.verifyJobAndDocumentForPersistence({
        jobId: staleJob._id,
        claimToken: claimed!.claimToken,
        documentId: staleDoc._id,
        studentId: studentA._id,
      });

      const execResult = await AIJobProcessorService.executeClaimedJob(claimed!);
      const quizCreated = await Quiz.findOne({ sourceJobId: staleJob._id });
      const finalJob = await AIJob.findById(staleJob._id);

      const passed =
        deleted === true &&
        canPersist === false &&
        execResult === null &&
        finalJob?.status === 'failed' &&
        finalJob?.claimToken === null &&
        finalJob?.resultId === null &&
        quizCreated === null;

      recordResult(
        '12. Stale worker with pre-deletion claimToken cannot persist resources or mark job completed after document deletion',
        passed,
        `canPersist=${canPersist}, finalJobStatus=${finalJob?.status}, quizCreated=${!!quizCreated}`
      );
    }

    // =========================================================================
    // Scenario 13: Filesystem cleanup failure (missing file) & path-traversal protection
    // (never deletes files outside uploads/documents)
    // =========================================================================
    {
      // Create a temporary file OUTSIDE uploads/documents (in process.cwd())
      const outsideFilePath = path.resolve(
        process.cwd(),
        `temp_outside_guard_${ts}.txt`
      );
      await fsp.writeFile(outsideFilePath, 'DO NOT DELETE THIS FILE');
      tempExternalFiles.push(outsideFilePath);

      const outsidePathDoc = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Outside_Path_Guard.pdf',
        storedFileName: `doc_outside_${ts}.pdf`,
        storagePath: outsideFilePath, // Points outside uploads/documents!
        fileSize: 512,
        pageCount: 1,
        extractedText: '',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_outside_${ts}`,
      });
      createdDocIds.push(outsidePathDoc._id.toString());

      const missingFileDoc = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Missing_Disk_File.pdf',
        storedFileName: `doc_missing_disk_${ts}.pdf`,
        storagePath: path.join(
          DocumentProcessingService.getStorageDirectory(),
          `non_existent_${ts}.pdf`
        ),
        fileSize: 512,
        pageCount: 1,
        extractedText: '',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_missing_disk_${ts}`,
      });
      createdDocIds.push(missingFileDoc._id.toString());

      const delOutside = await DocumentProcessingService.deleteDocument(
        outsidePathDoc._id.toString(),
        studentA._id.toString()
      );
      const outsideFileStillExists = fs.existsSync(outsideFilePath);

      const delMissing = await DocumentProcessingService.deleteDocument(
        missingFileDoc._id.toString(),
        studentA._id.toString()
      );
      const missingDocInDb = await DocumentModel.findById(missingFileDoc._id);

      const passed =
        delOutside === true &&
        outsideFileStillExists === true &&
        delMissing === true &&
        missingDocInDb === null;

      recordResult(
        '13. Filesystem cleanup handles missing files gracefully and refuses to delete files outside storage directory',
        passed,
        `outsideFileProtected=${outsideFileStillExists}, missingFileDocCleaned=${missingDocInDb === null}`
      );
    }

    // =========================================================================
    // Scenario 14: Failed document deletion recovery after `isDeleting` becomes true:
    // - Simulate a crash/failure right after `isDeleting: true` is set
    // - Verify AI jobs cannot be submitted or generate new resources for the deleting document
    // - Verify repeating deletion AND `recoverInterruptedDeletions` safely resume and finish cleanup
    // =========================================================================
    {
      const interruptedDoc = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentA._id.toString(),
        originalFileName: 'Interrupted_Delete_Doc.pdf',
        buffer: buildValidPdf(2),
      });
      createdDocIds.push(interruptedDoc._id.toString());

      // Create an existing Note and an in-flight AIJob before deletion starts
      const existingNote = await Note.create({
        studentId: studentA._id,
        documentId: interruptedDoc._id,
        title: 'Existing Note Before Interrupted Delete',
        noteType: 'short',
        content: 'Existing note content that must be preserved with documentId=null.',
        keyPoints: ['Point 1'],
        pageReferences: [1],
      });

      const activeJobBeforeFailure = await AIJob.create({
        studentId: studentA._id,
        documentId: interruptedDoc._id,
        jobType: 'summary',
        configuration: { summaryType: 'short' },
        status: 'pending',
      });
      const claimedBeforeFailure = await AIJobProcessorService.claimJob(
        activeJobBeforeFailure._id.toString(),
        { workerId: 'worker-during-interrupted-delete' }
      );

      // Simulate failure immediately after step 1 (`isDeleting: true`) before steps 2-6 run
      await DocumentModel.updateOne(
        { _id: interruptedDoc._id, studentId: studentA._id },
        { $set: { isDeleting: true } }
      );

      // 1. Verify new AI job submission is blocked while `isDeleting: true`
      let submitBlocked = false;
      try {
        await AIJobProcessorService.submitJob({
          studentId: studentA._id.toString(),
          documentId: interruptedDoc._id.toString(),
          jobType: 'notes',
          configuration: { noteType: 'short' },
        });
      } catch (err: any) {
        submitBlocked = err?.statusCode === 404;
      }

      // 2. Verify in-flight worker cannot generate/persist a new Summary while `isDeleting: true`
      const workerResultOnDeletingDoc = await AIJobProcessorService.executeClaimedJob(
        claimedBeforeFailure!
      );
      const summaryCreatedForDeletingDoc = await Summary.findOne({
        sourceJobId: activeJobBeforeFailure._id,
      });
      const jobStateAfterWorker = await AIJob.findById(activeJobBeforeFailure._id);

      // 3. Verify repeating deletion / `recoverInterruptedDeletions` safely resumes and completes cleanup
      const recoveryReport = await DocumentProcessingService.recoverInterruptedDeletions({
        documentId: interruptedDoc._id,
      });

      const docAfterRecovery = await DocumentModel.findById(interruptedDoc._id);
      const pagesAfterRecovery = await DocumentPage.countDocuments({
        documentId: interruptedDoc._id,
      });
      const fileExistsAfterRecovery = fs.existsSync(interruptedDoc.storagePath);
      const noteAfterRecovery = await Note.findById(existingNote._id);

      const passed =
        submitBlocked === true &&
        workerResultOnDeletingDoc?.status === 'failed' &&
        jobStateAfterWorker?.status === 'failed' &&
        jobStateAfterWorker?.lastErrorCategory === 'permanent' &&
        summaryCreatedForDeletingDoc === null &&
        recoveryReport.inspectedCount === 1 &&
        recoveryReport.completedCount === 1 &&
        docAfterRecovery === null &&
        pagesAfterRecovery === 0 &&
        !fileExistsAfterRecovery &&
        !!noteAfterRecovery &&
        noteAfterRecovery.documentId === null;

      recordResult(
        '14. Failed deletion recovery: document stuck at isDeleting=true blocks AI generation and safely completes via retry/recovery',
        passed,
        `submitBlocked=${submitBlocked}, summaryCreated=${!!summaryCreatedForDeletingDoc}, recovered=${recoveryReport.completedCount}, docRemoved=${docAfterRecovery === null}, notePreservedUnlinked=${noteAfterRecovery?.documentId === null}`
      );
    }

    // =========================================================================
    // Scenario 15: Simulated PDF unlink failure retains durable tombstone (`isDeleting: true`)
    // so physical file is never orphaned, and subsequent retry removes both file and tombstone
    // =========================================================================
    {
      const unlinkFailDoc = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentA._id.toString(),
        originalFileName: 'Transient_Unlink_Error.pdf',
        buffer: buildValidPdf(2),
      });
      createdDocIds.push(unlinkFailDoc._id.toString());

      // Intercept safeUnlinkStoredFile once to simulate a transient EPERM/EBUSY filesystem unlink failure
      const originalSafeUnlink = DocumentProcessingService.safeUnlinkStoredFile.bind(
        DocumentProcessingService
      );
      let simulatedUnlinkErrorTriggered = false;
      DocumentProcessingService.safeUnlinkStoredFile = async (
        storagePath?: string | null,
        storedFileName?: string | null
      ) => {
        if (!simulatedUnlinkErrorTriggered && storagePath === unlinkFailDoc.storagePath) {
          simulatedUnlinkErrorTriggered = true;
          return { fileDeleted: false, reason: 'unlink_error' };
        }
        return originalSafeUnlink(storagePath, storedFileName);
      };

      let firstDeleteResult = false;
      try {
        firstDeleteResult = await DocumentProcessingService.deleteDocument(
          unlinkFailDoc._id.toString(),
          studentA._id.toString()
        );
      } finally {
        DocumentProcessingService.safeUnlinkStoredFile = originalSafeUnlink;
      }

      // Verify after transient unlink failure:
      // - DocumentPages are already cleaned up
      // - Physical file still exists on disk
      // - DocumentModel tombstone (`isDeleting: true`) is retained in DB so file is NOT orphaned
      // - Document is hidden from student's GET /api/documents list
      const tombstoneAfterFail = await DocumentModel.findById(unlinkFailDoc._id).lean();
      const pagesAfterFail = await DocumentPage.countDocuments({ documentId: unlinkFailDoc._id });
      const fileOnDiskAfterFail = fs.existsSync(unlinkFailDoc.storagePath);
      const listResDuringTombstone = await fetch(`${docUrl}`, { headers: { Cookie: cookieA } });
      const listBodyDuringTombstone: any = await listResDuringTombstone.json();
      const visibleInList = (listBodyDuringTombstone.data?.documents || []).some(
        (d: any) => d._id === unlinkFailDoc._id.toString()
      );

      // Now run retry/recovery once transient filesystem error has cleared
      const retryRecovery = await DocumentProcessingService.recoverInterruptedDeletions({
        documentId: unlinkFailDoc._id,
      });

      const docAfterRetry = await DocumentModel.findById(unlinkFailDoc._id);
      const fileOnDiskAfterRetry = fs.existsSync(unlinkFailDoc.storagePath);

      const passed =
        firstDeleteResult === true &&
        simulatedUnlinkErrorTriggered === true &&
        !!tombstoneAfterFail &&
        tombstoneAfterFail.isDeleting === true &&
        pagesAfterFail === 0 &&
        fileOnDiskAfterFail === true &&
        visibleInList === false &&
        retryRecovery.completedCount === 1 &&
        docAfterRetry === null &&
        fileOnDiskAfterRetry === false;

      recordResult(
        '15. Simulated PDF unlink failure keeps durable tombstone (preventing orphaned file) and cleans up both file and tombstone on retry',
        passed,
        `tombstoneKept=${!!tombstoneAfterFail}, hiddenFromList=${!visibleInList}, fileRemovedOnRetry=${!fileOnDiskAfterRetry}, docRemovedOnRetry=${docAfterRetry === null}`
      );
    }

    // =========================================================================
    // Scenario 16: Migration edge-case safety:
    // - Empty cleanedText never overwrites valid legacy rawText or extractedText
    // - Out-of-order pages are verified in strict 1..N order
    // - Incomplete multi-page documents (where a page has no valid text anywhere) are skipped
    // =========================================================================
    {
      // Doc A: 2-page legacy doc where pages exist with empty/whitespace cleanedText and valid rawText
      const docEmptyCleanedValidRaw = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Empty_Cleaned_Valid_Raw.pdf',
        storedFileName: `doc_ecvr_${ts}.pdf`,
        storagePath: 'uploads/documents/dummy_ecvr.pdf',
        fileSize: 600,
        pageCount: 2,
        extractedText: 'Legacy parent text that should only retire after pages 1 and 2 are verified.',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_ecvr_${ts}`,
      });
      createdDocIds.push(docEmptyCleanedValidRaw._id.toString());

      await DocumentPage.insertMany([
        {
          documentId: docEmptyCleanedValidRaw._id,
          pageNumber: 2,
          rawText: '  Page 2   valid   legacy   raw   text.  ',
          cleanedText: '   ',
          wordCount: 0,
          tokenEstimate: 0,
        },
        {
          documentId: docEmptyCleanedValidRaw._id,
          pageNumber: 1,
          rawText: '  Page 1   valid   legacy   raw   text.  ',
          cleanedText: '   ',
          wordCount: 0,
          tokenEstimate: 0,
        },
      ]);

      // Doc B: Incomplete 3-page document (Page 1 has text, Page 2 is blank, Page 3 is missing, extractedText is empty)
      const docIncomplete = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Incomplete_MultiPage.pdf',
        storedFileName: `doc_incomp_${ts}.pdf`,
        storagePath: 'uploads/documents/dummy_incomp.pdf',
        fileSize: 600,
        pageCount: 3,
        extractedText: '',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_incomp_${ts}`,
      });
      createdDocIds.push(docIncomplete._id.toString());

      await DocumentPage.insertMany([
        {
          documentId: docIncomplete._id,
          pageNumber: 1,
          rawText: 'Page 1 original raw text kept because doc is incomplete.',
          cleanedText: 'Page 1 valid cleaned text.',
          wordCount: 5,
          tokenEstimate: 7,
        },
        {
          documentId: docIncomplete._id,
          pageNumber: 2,
          rawText: '   ',
          cleanedText: '   ',
          wordCount: 0,
          tokenEstimate: 0,
        },
      ]);

      const migIds = [docEmptyCleanedValidRaw._id, docIncomplete._id];

      const dryReport = await DocumentProcessingService.migrateLegacyExtractedText({
        dryRun: true,
        documentIds: migIds,
      });

      const liveReport = await DocumentProcessingService.migrateLegacyExtractedText({
        dryRun: false,
        documentIds: migIds,
      });

      const repeatReport = await DocumentProcessingService.migrateLegacyExtractedText({
        dryRun: false,
        documentIds: migIds,
      });

      const docAPagesAfter = await DocumentPage.find({
        documentId: docEmptyCleanedValidRaw._id,
      })
        .sort({ pageNumber: 1 })
        .lean();
      const docAAfter = await DocumentModel.findById(docEmptyCleanedValidRaw._id).lean();

      const docBPage1After = await DocumentPage.findOne({
        documentId: docIncomplete._id,
        pageNumber: 1,
      }).lean();

      const passed =
        dryReport.migratedDocumentsCount === 1 &&
        dryReport.skippedInvalidDocumentsCount === 1 &&
        liveReport.migratedDocumentsCount === 1 &&
        liveReport.normalizedPagesFromRawCount === 2 &&
        liveReport.skippedInvalidDocumentsCount === 1 &&
        docAPagesAfter.length === 2 &&
        docAPagesAfter[0]?.pageNumber === 1 &&
        docAPagesAfter[0]?.cleanedText === 'Page 1 valid legacy raw text.' &&
        docAPagesAfter[0]?.rawText === '' &&
        docAPagesAfter[1]?.pageNumber === 2 &&
        docAPagesAfter[1]?.cleanedText === 'Page 2 valid legacy raw text.' &&
        docAPagesAfter[1]?.rawText === '' &&
        docAAfter?.extractedText === '' &&
        docBPage1After?.cleanedText === 'Page 1 valid cleaned text.' &&
        docBPage1After?.rawText === 'Page 1 original raw text kept because doc is incomplete.' &&
        repeatReport.migratedDocumentsCount === 0 &&
        repeatReport.alreadyConsolidatedCount === 1 &&
        repeatReport.skippedInvalidDocumentsCount === 1;

      recordResult(
        '16. Migration edge-case safety: empty cleanedText never overwrites valid legacy text, page order is verified, and incomplete multi-page docs are skipped',
        passed,
        `docAMigratedPages=${docAPagesAfter.length}, docBSkippedRawPreserved=${Boolean(docBPage1After?.rawText)}, repeatMigrated=${repeatReport.migratedDocumentsCount}`
      );
    }

    // =========================================================================
    // SUMMARY REPORT
    // =========================================================================
    console.log('\n======================================================');
    console.log('     TASK 1J DATA INTEGRITY TEST SUITE RESULTS        ');
    console.log('======================================================');

    const totalPassed = results.filter((r) => r.passed).length;
    console.log(`Total: ${totalPassed}/${results.length} scenarios passed.`);

    if (totalPassed === results.length) {
      console.log('🎉 ALL TASK 1J DATA INTEGRITY SCENARIOS PASSED 100%!\n');
    } else {
      console.error('⚠️ Some Task 1J scenarios failed.\n');
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Fatal error in Task 1J test suite:', err);
    process.exitCode = 1;
  } finally {
    for (const extFile of tempExternalFiles) {
      await fsp.unlink(extFile).catch(() => {});
    }
    for (const docId of createdDocIds) {
      await DocumentPage.deleteMany({ documentId: docId }).catch(() => {});
      await DocumentModel.deleteOne({ _id: docId }).catch(() => {});
    }
    await AIJob.deleteMany({ studentId: { $in: [studentA?._id, studentB?._id] } }).catch(() => {});
    await Note.deleteMany({ studentId: { $in: [studentA?._id, studentB?._id] } }).catch(() => {});
    await Summary.deleteMany({ studentId: { $in: [studentA?._id, studentB?._id] } }).catch(() => {});
    await Quiz.deleteMany({ studentId: { $in: [studentA?._id, studentB?._id] } }).catch(() => {});
    await QuizAttempt.deleteMany({ studentId: { $in: [studentA?._id, studentB?._id] } }).catch(() => {});
    await Student.deleteMany({ email: { $in: [emailA, emailB] } }).catch(() => {});

    server.close();
    await disconnectDatabase();
  }
}

runDataIntegrityTests();
