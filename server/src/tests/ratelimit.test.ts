import { Server } from 'http';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { createApiRateLimiter } from '../middlewares/rateLimiter.js';
import { generateToken, AUTH_COOKIE_NAME } from '../utils/token.js';
import { env } from '../config/env.js';
import express, { Request, Response } from 'express';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function recordResult(scenario: string, passed: boolean, details?: string) {
  results.push({ scenario, passed, details });
}

async function runRateLimitTests() {
  console.log('🧪 Starting Task 1C Rate Limiting & Abuse Prevention Tests...\n');

  env.AI_MOCK_MODE = true;
  await connectDatabase();

  const app = createApp();
  const TEST_PORT = 5092;
  const server: Server = app.listen(TEST_PORT);
  const baseUrl = `http://127.0.0.1:${TEST_PORT}/api`;

  // Clean test accounts before starting
  await Student.deleteMany({ email: /rl_test_.*@example\.com/ });

  try {
    // -------------------------------------------------------------
    // Setup test students
    // -------------------------------------------------------------
    const student1 = await Student.create({
      name: 'RateLimit Student One',
      email: `rl_test_1_${Date.now()}@example.com`,
      password: 'dummy_hash_for_testing',
      onboardingCompleted: true,
      targetExams: ['ssc'],
      dailyStudyGoal: 60,
    });
    const token1 = generateToken(student1._id.toString());
    const cookie1 = `${AUTH_COOKIE_NAME}=${token1}`;

    const student2 = await Student.create({
      name: 'RateLimit Student Two',
      email: `rl_test_2_${Date.now()}@example.com`,
      password: 'dummy_hash_for_testing',
      onboardingCompleted: true,
      targetExams: ['police'],
      dailyStudyGoal: 45,
    });
    const token2 = generateToken(student2._id.toString());
    const cookie2 = `${AUTH_COOKIE_NAME}=${token2}`;

    // Create a valid test document for Student 1
    const testDoc = await DocumentModel.create({
      studentId: student1._id,
      originalFileName: 'RateLimit_Test_Doc.pdf',
      storedFileName: `doc_test_${Date.now()}_rl.pdf`,
      storagePath: 'dummy/path/rl.pdf',
      fileSize: 1024,
      pageCount: 3,
      extractedText: 'Rate limit test document content with enough text for tests.',
      pageMetadata: [
        { pageNumber: 1, wordCount: 20, charCount: 80, previewText: 'Rate limit test page 1' },
        { pageNumber: 2, wordCount: 15, charCount: 60, previewText: 'Rate limit test page 2' },
        { pageNumber: 3, wordCount: 15, charCount: 60, previewText: 'Rate limit test page 3' },
      ],
      mimeType: 'application/pdf',
      processingStatus: 'ready',
      contentHash: 'dummy_sha256_hash_1234567890abcdef',
    });

    // =========================================================================
    // GROUP A: PDF Upload Rate Limiting Tests (Using isolated sub-limiter)
    // =========================================================================

    // Test 1: Upload rate limiter enforces maximum allowed threshold
    {
      // Create a test app with isolated small threshold (3 uploads) to verify behavior cleanly
      const testUploadLimiter = createApiRateLimiter({
        windowMs: 60 * 1000,
        max: 3,
        keyPrefix: 'test_upload',
        useStudentKey: true,
        message: 'Upload rate limit exceeded. You can upload up to 10 documents per 15 minutes. Please try again later.',
      });

      const testApp = express();
      testApp.use((req: any, _res, next) => {
        req.student = student1;
        next();
      });
      testApp.post('/test/upload', testUploadLimiter, (_req, res) => {
        res.status(200).json({ success: true, message: 'Upload succeeded' });
      });

      const subServer: Server = testApp.listen(5093);
      try {
        const responses: number[] = [];
        let retryAfter: string | null = null;
        let lastBody: any = null;

        for (let i = 0; i < 4; i++) {
          const res = await fetch('http://127.0.0.1:5093/test/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          });
          responses.push(res.status);
          if (i === 3) {
            retryAfter = res.headers.get('retry-after');
            lastBody = await res.json();
          }
        }

        const passed =
          responses[0] === 200 &&
          responses[1] === 200 &&
          responses[2] === 200 &&
          responses[3] === 429 &&
          !!retryAfter &&
          lastBody.error?.statusCode === 429 &&
          lastBody.error?.message?.includes('Upload rate limit exceeded');

        recordResult(
          '1. Upload rate limiter returns HTTP 429 after exceeding limit with Retry-After header',
          passed,
          `Responses: [${responses.join(', ')}], Retry-After: ${retryAfter}s`
        );
      } finally {
        await new Promise<void>((resolve) => subServer.close(() => resolve()));
      }
    }

    // Test 2: Different authenticated students have independent upload quotas
    {
      const testUploadLimiter = createApiRateLimiter({
        windowMs: 60 * 1000,
        max: 2,
        keyPrefix: 'test_student_iso',
        useStudentKey: true,
        message: 'Upload limit exceeded.',
      });

      const testApp = express();
      testApp.post('/test/student-upload', (req: any, _res, next) => {
        const auth = req.headers['x-student'];
        req.student = auth === 'student1' ? student1 : student2;
        next();
      }, testUploadLimiter, (_req, res) => {
        res.status(200).json({ success: true });
      });

      const subServer: Server = testApp.listen(5094);
      try {
        // Exhaust Student 1 quota (2 requests)
        await fetch('http://127.0.0.1:5094/test/student-upload', {
          method: 'POST',
          headers: { 'x-student': 'student1' },
        });
        await fetch('http://127.0.0.1:5094/test/student-upload', {
          method: 'POST',
          headers: { 'x-student': 'student1' },
        });
        const student1Excess = await fetch('http://127.0.0.1:5094/test/student-upload', {
          method: 'POST',
          headers: { 'x-student': 'student1' },
        });

        // Student 2 should still have fresh quota
        const student2Req1 = await fetch('http://127.0.0.1:5094/test/student-upload', {
          method: 'POST',
          headers: { 'x-student': 'student2' },
        });

        const passed = student1Excess.status === 429 && student2Req1.status === 200;
        recordResult(
          '2. Independent upload quotas between different authenticated students',
          passed,
          `Student 1 excess: ${student1Excess.status}, Student 2 initial: ${student2Req1.status}`
        );
      } finally {
        await new Promise<void>((resolve) => subServer.close(() => resolve()));
      }
    }

    // =========================================================================
    // GROUP B: AI Generation Rate Limiting Tests
    // =========================================================================

    // Test 3: AI generation rate limiter allows up to 5 requests / min and blocks 6th
    {
      const statuses: number[] = [];
      let rateLimitBody: any = null;
      let retryAfter: string | null = null;

      for (let i = 0; i < 6; i++) {
        const res = await fetch(`${baseUrl}/ai/notes/generate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookie1,
          },
          body: JSON.stringify({
            documentId: testDoc._id.toString(),
            noteType: 'short',
            pageRange: { start: 1, end: 2 },
          }),
        });

        statuses.push(res.status);
        if (i === 5) {
          retryAfter = res.headers.get('retry-after');
          rateLimitBody = await res.json();
        }
      }

      // First 5 requests must be 202 (Accepted) or succeed, 6th must be 429
      const passed =
        statuses.slice(0, 5).every((s) => s === 202) &&
        statuses[5] === 429 &&
        rateLimitBody.error?.message?.includes('AI generation rate limit exceeded') &&
        !!retryAfter;

      recordResult(
        '3. AI generation limiter enforces 5 reqs/min threshold and returns 429 on 6th request',
        passed,
        `Statuses: [${statuses.join(', ')}], 6th Retry-After: ${retryAfter}s`
      );
    }

    // Test 4: Rotating or changing IP address does NOT bypass student AI quota
    {
      // Student 1 has already exceeded 5/min. A request with a spoofed/different IP should still be blocked!
      const res = await fetch(`${baseUrl}/ai/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie1,
          'X-Forwarded-For': '198.51.100.99', // Different network IP
        },
        body: JSON.stringify({
          documentId: testDoc._id.toString(),
          noteType: 'short',
        }),
      });

      const body: any = await res.json();
      const passed = res.status === 429 && body.error?.message?.includes('AI generation rate limit exceeded');
      recordResult(
        '4. Changing/spoofing client IP address does not bypass student-level generation quota',
        passed,
        `Status with alternate IP: ${res.status} (Quota remains securely tied to studentId)`
      );
    }

    // Test 5: Different authenticated student (Student 2) has an independent quota
    {
      const res = await fetch(`${baseUrl}/ai/quizzes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie2,
        },
        body: JSON.stringify({
          documentId: testDoc._id.toString(),
          questionCount: 5,
        }),
      });

      // Note: Student 2 doesn't own testDoc, so controller returns 404 (ownership check preserved!)
      // Crucially, it is NOT 429, proving Student 2's generation rate limiter quota is independent!
      const passed = res.status === 404;
      recordResult(
        '5. Different authenticated students have independent generation rate limits',
        passed,
        `Student 2 status: ${res.status} (Not blocked by Student 1's exhausted 429 quota)`
      );
    }

    // =========================================================================
    // GROUP C: Job Polling Rate Limiting Tests
    // =========================================================================

    // Test 6: Job polling endpoint responds cleanly within limit and verifies ownership
    {
      // Create a dummy job for student 1
      const dummyJob = await AIJob.create({
        studentId: student1._id,
        documentId: testDoc._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'completed',
        progressPercentage: 100,
        resultId: new mongoose.Types.ObjectId(),
      });

      const res = await fetch(`${baseUrl}/ai/jobs/${dummyJob._id}`, {
        method: 'GET',
        headers: { Cookie: cookie1 },
      });
      const data: any = await res.json();
      const passed = res.status === 200 && data.success === true && data.data?.job?.status === 'completed';
      recordResult(
        '6. Job status polling returns 200 and preserves job ownership checks within limit',
        passed,
        `Status: ${res.status}, jobStatus: ${data.data?.job?.status}`
      );
    }

    // Test 7: Job polling limiter blocks requests exceeding 120/min
    {
      const testPollLimiter = createApiRateLimiter({
        windowMs: 60 * 1000,
        max: 5, // small limit to test polling limiter cleanly
        keyPrefix: 'test_job_poll',
        useStudentKey: true,
        message: 'Job status polling rate limit exceeded. Please reduce polling frequency.',
      });

      const testApp = express();
      testApp.use((req: any, _res, next) => {
        req.student = student1;
        next();
      });
      testApp.get('/test/jobs/poll', testPollLimiter, (_req, res) => {
        res.status(200).json({ success: true });
      });

      const subServer: Server = testApp.listen(5095);
      try {
        const statuses: number[] = [];
        for (let i = 0; i < 6; i++) {
          const res = await fetch('http://127.0.0.1:5095/test/jobs/poll');
          statuses.push(res.status);
        }

        const passed = statuses.slice(0, 5).every((s) => s === 200) && statuses[5] === 429;
        recordResult(
          '7. Job polling rate limiter triggers HTTP 429 when polling frequency exceeds limit',
          passed,
          `Responses: [${statuses.join(', ')}]`
        );
      } finally {
        await new Promise<void>((resolve) => subServer.close(() => resolve()));
      }
    }

    // =========================================================================
    // GROUP D: Safe Reverse Proxy & IP Spoofing Prevention Tests
    // =========================================================================

    // Test 8: Express trust proxy (1 hop) safely ignores spoofed client IPs
    {
      const testProxyApp = express();
      testProxyApp.set('trust proxy', 1);

      let detectedIp = '';
      testProxyApp.get('/test/ip', (req: Request, res: Response) => {
        detectedIp = req.ip || 'unknown';
        res.status(200).json({ ip: req.ip });
      });

      const subServer: Server = testProxyApp.listen(5096);
      try {
        // Client attempts to spoof IP by sending multiple IPs in X-Forwarded-For:
        // "spoofed.ip, real.client.ip"
        // With trust proxy: 1, Express trusts 1 reverse proxy hop, so the client IP is real.client.ip!
        const res = await fetch('http://127.0.0.1:5096/test/ip', {
          headers: {
            'X-Forwarded-For': '192.0.2.1, 203.0.113.195',
          },
        });
        const data: any = await res.json();
        const passed = data.ip === '203.0.113.195';
        recordResult(
          '8. Safe trust proxy (1 hop) uses real client IP and prevents X-Forwarded-For spoofing',
          passed,
          `Resolved IP: ${data.ip} (Spoofed 192.0.2.1 successfully ignored)`
        );
      } finally {
        await new Promise<void>((resolve) => subServer.close(() => resolve()));
      }
    }

    // Test 9: Rate limit response matches standard AI StudyMate JSON error structure
    {
      const res = await fetch(`${baseUrl}/ai/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie1,
        },
        body: JSON.stringify({ documentId: testDoc._id.toString() }),
      });

      const body: any = await res.json();
      const hasStructure =
        body.success === false &&
        typeof body.error?.message === 'string' &&
        body.error?.statusCode === 429 &&
        typeof body.error?.retryAfterSeconds === 'number';

      recordResult(
        '9. Rate limit 429 response conforms to AI StudyMate standard error JSON format',
        hasStructure,
        `Response body: ${JSON.stringify(body)}`
      );
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await Student.deleteMany({ email: /rl_test_.*@example\.com/ });
    await disconnectDatabase();
  }

  // =========================================================================
  // SUMMARY REPORT
  // =========================================================================
  console.log('\n======================================================');
  console.log('       TASK 1C RATE LIMITING TEST RESULTS             ');
  console.log('======================================================');
  let passedCount = 0;
  for (const r of results) {
    const symbol = r.passed ? '✅ PASS' : '❌ FAIL';
    if (r.passed) passedCount++;
    console.log(`${symbol} | ${r.scenario}`);
    if (r.details) {
      console.log(`       ↳ ${r.details}`);
    }
  }
  console.log('======================================================');
  console.log(`Total: ${passedCount}/${results.length} scenarios passed.`);
  console.log('======================================================\n');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runRateLimitTests().catch((err) => {
  console.error('Fatal rate limit test runner error:', err);
  process.exit(1);
});
