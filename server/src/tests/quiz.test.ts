import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { Quiz, QuizAttempt } from '../models/Quiz.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { AIProviderService } from '../services/aiProvider.service.js';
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

    // -------------------------------------------------------------
    // Task 5B Unit & Reliability Tests: Timeout, N+2 Buffer, Unicode Script Validation
    // -------------------------------------------------------------

    // 17. Provider Timeout Configuration
    {
      const quizTimeout = AIProviderService.QUIZ_PROVIDER_TIMEOUT_MS;
      const mindmapTimeout = AIProviderService.MINDMAP_PROVIDER_TIMEOUT_MS;
      const flashcardTimeout = AIProviderService.FLASHCARD_PROVIDER_TIMEOUT_MS;
      const globalTimeout = env.AI_PROVIDER_TIMEOUT_MS;

      const passed =
        quizTimeout === 150000 &&
        mindmapTimeout === 180000 &&
        flashcardTimeout === 120000 &&
        globalTimeout === 60000;

      results.push({
        scenario: '17. Quiz generation provider timeout is 150000ms and distinct from other features',
        passed,
        details: `Quiz: ${quizTimeout}ms, MindMap: ${mindmapTimeout}ms, Flashcard: ${flashcardTimeout}ms, Global: ${globalTimeout}ms`,
      });
    }

    // 18. N+2 Buffer: Request for 20 questions with 22 candidates (where 2 are invalid) returns exactly 20
    {
      const validPages = [1, 2, 3];
      // Generate 22 candidates: 20 valid + 1 duplicate stem + 1 bad option count
      const candidateQuestions: any[] = [];
      for (let i = 1; i <= 20; i++) {
        candidateQuestions.push({
          questionText: `Candidate Question Number ${i}: What is the primary historical significance of event ${i}?`,
          options: [
            `Option A regarding historical event ${i} in detail`,
            `Option B regarding historical event ${i} in detail`,
            `Option C regarding historical event ${i} in detail`,
            `Option D regarding historical event ${i} in detail`,
          ],
          correctOptionIndex: (i - 1) % 4,
          explanation: `Historical records on page 1 explicitly document event ${i} in detail.`,
          sourcePageNumber: 1,
          difficulty: 'medium',
        });
      }
      // Candidate 21: duplicate of question 1
      candidateQuestions.push({
        questionText: `Candidate Question Number 1: What is the primary historical significance of event 1?`,
        options: ['Opt A', 'Opt B', 'Opt C', 'Opt D'],
        correctOptionIndex: 0,
        explanation: 'Historical records on page 1 document event 1.',
        sourcePageNumber: 1,
        difficulty: 'medium',
      });
      // Candidate 22: invalid options (only 3 options)
      candidateQuestions.push({
        questionText: `Candidate Question Number 22: What is the primary significance of event 22?`,
        options: ['Opt A', 'Opt B', 'Opt C'],
        correctOptionIndex: 0,
        explanation: 'Historical records on page 1 document event 22.',
        sourcePageNumber: 1,
        difficulty: 'medium',
      });

      const validated = AIProviderService.validateAndSanitizeQuizQuestions(
        {
          title: 'Comprehensive 20 Question Assessment',
          questions: candidateQuestions,
        },
        validPages,
        20
      );

      const passed =
        validated.questions.length === 20 &&
        validated.questions[0].questionText.includes('Candidate Question Number 1') &&
        validated.questions[19].questionText.includes('Candidate Question Number 20');

      results.push({
        scenario: '18. N+2 buffer returns exactly requested count (20) after filtering invalid & duplicate candidates',
        passed,
        details: `Received candidates: 22, Validated returned: ${validated.questions.length}`,
      });
    }

    // 19. Duplicate candidate stems are safely removed
    {
      const validPages = [1];
      const candidates: any[] = [
        {
          questionText: 'Identical Question Stem on Indian Freedom Struggle in 1857?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 0,
          explanation: 'Source notes on page 1 confirm 1857 revolt details.',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
        {
          questionText: 'Identical Question Stem on Indian Freedom Struggle in 1857?', // duplicate!
          options: ['Option 1 text', 'Option 2 text', 'Option 3 text', 'Option 4 text'],
          correctOptionIndex: 1,
          explanation: 'Source notes on page 1 confirm 1857 revolt details.',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
        {
          questionText: 'Second Unique Question Stem on Non-Cooperation Movement 1920?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 2,
          explanation: 'Source notes on page 1 confirm 1920 movement details.',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
        {
          questionText: 'Third Unique Question Stem on Indian Independence Act 1947?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 3,
          explanation: 'Source notes on page 1 confirm 1947 act provisions.',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
        {
          questionText: 'Fourth Unique Question Stem on Civil Disobedience Movement 1930?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 0,
          explanation: 'Source notes on page 1 confirm 1930 movement details.',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
        {
          questionText: 'Fifth Unique Question Stem on Quit India Resolution in August 1942?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 1,
          explanation: 'Source notes on page 1 confirm 1942 movement details.',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
        {
          questionText: 'Sixth Unique Question Stem on Simon Commission Arrival 1928?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 2,
          explanation: 'Source notes on page 1 confirm 1928 commission details.',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
      ];

      const validated = AIProviderService.validateAndSanitizeQuizQuestions(
        { title: 'Deduplication Test Quiz', questions: candidates },
        validPages,
        5
      );

      const passed =
        validated.questions.length === 5 &&
        new Set(validated.questions.map((q) => q.questionText)).size === 5;

      results.push({
        scenario: '19. Duplicate candidate questions are removed and exactly 5 unique questions returned',
        passed,
        details: `Unique stems in output: ${new Set(validated.questions.map((q) => q.questionText)).size}`,
      });
    }

    // 20. Graceful failure when valid questions remaining < requestedCount
    {
      const validPages = [1];
      // Only 3 valid questions when 5 are requested
      const candidateQuestions: any[] = [
        {
          questionText: 'Valid Question One on Indian Constitutional Framework?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 0,
          explanation: 'Source text on page 1 outlines the constitutional framework.',
          sourcePageNumber: 1,
        },
        {
          questionText: 'Valid Question Two on Fundamental Rights in Part III?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 1,
          explanation: 'Source text on page 1 defines Part III fundamental rights.',
          sourcePageNumber: 1,
        },
        {
          questionText: 'Valid Question Three on Directive Principles in Part IV?',
          options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
          correctOptionIndex: 2,
          explanation: 'Source text on page 1 defines Part IV directive principles.',
          sourcePageNumber: 1,
        },
      ];

      let threwExpectedError = false;
      let errorMsg = '';
      try {
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Insufficient Candidates Quiz', questions: candidateQuestions },
          validPages,
          5
        );
      } catch (err: any) {
        threwExpectedError = true;
        errorMsg = err?.message || '';
      }

      const passed =
        threwExpectedError &&
        errorMsg.includes('required 5 valid questions, but only 3 passed quality checks');

      results.push({
        scenario: '20. Fails gracefully with actionable error when fewer than N valid questions remain',
        passed,
        details: `Threw expected error: ${threwExpectedError} (${errorMsg.slice(0, 70)}...)`,
      });
    }

    // 21. Rejection of Kannada characters in Question Text
    {
      const validPages = [1];
      const kannadaQuestion = {
        title: 'Kannada Infiltration Quiz',
        questions: [
          {
            // Kannada characters: ಭಾರತದ ಇತಿಹಾಸ (History of India)
            questionText: 'What was the consequence of ಭಾರತದ ಇತಿಹಾಸ in the year 1857?',
            options: ['Option A text', 'Option B text', 'Option C text', 'Option D text'],
            correctOptionIndex: 0,
            explanation: 'Source text on page 1 describes the 1857 events in detail.',
            sourcePageNumber: 1,
          },
        ],
      };

      let threw = false;
      let details = '';
      try {
        AIProviderService.validateAndSanitizeQuizQuestions(kannadaQuestion, validPages, 5);
      } catch (err: any) {
        threw = true;
        details = err?.message || '';
      }

      const passed = threw && details.includes('Kannada');

      results.push({
        scenario: '21. Kannada Unicode characters in question text are rejected',
        passed,
        details: `Caught validation rejection: ${details.slice(0, 80)}...`,
      });
    }

    // 22. Rejection of Kannada characters in Options
    {
      const validPages = [1];
      const kannadaOption = {
        title: 'Kannada Option Quiz',
        questions: [
          {
            questionText: 'Which movement was initiated by Mahatma Gandhi in 1920?',
            options: [
              'Non-Cooperation Movement',
              'ಅಸಹಕಾರ ಚಳುವಳಿ (Non-cooperation)', // Kannada
              'Civil Disobedience Movement',
              'Quit India Movement',
            ],
            correctOptionIndex: 0,
            explanation: 'Source text on page 1 confirms 1920 movement.',
            sourcePageNumber: 1,
          },
        ],
      };

      let threw = false;
      let details = '';
      try {
        AIProviderService.validateAndSanitizeQuizQuestions(kannadaOption, validPages, 5);
      } catch (err: any) {
        threw = true;
        details = err?.message || '';
      }

      const passed = threw && details.includes('Kannada');

      results.push({
        scenario: '22. Kannada Unicode characters in options are rejected',
        passed,
        details: `Caught validation rejection: ${details.slice(0, 80)}...`,
      });
    }

    // 23. Rejection of Kannada characters in Explanations
    {
      const validPages = [1];
      const kannadaExplanation = {
        title: 'Kannada Explanation Quiz',
        questions: [
          {
            questionText: 'Which movement was initiated by Mahatma Gandhi in 1920?',
            options: [
              'Non-Cooperation Movement',
              'Swadeshi Movement',
              'Civil Disobedience Movement',
              'Quit India Movement',
            ],
            correctOptionIndex: 0,
            explanation: 'ಇದು ಐತಿಹಾಸಿಕ ಚಳುವಳಿ (This is a historic movement) on page 1.', // Kannada
            sourcePageNumber: 1,
          },
        ],
      };

      let threw = false;
      let details = '';
      try {
        AIProviderService.validateAndSanitizeQuizQuestions(kannadaExplanation, validPages, 5);
      } catch (err: any) {
        threw = true;
        details = err?.message || '';
      }

      const passed = threw && details.includes('Kannada');

      results.push({
        scenario: '23. Kannada Unicode characters in explanation are rejected',
        passed,
        details: `Caught validation rejection: ${details.slice(0, 80)}...`,
      });
    }

    // 24. Rejection of Kannada characters in Quiz Title
    {
      const validPages = [1];
      const kannadaTitle = {
        title: 'ಭಾರತದ ಸ್ವಾತಂತ್ರ್ಯ ಸಂಗ್ರಾಮ Quiz', // Kannada title
        questions: [
          {
            questionText: 'Which movement was initiated by Mahatma Gandhi in 1920?',
            options: ['Option A', 'Option B', 'Option C', 'Option D'],
            correctOptionIndex: 0,
            explanation: 'Page 1 describes the 1920 movement.',
            sourcePageNumber: 1,
          },
        ],
      };

      let threw = false;
      let details = '';
      try {
        AIProviderService.validateAndSanitizeQuizQuestions(kannadaTitle, validPages, 5);
      } catch (err: any) {
        threw = true;
        details = err?.message || '';
      }

      const passed = threw && details.includes('Kannada');

      results.push({
        scenario: '24. Kannada Unicode characters in quiz title are rejected',
        passed,
        details: `Caught validation rejection: ${details.slice(0, 80)}...`,
      });
    }

    // 25. Normal English, numbers, mathematical notations & symbols remain valid
    {
      const validPages = [1];
      const mathAndSymbolsQuiz = {
        title: 'Physics & Mathematical Constants Exam Quiz 2026',
        questions: [
          {
            questionText: 'What is the value of gravitational acceleration g ≈ 9.8 m/s² and π ≈ 3.14159?',
            options: [
              'Constant g = 9.80665 m/s²; E = mc² (Einstein 1905)',
              'Variable g = 0 m/s²; F = m × a = 0',
              'Negative g = -100 m/s²; Δx = v₀t + ½at²',
              'Undefined; ratio α/β ≤ 10⁻⁴ (p-value < 0.05)',
            ],
            correctOptionIndex: 0,
            explanation: 'According to page 1, Newtonian mechanics establishes g ≈ 9.8 m/s² and E = mc² for rest energy.',
            sourcePageNumber: 1,
            difficulty: 'hard',
          },
          {
            questionText: 'Which chemical reaction represents photosynthesis with 6CO₂ + 6H₂O -> C₆H₁₂O₆ + 6O₂?',
            options: [
              'Photosynthetic conversion: 6CO₂ + 6H₂O + photons -> C₆H₁₂O₆ + 6O₂',
              'Cellular respiration: C₆H₁₂O₆ + 6O₂ -> 6CO₂ + 6H₂O + 38 ATP',
              'Fermentation reaction: C₆H₁₂O₆ -> 2C₂H₅OH + 2CO₂',
              'Combustion: CH₄ + 2O₂ -> CO₂ + 2H₂O (ΔH = -891 kJ/mol)',
            ],
            correctOptionIndex: 0,
            explanation: 'Source text on page 1 confirms photosynthesis equation 6CO₂ + 6H₂O -> C₆H₁₂O₆ + 6O₂.',
            sourcePageNumber: 1,
            difficulty: 'medium',
          },
          {
            questionText: 'In financial economics, what does the formula ROI = (Gain - Cost) / Cost × 100% compute?',
            options: [
              'Return on Investment percentage: ROI = (Net Profit / Total Cost) × 100%',
              'Compound Annual Growth Rate: CAGR = (EV / BV)^(1/n) - 1',
              'Internal Rate of Return: NPV = ∑ [CF_t / (1 + r)^t] = 0',
              'Debt-to-Equity Ratio: D/E = Total Liabilities / Shareholder Equity',
            ],
            correctOptionIndex: 0,
            explanation: 'Financial accounting standards on page 1 state ROI = (Gain - Cost) / Cost × 100%.',
            sourcePageNumber: 1,
            difficulty: 'easy',
          },
          {
            questionText: 'Under Indian Constitutional Law, Article 21 guarantees "Protection of Life & Personal Liberty"?',
            options: [
              'Article 21: No person shall be deprived of his life or liberty except by procedure established by law.',
              'Article 19: Protection of 6 freedoms regarding speech, assembly & movement.',
              'Article 14: Equality before law & equal protection within territory of India.',
              'Article 32: Constitutional remedies through Supreme Court writs (Habeas Corpus).',
            ],
            correctOptionIndex: 0,
            explanation: 'Page 1 explicitly details Article 21 protection of life and personal liberty.',
            sourcePageNumber: 1,
            difficulty: 'medium',
          },
          {
            questionText: 'Which statistical test evaluates whether two categorical variables are independent: χ² or t-test?',
            options: [
              'Pearson\'s Chi-Square Test (χ² = ∑ [(O - E)² / E]) with df = (r - 1)(c - 1)',
              'Student\'s two-sample t-test with pooled variance s_p²',
              'One-way ANOVA F-statistic: F = MS_between / MS_within',
              'Mann-Whitney U non-parametric rank sum test',
            ],
            correctOptionIndex: 0,
            explanation: 'Source page 1 demonstrates Pearson\'s Chi-Square Test with χ² = ∑ [(O - E)² / E].',
            sourcePageNumber: 1,
            difficulty: 'hard',
          },
        ],
      };

      const validated = AIProviderService.validateAndSanitizeQuizQuestions(
        mathAndSymbolsQuiz,
        validPages,
        5
      );

      const passed =
        validated.questions.length === 5 &&
        validated.questions[0].questionText.includes('π ≈ 3.14159') &&
        validated.questions[1].questionText.includes('6CO₂ + 6H₂O') &&
        validated.questions[4].options[0].includes('χ² = ∑');

      results.push({
        scenario: '25. Mathematical notation, scientific formulas, punctuation & symbols are preserved and accepted',
        passed,
        details: `Successfully validated ${validated.questions.length} questions containing formulas and symbols`,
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
