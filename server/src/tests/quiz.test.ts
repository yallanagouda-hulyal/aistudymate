import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { Quiz, QuizAttempt } from '../models/Quiz.js';
import { DocumentProcessingService } from '../services/document.service.js';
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

async function runQuizPhase7Tests() {
  console.log('🧪 Starting Phase 7: AI Quiz Generator Integration Tests...\n');

  // Enable test mock mode so generation runs deterministically in CI/test environments
  env.AI_MOCK_MODE = true;

  await connectDatabase();
  const app = createApp();

  const TEST_PORT = 5097;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  // Student A credentials
  const emailA = `student_a_quiz_${Date.now()}@example.com`;
  const passwordA = 'Pass123!@#';
  let cookieA = '';
  let studentAId = '';

  // Student B credentials (for isolation tests)
  const emailB = `student_b_quiz_${Date.now()}@example.com`;
  const passwordB = 'Pass123!@#';
  let cookieB = '';
  let studentBId = '';

  let docAId = '';
  let quizAId = '';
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
          name: 'Arjun Kumar',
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
          name: 'Pooja Hegde',
          email: emailB,
          password: passwordB,
          preferredLanguage: 'English',
        }),
      });
      const cookieHeaderB = resB.headers.get('set-cookie');
      if (cookieHeaderB) cookieB = cookieHeaderB.split(';')[0];
      const dataB: any = await resB.json();
      studentBId = dataB.data.student._id;

      // Ingest a valid 4-page study document for Student A
      const pdfBuffer = buildValidPdf(
        4,
        'Indian History and Freedom Struggle for SSC CGL and Railways Exam. Revolt of 1857, Indian National Congress formation in 1885, Non-Cooperation Movement 1920, and Indian Independence Act 1947.'
      );
      const doc = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentAId,
        originalFileName: 'Modern_Indian_History.pdf',
        buffer: pdfBuffer,
      });
      docAId = doc._id.toString();
    }

    // -------------------------------------------------------------
    // Scenario 1: Unauthenticated quiz generation rejected (401)
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: docAId,
          numQuestions: 5,
        }),
      });
      const data: any = await res.json();
      const passed = res.status === 401 && data.success === false;
      results.push({
        scenario: '1. Unauthenticated quiz generation rejected (401)',
        passed,
        details: `Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 2: Unauthorized document access rejected (404)
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB },
        body: JSON.stringify({
          documentId: docAId,
          numQuestions: 5,
        }),
      });
      const data: any = await res.json();
      const passed = res.status === 404 && data.success === false;
      results.push({
        scenario: "2. Student B generating quiz from Student A's document rejected (404)",
        passed,
        details: `Status ${res.status}: ${data.error?.message}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 3: Invalid question counts rejected by Zod (400)
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          documentId: docAId,
          numQuestions: 7, // Allowed: 5, 10, 15, 20
        }),
      });
      const data: any = await res.json();
      const passed = res.status === 400 && data.success === false;
      results.push({
        scenario: '3. Invalid question count (7) rejected by Zod schema (400)',
        passed,
        details: `Status ${res.status}: ${data.error?.message}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 4: Invalid page range rejected (startPage > endPage) (400)
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          documentId: docAId,
          numQuestions: 5,
          pageRange: {
            startPage: 4,
            endPage: 2,
          },
        }),
      });
      const data: any = await res.json();
      const passed = res.status === 400 && data.success === false;
      results.push({
        scenario: '4. Inverted page range (start 4 > end 2) rejected (400)',
        passed,
        details: `Status ${res.status}: ${data.error?.message}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 5: Page range beyond total document pages rejected (400)
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          documentId: docAId,
          numQuestions: 5,
          pageRange: {
            startPage: 1,
            endPage: 10, // Document only has 4 pages
          },
        }),
      });
      const data: any = await res.json();
      const passed = res.status === 400 && data.success === false;
      results.push({
        scenario: '5. Page range beyond document total pages rejected (400)',
        passed,
        details: `Status ${res.status}: ${data.error?.message}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 6: Successful quiz generation job queueing (202)
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          documentId: docAId,
          numQuestions: 5,
          difficulty: 'medium',
          targetExam: 'ssc',
          customFocus: 'Revolt of 1857 and Indian National Congress',
        }),
      });
      const data: any = await res.json();
      testJobId = data.data?.job?._id;
      const passed =
        res.status === 202 &&
        data.success === true &&
        data.data?.job?.jobType === 'quiz' &&
        data.data?.job?.status === 'pending';

      results.push({
        scenario: '6. Quiz generation job queued successfully (202)',
        passed,
        details: `Job ID ${testJobId}, status: ${data.data?.job?.status}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 7: Poll until Quiz job finishes processing (completed)
    // -------------------------------------------------------------
    {
      let attempts = 0;
      let isCompleted = false;
      let finalJob: any = null;

      while (attempts < 15 && !isCompleted) {
        await new Promise((r) => setTimeout(r, 600));
        const res = await fetch(`${aiUrl}/jobs/${testJobId}`, {
          headers: { Cookie: cookieA },
        });
        const data: any = await res.json();
        if (data.data?.job?.status === 'completed') {
          isCompleted = true;
          finalJob = data.data.job;
          quizAId = finalJob.resultId;
        } else if (data.data?.job?.status === 'failed') {
          break;
        }
        attempts++;
      }

      results.push({
        scenario: '7. Background processor completed Quiz generation job',
        passed: isCompleted && !!quizAId,
        details: `Completed in ${attempts} polls, quizId: ${quizAId}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 8: Validate stored Quiz document structure
    // -------------------------------------------------------------
    {
      const quiz = await Quiz.findById(quizAId);
      const passed =
        !!quiz &&
        quiz.studentId.toString() === studentAId &&
        quiz.documentId.toString() === docAId &&
        quiz.numQuestions === 5 &&
        quiz.questions.length === 5 &&
        quiz.questions.every(
          (q) =>
            q.options.length === 4 &&
            q.correctOptionIndex >= 0 &&
            q.correctOptionIndex <= 3 &&
            q.sourcePageNumber >= 1 &&
            q.sourcePageNumber <= 4 &&
            typeof q.explanation === 'string' &&
            q.explanation.length > 0
        );

      results.push({
        scenario: '8. Stored Quiz has exactly 5 questions, 4 options each, valid page refs',
        passed,
        details: `Questions: ${quiz?.questions.length}, all options length 4: ${passed}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 9: Security Check - GET quiz omits correctOptionIndex and explanation
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/${quizAId}`, {
        headers: { Cookie: cookieA },
      });
      const data: any = await res.json();
      const quiz = data.data?.quiz;

      const hasAnswersExposed = quiz?.questions?.some(
        (q: any) => q.correctOptionIndex !== undefined || q.explanation !== undefined
      );

      // Even if user attempts includeAnswers=true before completing an attempt
      const resHacker = await fetch(`${aiUrl}/quizzes/${quizAId}?includeAnswers=true`, {
        headers: { Cookie: cookieA },
      });
      const dataHacker: any = await resHacker.json();
      const hasHackerExposed = dataHacker.data?.quiz?.questions?.some(
        (q: any) => q.correctOptionIndex !== undefined || q.explanation !== undefined
      );

      const passed =
        res.status === 200 &&
        !hasAnswersExposed &&
        !hasHackerExposed &&
        data.data?.answersIncluded === false;

      results.push({
        scenario: '9. Security: GET /api/ai/quizzes/:id omits correctOptionIndex & explanation before submission',
        passed,
        details: `Answers hidden by default and on premature includeAnswers: ${passed}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 10: Quiz Listing omits sensitive fields and filters by student
    // -------------------------------------------------------------
    {
      const resA = await fetch(`${aiUrl}/quizzes?documentId=${docAId}`, {
        headers: { Cookie: cookieA },
      });
      const dataA: any = await resA.json();
      const quizzesA = dataA.data?.quizzes || [];

      const resB = await fetch(`${aiUrl}/quizzes`, {
        headers: { Cookie: cookieB },
      });
      const dataB: any = await resB.json();
      const quizzesB = dataB.data?.quizzes || [];

      const listOmittedAnswers = quizzesA.every((q: any) =>
        q.questions.every((item: any) => item.correctOptionIndex === undefined)
      );

      const passed =
        resA.status === 200 &&
        quizzesA.length >= 1 &&
        quizzesB.length === 0 &&
        listOmittedAnswers;

      results.push({
        scenario: '10. Quiz listing omits answers and provides student-isolated results',
        passed,
        details: `Student A quizzes: ${quizzesA.length}, Student B quizzes: ${quizzesB.length}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 11: Submit Quiz Attempt and Verify Automated Grading
    // -------------------------------------------------------------
    let attemptId = '';
    {
      // Retrieve original quiz from DB to know the correct answers for verification
      const dbQuiz = await Quiz.findById(quizAId);
      const q0 = dbQuiz!.questions[0];
      const q1 = dbQuiz!.questions[1];
      const q2 = dbQuiz!.questions[2];

      // Student answers: Q0 correct, Q1 wrong, Q2 correct (unanswered Q3 and Q4)
      const wrongOptionIndex = (q1.correctOptionIndex + 1) % 4;

      const submission = {
        answers: [
          { questionIndex: 0, selectedOptionIndex: q0.correctOptionIndex },
          { questionIndex: 1, selectedOptionIndex: wrongOptionIndex },
          { questionIndex: 2, selectedOptionIndex: q2.correctOptionIndex },
        ],
        timeSpentSeconds: 45,
      };

      const res = await fetch(`${aiUrl}/quizzes/${quizAId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify(submission),
      });

      const data: any = await res.json();
      const attempt = data.data?.attempt;
      attemptId = attempt?._id;

      const passed =
        res.status === 200 &&
        data.success === true &&
        attempt?.totalQuestions === 5 &&
        attempt?.correctAnswers === 2 &&
        attempt?.incorrectAnswers === 1 &&
        attempt?.unansweredCount === 2 &&
        attempt?.scorePercentage === 40 &&
        data.data?.questions?.length === 5 &&
        data.data?.questions[0].correctOptionIndex !== undefined;

      results.push({
        scenario: '11. Submit Quiz Attempt grades score accurately (2/5 = 40%) & reveals explanations',
        passed,
        details: `Score: ${attempt?.scorePercentage}%, Correct: ${attempt?.correctAnswers}, Incorrect: ${attempt?.incorrectAnswers}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 12: GET quiz with includeAnswers=true after submission reveals answers
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/${quizAId}?includeAnswers=true`, {
        headers: { Cookie: cookieA },
      });
      const data: any = await res.json();
      const quiz = data.data?.quiz;

      const hasAnswers = quiz?.questions?.every(
        (q: any) => q.correctOptionIndex !== undefined && q.explanation !== undefined
      );

      const passed = res.status === 200 && data.data?.answersIncluded === true && hasAnswers;

      results.push({
        scenario: '12. GET /quizzes/:id?includeAnswers=true succeeds after completing attempt',
        passed,
        details: `Answers revealed for review: ${passed}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 13: View Quiz Attempt History
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/${quizAId}/attempts`, {
        headers: { Cookie: cookieA },
      });
      const data: any = await res.json();
      const attempts = data.data?.attempts || [];

      const passed =
        res.status === 200 &&
        attempts.length === 1 &&
        attempts[0]._id === attemptId &&
        attempts[0].scorePercentage === 40;

      results.push({
        scenario: '13. GET /quizzes/:id/attempts retrieves student attempt history',
        passed,
        details: `Retrieved ${attempts.length} attempt(s), score: ${attempts[0]?.scorePercentage}%`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 14: Cross-student isolation on quiz attempt & details
    // -------------------------------------------------------------
    {
      const resGet = await fetch(`${aiUrl}/quizzes/${quizAId}`, {
        headers: { Cookie: cookieB },
      });
      const resSubmit = await fetch(`${aiUrl}/quizzes/${quizAId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB },
        body: JSON.stringify({
          answers: [{ questionIndex: 0, selectedOptionIndex: 0 }],
        }),
      });

      const passed = resGet.status === 404 && resSubmit.status === 404;

      results.push({
        scenario: "14. Cross-student isolation: Student B receives 404 for Student A's quiz",
        passed,
        details: `GET status: ${resGet.status}, Submit status: ${resSubmit.status}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 15: Deleting Quiz cleans up quiz and related attempts
    // -------------------------------------------------------------
    {
      const res = await fetch(`${aiUrl}/quizzes/${quizAId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA },
      });
      const data: any = await res.json();

      const quizInDb = await Quiz.findById(quizAId);
      const attemptsInDb = await QuizAttempt.find({ quizId: quizAId });

      const passed =
        res.status === 200 &&
        data.success === true &&
        quizInDb === null &&
        attemptsInDb.length === 0;

      results.push({
        scenario: '15. DELETE /quizzes/:id deletes quiz document and cascading attempt records',
        passed,
        details: `Quiz exists: ${!!quizInDb}, attempts left: ${attemptsInDb.length}`,
      });
    }

    // -------------------------------------------------------------
    // Scenario 16: Daily limit enforcement (429)
    // -------------------------------------------------------------
    {
      // Temporarily set limit to 1
      const originalLimit = env.DAILY_AI_JOB_LIMIT;
      env.DAILY_AI_JOB_LIMIT = 1;

      const res = await fetch(`${aiUrl}/quizzes/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          documentId: docAId,
          numQuestions: 5,
        }),
      });
      const data: any = await res.json();

      env.DAILY_AI_JOB_LIMIT = originalLimit;

      const passed = res.status === 429 && data.success === false;

      results.push({
        scenario: '16. Daily quota limit enforcement triggers HTTP 429',
        passed,
        details: `Status ${res.status}: ${data.error?.message}`,
      });
    }
  } catch (error) {
    console.error('❌ Unexpected test runner error:', error);
    results.push({
      scenario: 'Test Runner Execution',
      passed: false,
      details: error instanceof Error ? error.message : String(error),
    });
  } finally {
    // Clean up created records
    try {
      await Student.deleteMany({ email: { $in: [emailA, emailB] } });
      if (docAId) {
        await DocumentModel.findByIdAndDelete(docAId);
      }
      await AIJob.deleteMany({ studentId: { $in: [studentAId, studentBId] } });
      await Quiz.deleteMany({ studentId: { $in: [studentAId, studentBId] } });
      await QuizAttempt.deleteMany({ studentId: { $in: [studentAId, studentBId] } });
    } catch (cleanupErr) {
      console.warn('Cleanup error:', cleanupErr);
    }

    server.close();
    await disconnectDatabase();
  }

  // Report Summary
  console.log('\n======================================================');
  console.log('       PHASE 7: AI QUIZ GENERATOR TEST REPORT         ');
  console.log('======================================================');

  let passedCount = 0;
  for (const r of results) {
    const symbol = r.passed ? '✅' : '❌';
    console.log(`${symbol} ${r.scenario}`);
    if (r.details) {
      console.log(`   └─ ${r.details}`);
    }
    if (r.passed) passedCount++;
  }

  console.log('------------------------------------------------------');
  console.log(`Results: ${passedCount}/${results.length} scenarios passed.`);
  console.log('======================================================\n');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runQuizPhase7Tests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
