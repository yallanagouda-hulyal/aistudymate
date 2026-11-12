import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { AIProviderService } from '../services/aiProvider.service.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { buildValidPdf } from './pdf-builder.js';
import { env } from '../config/env.js';
import { Server } from 'http';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

async function runAIPhase6Tests() {
  console.log('🧪 Starting Phase 6: AI Notes Maker & AI Summarizer Integration Tests...\n');

  // Enable test mock mode so generation runs deterministically in CI/test environments
  env.AI_MOCK_MODE = true;

  await connectDatabase();
  const app = createApp();

  const TEST_PORT = 5096;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  // Student A credentials
  const emailA = `student_a_ai_${Date.now()}@example.com`;
  const passwordA = 'Pass123!@#';
  let cookieA = '';
  let studentAId = '';

  // Student B credentials (for isolation tests)
  const emailB = `student_b_ai_${Date.now()}@example.com`;
  const passwordB = 'Pass123!@#';
  let cookieB = '';
  let studentBId = '';

  let docAId = '';
  let noteAId = '';
  let summaryAId = '';
  let testJobId = '';

  try {
    // -------------------------------------------------------------
    // SETUP: Register Student A & Student B, Upload Study Document
    // -------------------------------------------------------------
    {
      const resA = await fetch(`${authUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Vikram Joshi',
          email: emailA,
          password: passwordA,
          preferredLanguage: 'English',
        }),
      });
      const cookieHeaderA = resA.headers.get('set-cookie');
      if (cookieHeaderA) cookieA = cookieHeaderA.split(';')[0];
      const dataA: any = await resA.json();
      studentAId = dataA.data.student._id;

      // Register Student B
      const resB = await fetch(`${authUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Deepa Rao',
          email: emailB,
          password: passwordB,
          preferredLanguage: 'English',
        }),
      });
      const cookieHeaderB = resB.headers.get('set-cookie');
      if (cookieHeaderB) cookieB = cookieHeaderB.split(';')[0];
      const dataB: any = await resB.json();
      studentBId = dataB.data.student._id;

      // Ingest a valid 3-page study document for Student A
      const pdfBuffer = buildValidPdf(
        3,
        'Indian Polity and Constitution for Competitive Exams SSC and Railway. Chapter on Fundamental Rights Articles 14 to 32. Right to Equality, Right to Freedom, and Constitutional Remedies.'
      );
      const doc = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentAId,
        originalFileName: 'Indian_Polity_Chapter3.pdf',
        buffer: pdfBuffer,
      });
      docAId = doc._id.toString();
    }

    // -------------------------------------------------------------
    // Test 1: Reject unauthenticated AI requests
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/notes/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: docAId,
          noteType: 'detailed',
        }),
      });

      const body: any = await res.json();
      const passed = res.status === 401 && body.success === false;

      results.push({
        scenario: '1. Reject unauthenticated AI requests with HTTP 401',
        passed,
        details: passed ? 'Correctly denied unauthenticated request' : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 2: Reject documents belonging to another student (Cross-tenant check)
    // -------------------------------------------------------------
    {
      // Student B tries to generate notes using Student A's document
      const res = await fetch(`${aiUrl}/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieB,
        },
        body: JSON.stringify({
          documentId: docAId,
          noteType: 'detailed',
        }),
      });

      const body: any = await res.json();
      const passed = res.status === 404 && body.success === false;

      results.push({
        scenario: '2. Reject documents belonging to another student (HTTP 404)',
        passed,
        details: passed ? 'Student B cannot access Student A document' : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 3: Reject unsupported / non-existent document IDs
    // -------------------------------------------------------------
    {
      const fakeId = '507f1f77bcf86cd799439011';
      const res = await fetch(`${aiUrl}/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          documentId: fakeId,
          noteType: 'detailed',
        }),
      });

      const body: any = await res.json();
      const passed = res.status === 404 && body.success === false;

      results.push({
        scenario: '3. Reject unsupported / non-existent document IDs with HTTP 404',
        passed,
        details: passed ? 'Non-existent document rejected with 404' : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 4: Reject invalid generation settings (Zod validation error)
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          documentId: docAId,
          noteType: 'invalid_format_type',
          pageRange: {
            startPage: 5,
            endPage: 2, // endPage < startPage violates refinement
          },
        }),
      });

      const body: any = await res.json();
      const passed = res.status === 400 && body.success === false && !!body.error?.details;

      results.push({
        scenario: '4. Reject invalid generation settings with HTTP 400 Zod errors',
        passed,
        details: passed ? 'Zod caught invalid noteType and inverted page range' : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 5: Create a persistent AI job
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          documentId: docAId,
          noteType: 'detailed',
          pageRange: {
            startPage: 1,
            endPage: 2,
          },
        }),
      });

      const body: any = await res.json();
      const passed =
        res.status === 202 &&
        body.success === true &&
        !!body.data?.job?._id &&
        ['pending', 'processing'].includes(body.data.job.status);

      if (passed) {
        testJobId = body.data.job._id;
      }

      results.push({
        scenario: '5. Create persistent AI job in MongoDB',
        passed,
        details: passed ? `Queued AI Job ID: ${testJobId}` : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 6: Process a job successfully
    // -------------------------------------------------------------
    {
      // Wait for async processing
      let completed = false;
      let attempts = 0;

      while (!completed && attempts < 15) {
        await new Promise((r) => setTimeout(r, 600));
        attempts++;
        const pollRes = await fetch(`${aiUrl}/jobs/${testJobId}`, {
          headers: { Cookie: cookieA },
        });
        const pollBody: any = await pollRes.json();
        if (pollBody.data?.job?.status === 'completed') {
          completed = true;
          noteAId = pollBody.data.job.resultId;
        }
      }

      const passed = completed && !!noteAId;

      results.push({
        scenario: '6. Process job successfully and reach completed state',
        passed,
        details: passed
          ? `Job completed in ${attempts} poll cycles. Result Note ID: ${noteAId}`
          : 'Job failed to reach completed state within time limit',
      });
    }

    // -------------------------------------------------------------
    // Test 7: Verify completed notes are stored in MongoDB
    // -------------------------------------------------------------
    {
      const dbNote = await Note.findById(noteAId);
      const passed =
        !!dbNote &&
        dbNote.title.length > 3 &&
        dbNote.content.length > 20 &&
        dbNote.studentId.toString() === studentAId &&
        dbNote.noteType === 'detailed';

      results.push({
        scenario: '7. Verify completed notes are stored in MongoDB with full metadata',
        passed,
        details: passed ? `Stored note: "${dbNote?.title}" (${dbNote?.content.length} chars)` : 'Note not found in DB',
      });
    }

    // -------------------------------------------------------------
    // Test 8: Verify completed summaries are stored in MongoDB
    // -------------------------------------------------------------
    {
      const sumRes = await fetch(`${aiUrl}/summaries/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          documentId: docAId,
          summaryType: 'short',
          pageRange: {
            allPages: true,
          },
        }),
      });

      const sumBody: any = await sumRes.json();
      const sumJobId = sumBody.data?.job?._id;

      // Poll summary job
      let sumCompleted = false;
      let sumAttempts = 0;
      while (!sumCompleted && sumAttempts < 15) {
        await new Promise((r) => setTimeout(r, 600));
        sumAttempts++;
        const pollRes = await fetch(`${aiUrl}/jobs/${sumJobId}`, {
          headers: { Cookie: cookieA },
        });
        const pollBody: any = await pollRes.json();
        if (pollBody.data?.job?.status === 'completed') {
          sumCompleted = true;
          summaryAId = pollBody.data.job.resultId;
        }
      }

      const dbSummary = await Summary.findById(summaryAId);
      const passed =
        sumCompleted &&
        !!dbSummary &&
        dbSummary.summaryType === 'short' &&
        dbSummary.keyTakeaways.length > 0;

      results.push({
        scenario: '8. Verify completed summaries are stored in MongoDB with takeaways',
        passed,
        details: passed
          ? `Stored summary: "${dbSummary?.title}" with ${dbSummary?.keyTakeaways.length} takeaways`
          : 'Summary not completed or missing',
      });
    }

    // -------------------------------------------------------------
    // Test 9: Verify page references
    // -------------------------------------------------------------
    {
      const dbNote = await Note.findById(noteAId);
      const dbSummary = await Summary.findById(summaryAId);

      const passed =
        !!dbNote &&
        !!dbSummary &&
        Array.isArray(dbNote.pageReferences) &&
        dbNote.pageReferences.length > 0 &&
        Array.isArray(dbSummary.pageReferences) &&
        dbSummary.pageReferences.length > 0;

      results.push({
        scenario: '9. Verify page references are preserved and returned in output',
        passed,
        details: passed
          ? `Note refs: [${dbNote?.pageReferences.join(', ')}], Summary refs: [${dbSummary?.pageReferences.join(', ')}]`
          : 'Page references missing or empty',
      });
    }

    // -------------------------------------------------------------
    // Test 10: Verify job status polling
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/jobs/${testJobId}`, {
        headers: { Cookie: cookieA },
      });

      const body: any = await res.json();
      const job = body.data?.job;

      const passed =
        res.status === 200 &&
        job?.status === 'completed' &&
        job?.progressPercentage === 100 &&
        job?.estimatedInputTokens > 0 &&
        job?.estimatedOutputTokens > 0;

      results.push({
        scenario: '10. Verify job status polling returns live progress, tokens & costs',
        passed,
        details: passed
          ? `Input tokens: ${job.estimatedInputTokens}, Output: ${job.estimatedOutputTokens}, Cost: $${job.estimatedCost}`
          : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 11: Verify failed jobs and retry handling
    // -------------------------------------------------------------
    {
      // Create job on a document with empty text to trigger failure
      const emptyDoc = await DocumentModel.create({
        studentId: studentAId,
        originalFileName: 'EmptyDoc.pdf',
        storedFileName: 'doc_empty_test',
        storagePath: 'dummy/path',
        fileSize: 100,
        pageCount: 1,
        extractedText: '', // empty text causes processor to fail
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: 'dummy_hash_' + Date.now(),
      });

      const res = await fetch(`${aiUrl}/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          documentId: emptyDoc._id.toString(),
          noteType: 'short',
        }),
      });

      const body: any = await res.json();
      const failJobId = body.data?.job?._id;

      // Process and retry until failed state reached after max retries
      let failedState = false;
      let finalJob: any = null;

      for (let i = 0; i < 4; i++) {
        await AIJobProcessorService.processJob(failJobId);
        const pollRes = await fetch(`${aiUrl}/jobs/${failJobId}`, {
          headers: { Cookie: cookieA },
        });
        const pollData: any = await pollRes.json();
        finalJob = pollData.data?.job;
        if (finalJob?.status === 'failed') {
          failedState = true;
          break;
        }
      }

      const passed = failedState && finalJob?.attempts >= 1 && !!finalJob?.errorMessage;

      // Clean up emptyDoc
      await DocumentModel.deleteOne({ _id: emptyDoc._id });

      results.push({
        scenario: '11. Verify failed jobs and retry handling record safe error message',
        passed,
        details: passed
          ? `Job marked failed after ${finalJob.attempts} attempts: "${finalJob.errorMessage}"`
          : 'Failed state not recorded',
      });
    }

    // -------------------------------------------------------------
    // Test 12: Verify daily usage limits (HTTP 429)
    // -------------------------------------------------------------
    {
      // Temporarily set limit to current count
      const currentJobs = await AIJob.countDocuments({
        studentId: studentAId,
        createdAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      });

      const oldLimit = env.DAILY_AI_JOB_LIMIT;
      (env as any).DAILY_AI_JOB_LIMIT = currentJobs; // set limit equal to current count

      const res = await fetch(`${aiUrl}/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          documentId: docAId,
          noteType: 'short',
        }),
      });

      const body: any = await res.json();
      const passed = res.status === 429 && body.error?.message?.includes('Daily AI generation limit reached');

      // Restore limit
      (env as any).DAILY_AI_JOB_LIMIT = oldLimit;

      results.push({
        scenario: '12. Verify daily generation quota enforcement returns HTTP 429',
        passed,
        details: passed ? `Enforced quota: ${body.error?.message}` : `Status: ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 13: Verify saved notes and summaries can be retrieved
    // -------------------------------------------------------------
    {
      const resNotes = await fetch(`${aiUrl}/notes`, {
        headers: { Cookie: cookieA },
      });
      const dataNotes: any = await resNotes.json();

      const resSums = await fetch(`${aiUrl}/summaries`, {
        headers: { Cookie: cookieA },
      });
      const dataSums: any = await resSums.json();

      const passed =
        resNotes.status === 200 &&
        Array.isArray(dataNotes.data?.notes) &&
        dataNotes.data.notes.some((n: any) => n._id === noteAId) &&
        resSums.status === 200 &&
        Array.isArray(dataSums.data?.summaries) &&
        dataSums.data.summaries.some((s: any) => s._id === summaryAId);

      results.push({
        scenario: '13. Verify saved notes and summaries can be retrieved by student',
        passed,
        details: passed
          ? `Retrieved ${dataNotes.data.notes.length} note(s) and ${dataSums.data.summaries.length} summary(ies)`
          : 'Retrieval failed',
      });
    }

    // -------------------------------------------------------------
    // Test 14: Verify editing and deletion ownership isolation
    // -------------------------------------------------------------
    {
      // 1. Student A updates own note -> 200 OK
      const updateRes = await fetch(`${aiUrl}/notes/${noteAId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
        },
        body: JSON.stringify({
          title: 'Updated Fundamental Rights Study Notes',
          content: 'Updated content with revised articles and case laws.',
        }),
      });

      // 2. Student B attempts to update Student A note -> 404
      const bUpdateRes = await fetch(`${aiUrl}/notes/${noteAId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieB,
        },
        body: JSON.stringify({
          title: 'Hacked Title',
        }),
      });

      // 3. Student B attempts to delete Student A note -> 404
      const bDeleteRes = await fetch(`${aiUrl}/notes/${noteAId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieB },
      });

      // 4. Student A deletes own note and summary -> 200 OK
      const aDeleteNote = await fetch(`${aiUrl}/notes/${noteAId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA },
      });

      const aDeleteSum = await fetch(`${aiUrl}/summaries/${summaryAId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA },
      });

      const passed =
        updateRes.status === 200 &&
        bUpdateRes.status === 404 &&
        bDeleteRes.status === 404 &&
        aDeleteNote.status === 200 &&
        aDeleteSum.status === 200;

      results.push({
        scenario: '14. Verify editing and deletion ownership isolation across students',
        passed,
        details: passed
          ? 'Student A edit=200, Student B edit/delete=404, Student A delete=200'
          : `Update status: ${updateRes.status}, B update: ${bUpdateRes.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 15: Verify missing API configuration produces helpful error
    // -------------------------------------------------------------
    {
      // Temporarily disable mock mode and clear API keys
      const oldMock = env.AI_MOCK_MODE;
      const oldKey = env.OPENAI_API_KEY;
      const oldGemini = env.GEMINI_API_KEY;
      (env as any).AI_MOCK_MODE = false;
      (env as any).OPENAI_API_KEY = '';
      (env as any).GEMINI_API_KEY = '';

      let caughtError = false;
      let errorMsg = '';

      try {
        await AIProviderService.generateNotes({
          documentTitle: 'TestDoc.pdf',
          pages: [{ pageNumber: 1, text: 'Some text here' }],
          noteType: 'short',
        });
      } catch (err: any) {
        caughtError = true;
        errorMsg = err.message;
      }

      // Restore
      (env as any).AI_MOCK_MODE = oldMock;
      (env as any).OPENAI_API_KEY = oldKey;
      (env as any).GEMINI_API_KEY = oldGemini;

      const passed = caughtError && errorMsg.includes('API key is not configured');

      results.push({
        scenario: '15. Verify missing API configuration produces helpful error without crashing',
        passed,
        details: passed
          ? `Returned safe informative error: "${errorMsg}"`
          : 'Did not catch unconfigured API key error',
      });
    }

    // -------------------------------------------------------------
    // SUMMARY REPORT
    // -------------------------------------------------------------
    console.log('\n======================================================');
    console.log('         PHASE 6 AI INTEGRATION TEST RESULTS          ');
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
      console.log('🎉 ALL 15 PHASE 6 AI SCENARIOS PASSED 100%!\n');
    } else {
      console.error('⚠️ Some tests failed. Please inspect logs above.\n');
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Fatal error during test execution:', err);
    process.exitCode = 1;
  } finally {
    // Cleanup test data
    await Student.deleteMany({ email: { $in: [emailA, emailB] } });
    if (docAId) {
      await DocumentModel.deleteOne({ _id: docAId });
    }
    await AIJob.deleteMany({ studentId: { $in: [studentAId, studentBId] } });
    server.close();
    await disconnectDatabase();
  }
}

runAIPhase6Tests();
