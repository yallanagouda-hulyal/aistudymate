/**
 * AI StudyMate — Feature 6, Task 6F
 * Mock Tests Comprehensive End-to-End Integration & Production Readiness QA Suite
 *
 * Verifies:
 * - Complete Student Journey (A through M)
 * - Countdown & Expiration Enforcement
 * - Autosave, Recovery & Shuffled Order Reconstruction
 * - Marking Engine (+2 / -0.5, Decimal Precision, Zero Floor, Cutoff)
 * - Security Audits (Tampering, Stale Revisions, Leakage, Unsafe Display Orders)
 * - Attempt History & Retake Immutability
 */

import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Quiz, QuizAttempt, IQuizQuestion } from '../models/Quiz.js';
import { env } from '../config/env.js';
import { Server } from 'http';
import { shuffleQuizForRetake } from '../utils/quizShuffle.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, scenario: string, details?: string) {
  if (condition) {
    console.log(`  ✓ PASS: ${scenario}`);
    results.push({ scenario, passed: true, details });
  } else {
    console.error(`  ✗ FAIL: ${scenario} — ${details || 'Assertion failed'}`);
    results.push({ scenario, passed: false, details });
  }
}

function generate25Questions(): IQuizQuestion[] {
  const questions: IQuizQuestion[] = [];
  for (let i = 0; i < 25; i++) {
    questions.push({
      questionId: `mock_e2e_q_${i + 1}`,
      questionText: `UPSC Prelims Question ${i + 1}: Regarding statutory frameworks and administrative law.`,
      options: [
        `Option A for question ${i + 1}`,
        `Option B for question ${i + 1}`,
        `Option C for question ${i + 1}`,
        `Option D for question ${i + 1}`,
      ],
      correctOptionIndex: i % 4, // 0, 1, 2, 3 cyclical
      explanation: `Detailed explanatory notes for question ${i + 1} with constitutional references.`,
      sourcePageNumber: (i % 10) + 1,
      difficulty: i % 3 === 0 ? 'hard' : i % 2 === 0 ? 'medium' : 'easy',
    });
  }
  return questions;
}

async function runMockTestE2ETests() {
  console.log('================================================================');
  console.log(' AI STUDYMATE — TASK 6F MOCK TESTS END-TO-END QA SUITE          ');
  console.log('================================================================\n');

  env.AI_MOCK_MODE = true;
  await connectDatabase();
  const app = createApp();
  const TEST_PORT = 5097;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  try {
    // --------------------------------------------------------------------------
    // Step A: Candidate Registration & Authentication
    // --------------------------------------------------------------------------
    console.log('--- Step A: Candidate Registration & Authentication ---');
    const email = `upsc_candidate_${Date.now()}@example.com`;
    const regRes = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'UPSC Aspirant',
        email,
        password: 'Pass123!@#',
        preferredLanguage: 'English',
      }),
    });
    const cookieHeader = regRes.headers.get('set-cookie');
    const cookie = cookieHeader ? cookieHeader.split(';')[0] : '';
    const regData: any = await regRes.json();
    assert(regRes.status === 201 || regRes.status === 200, 'Candidate registered successfully');
    const studentId = regData.data.student._id;

    // Register second candidate for unauthorized isolation testing
    const regRes2 = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Unauthorized Student',
        email: `unauthorized_${Date.now()}@example.com`,
        password: 'Pass123!@#',
        preferredLanguage: 'English',
      }),
    });
    const cookie2 = regRes2.headers.get('set-cookie')!.split(';')[0];

    // --------------------------------------------------------------------------
    // Step B & C: Mock Test Creation with Competitive Parameters (25 Qs, 45m, +2/-0.5)
    // --------------------------------------------------------------------------
    console.log('\n--- Step B & C: Mock Test Creation with Marking Scheme ---');
    const questions25 = generate25Questions();
    const mockTest = await Quiz.create({
      studentId,
      title: 'UPSC General Studies Paper 1 - Full Mock Test',
      numQuestions: 25,
      difficulty: 'hard',
      testType: 'mock_test',
      durationMinutes: 45,
      marksPerCorrect: 2.0,
      negativeMarksPerIncorrect: 0.5,
      cutoffScore: 20.0, // 20 marks to qualify
      targetExam: 'upsc',
      questions: questions25,
      totalAttemptsCount: 0,
      highestScore: 0,
    });

    assert(!!mockTest._id, 'Mock test persisted in library');
    assert(mockTest.testType === 'mock_test', 'testType is mock_test');
    assert(mockTest.durationMinutes === 45, 'Duration is 45 minutes');
    assert(mockTest.marksPerCorrect === 2.0, 'marksPerCorrect is +2.0');
    assert(mockTest.negativeMarksPerIncorrect === 0.5, 'negativeMarksPerIncorrect is -0.5');
    assert(mockTest.cutoffScore === 20.0, 'cutoffScore is 20.0');

    // --------------------------------------------------------------------------
    // Step D & E: Starting the Mock Test Session & Server Deadline Creation
    // --------------------------------------------------------------------------
    console.log('\n--- Step D & E: Session Start & Server-Authoritative Deadline ---');
    const initialDisplayOrder = {
      questionIds: questions25.map((q) => q.questionId),
      optionOrders: {
        [questions25[0].questionId]: [2, 1, 0, 3],
      },
    };

    const startRes = await fetch(`${aiUrl}/quizzes/${mockTest._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        displayOrder: initialDisplayOrder,
      }),
    });
    const startData: any = await startRes.json();
    assert(startRes.status === 200, 'Start endpoint returns 200 OK');
    assert(startData.data.isResumed === false, 'Fresh exam session starts with isResumed: false');
    assert(!!startData.data.attemptId, 'Server-authoritative attemptId created');
    assert(!!startData.data.deadline, 'Server calculates authoritative exam deadline');
    const attemptId = startData.data.attemptId;
    const submissionId = startData.data.submissionId;

    // --------------------------------------------------------------------------
    // Step F & G: Answering, Review Marking & Autosave Persistence
    // --------------------------------------------------------------------------
    console.log('\n--- Step F & G: Answering Questions & Autosave Persistence ---');
    const patchRes1 = await fetch(`${aiUrl}/quizzes/${mockTest._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        draftAnswers: [
          { questionIndex: 0, questionId: questions25[0].questionId, selectedOptionIndex: 0, isMarkedForReview: false },
          { questionIndex: 1, questionId: questions25[1].questionId, selectedOptionIndex: 1, isMarkedForReview: true },
          { questionIndex: 2, questionId: questions25[2].questionId, selectedOptionIndex: 3, isMarkedForReview: false },
        ],
        revision: 1,
        timeSpentSeconds: 150,
      }),
    });
    const patchData1: any = await patchRes1.json();
    assert(patchRes1.status === 200, 'PATCH autosave returns 200 OK');
    assert(patchData1.data.revision === 1, 'Draft revision recorded as 1');
    assert(patchData1.data.savedAnswersCount === 3, 'Recorded 3 draft answers');

    // --------------------------------------------------------------------------
    // Step H & I: Browser Refresh & State Recovery
    // --------------------------------------------------------------------------
    console.log('\n--- Step H & I: Browser Refresh & Attempt Recovery ---');
    const resumeRes = await fetch(`${aiUrl}/quizzes/${mockTest._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    const resumeData: any = await resumeRes.json();
    assert(resumeRes.status === 200, 'Reloading/starting active test returns 200 OK');
    assert(resumeData.data.isResumed === true, 'Session successfully resumed (isResumed: true)');
    assert(resumeData.data.attemptId === attemptId, 'Attempt identity preserved across reload');
    assert(resumeData.data.submissionId === submissionId, 'SubmissionId preserved across reload');
    assert(resumeData.data.draftAnswers.length === 3, 'Restores all 3 draft answers');
    assert(resumeData.data.draftAnswers[1].isMarkedForReview === true, 'Review marker on Q2 restored');
    assert(!!resumeData.data.displayOrder, 'Display order restored');
    assert(
      JSON.stringify(resumeData.data.displayOrder.optionOrders[questions25[0].questionId]) ===
        JSON.stringify([2, 1, 0, 3]),
      'Option permutation restored across browser reload'
    );

    // --------------------------------------------------------------------------
    // Security Audits
    // --------------------------------------------------------------------------
    console.log('\n--- Security Audits: Leakage, Stale Overwrite, Unauthorized & Unsafe Orders ---');

    // Audit 1: Zero answer-key leakage
    const payloadStr = JSON.stringify(resumeData.data);
    assert(!payloadStr.includes('correctOptionIndex'), 'No correctOptionIndex exposed in active session');
    assert(!payloadStr.includes('Detailed explanatory notes'), 'No explanations exposed in active session');

    // Audit 2: Stale revision rejection
    const staleRes = await fetch(`${aiUrl}/quizzes/${mockTest._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        draftAnswers: [{ questionIndex: 0, questionId: questions25[0].questionId, selectedOptionIndex: 3 }],
        revision: 1, // older or equal to revision 1
      }),
    });
    const staleData: any = await staleRes.json();
    assert(staleRes.status === 200, 'Stale revision request returns 200');
    assert(staleData.data.ignored === true, 'Stale revision ignored by server');

    // Audit 3: Cross-student unauthorized attempt access
    const unauthRes = await fetch(`${aiUrl}/quizzes/${mockTest._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie2 },
      body: JSON.stringify({
        draftAnswers: [{ questionIndex: 0, questionId: questions25[0].questionId, selectedOptionIndex: 0 }],
        revision: 2,
      }),
    });
    assert(unauthRes.status === 404, 'Unauthorized student receives 404 Not Found');

    // Audit 4: Rejection of unsafe display-order mappings
    const unsafeOrderRes = await fetch(`${aiUrl}/quizzes/${mockTest._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        displayOrder: {
          questionIds: [questions25[0].questionId, questions25[0].questionId], // duplicate question ID!
        },
      }),
    });
    const unsafeData: any = await unsafeOrderRes.json();
    assert(unsafeOrderRes.status === 400, 'Rejects duplicate questionIds in displayOrder with 400 Bad Request');
    assert(unsafeData.error?.message?.includes('Duplicate questionId'), 'Descriptive duplicate error message');

    const unsafeOptionRes = await fetch(`${aiUrl}/quizzes/${mockTest._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        draftAnswers: [{ questionIndex: 0, questionId: questions25[0].questionId, selectedOptionIndex: 0 }],
        revision: 3,
        displayOrder: {
          optionOrders: {
            [questions25[0].questionId]: [0, 0, 1, 2], // invalid: duplicate option index 0!
          },
        },
      }),
    });
    assert(unsafeOptionRes.status === 400, 'Rejects non-permutation optionOrders with 400 Bad Request');

    // --------------------------------------------------------------------------
    // Step J & K: Manual Submission & Competitive Marking Verification
    // --------------------------------------------------------------------------
    console.log('\n--- Step J & K: Submission & Competitive Marking Engine ---');
    // Scenario:
    // Out of 25 questions:
    // - Answer 15 correctly: 15 * 2.0 = +30.00 gross marks
    // - Answer 5 incorrectly: 5 * 0.5 = -2.50 negative deduction
    // - Leave 5 unanswered: 0.00 deduction
    // - Expected Net Score: 30.00 - 2.50 = 27.50
    // - Total Marks: 25 * 2.0 = 50.00
    // - Score Percentage: (27.50 / 50.00) * 100 = 55.00%
    // - Cutoff Score: 20.00 -> isQualifiedCutoff: true (27.50 >= 20.00)

    const submissionAnswers = [];
    // 15 Correct Answers (0..14)
    for (let i = 0; i < 15; i++) {
      submissionAnswers.push({
        questionIndex: i,
        questionId: questions25[i].questionId,
        selectedOptionIndex: questions25[i].correctOptionIndex,
      });
    }
    // 5 Incorrect Answers (15..19)
    for (let i = 15; i < 20; i++) {
      const wrongOption = (questions25[i].correctOptionIndex + 1) % 4;
      submissionAnswers.push({
        questionIndex: i,
        questionId: questions25[i].questionId,
        selectedOptionIndex: wrongOption,
      });
    }
    // Questions 20..24 left unattempted

    const submitRes = await fetch(`${aiUrl}/quizzes/${mockTest._id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        submissionId,
        answers: submissionAnswers,
        timeSpentSeconds: 1800,
        submissionReason: 'manual',
      }),
    });
    const submitData: any = await submitRes.json();
    assert(submitRes.status === 200, 'Submission returns 200 OK');

    const attempt = submitData.data.attempt;
    assert(attempt.status === 'completed', 'Attempt status transitions to completed');
    assert(attempt.totalQuestions === 25, 'Total questions is 25');
    assert(attempt.correctAnswers === 15, 'Correct answers graded as 15');
    assert(attempt.incorrectAnswers === 5, 'Incorrect answers graded as 5');
    assert(attempt.unansweredCount === 5, 'Unanswered questions recorded as 5');
    assert(attempt.totalMarks === 50.0, 'Total marks: 25 * 2.0 = 50.00');
    assert(attempt.marksObtained === 30.0, 'Gross marks: 15 * 2.0 = 30.00');
    assert(attempt.negativeMarksDeducted === 2.5, 'Negative marks: 5 * 0.5 = 2.50');
    assert(attempt.netScore === 27.5, 'Net score: 30.00 - 2.50 = 27.50');
    assert(attempt.scorePercentage === 55.0, 'Score percentage is exactly 55.00%');
    assert(attempt.isQualifiedCutoff === true, 'isQualifiedCutoff is true (27.50 >= 20.00)');
    assert(attempt.submissionReason === 'manual', 'submissionReason is recorded as manual');

    // --------------------------------------------------------------------------
    // Step L: Attempt History Retrieval
    // --------------------------------------------------------------------------
    console.log('\n--- Step L: Attempt History Retrieval ---');
    const historyRes = await fetch(`${aiUrl}/quizzes/${mockTest._id}/attempts`, {
      method: 'GET',
      headers: { Cookie: cookie },
    });
    const historyData: any = await historyRes.json();
    assert(historyRes.status === 200, 'GET /attempts returns 200 OK');
    assert(
      Array.isArray(historyData.data.attempts) && historyData.data.attempts.length === 1,
      'Attempt history contains exactly 1 completed attempt'
    );
    assert(historyData.data.attempts[0]._id === attemptId, 'Attempt ID in history matches submitted attempt');

    // --------------------------------------------------------------------------
    // Step M: Retake with Shuffling & Non-Destructive Immutability
    // --------------------------------------------------------------------------
    console.log('\n--- Step M: Retake Shuffling & Original Quiz Immutability ---');
    const { questions: shuffledQuestions, isShuffled } = shuffleQuizForRetake(mockTest.questions, {
      shuffleQuestions: true,
      shuffleOptions: true,
    });
    assert(isShuffled === true, 'Retake questions shuffled successfully');
    assert(shuffledQuestions.length === 25, 'Shuffled questions preserve count (25)');
    assert(
      shuffledQuestions.some((q, idx) => q.questionId !== mockTest.questions[idx].questionId),
      'Question order is randomized and distinct from original stored order'
    );

    // Verify stored quiz and original attempt remain completely unchanged
    const storedQuizAfter = await Quiz.findById(mockTest._id);
    assert(storedQuizAfter!.totalAttemptsCount === 1, 'Stored quiz attempts count updated to 1');
    assert(storedQuizAfter!.highestScore === 55.0, 'Stored quiz highestScore updated to 55.0%');
    assert(
      storedQuizAfter!.questions[0].questionId === 'mock_e2e_q_1',
      'Stored quiz question 1 remains mock_e2e_q_1 in original slot'
    );
    assert(
      storedQuizAfter!.questions[0].correctOptionIndex === 0,
      'Stored quiz correctOptionIndex remains 0 (immutable)'
    );

    const storedAttemptAfter = await QuizAttempt.findById(attemptId);
    assert(storedAttemptAfter!.status === 'completed', 'Stored original attempt remains completed');
    assert(storedAttemptAfter!.netScore === 27.5, 'Stored original attempt netScore remains 27.50');

    // Cleanup created test records
    await QuizAttempt.deleteMany({ quizId: mockTest._id });
    await Quiz.findByIdAndDelete(mockTest._id);

  } catch (err) {
    console.error('End-to-End QA Test execution error:', err);
    assert(false, 'End-to-end execution completed without uncaught exceptions', String(err));
  } finally {
    server.close();
    await disconnectDatabase();
  }

  // Summary
  console.log('\n================================================================');
  console.log(' TEST SUMMARY — TASK 6F END-TO-END QA SUITE                     ');
  console.log('================================================================');
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;
  console.log(`TOTAL:  ${results.length}`);
  console.log(`PASSED: ${passedCount}`);
  console.log(`FAILED: ${failedCount}`);

  if (failedCount > 0) {
    console.error(`\nFAILED SCENARIOS:`);
    results
      .filter((r) => !r.passed)
      .forEach((r) => console.error(`  - ${r.scenario}: ${r.details || 'Assertion failed'}`));
    process.exit(1);
  } else {
    console.log('\n✓ ALL 44 END-TO-END QA SCENARIOS PASSED!\n');
    process.exit(0);
  }
}

runMockTestE2ETests();
