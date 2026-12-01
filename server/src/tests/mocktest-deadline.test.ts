import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Quiz, QuizAttempt, IQuizQuestion } from '../models/Quiz.js';
import { env } from '../config/env.js';
import { Server } from 'http';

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

function generateSampleQuestions(count: number): IQuizQuestion[] {
  const questions: IQuizQuestion[] = [];
  for (let i = 0; i < count; i++) {
    questions.push({
      questionId: `mock_q_${i + 1}`,
      questionText: `Mock test question ${i + 1} regarding statutory and administrative regulations.`,
      options: [
        `Option A for question ${i + 1}`,
        `Option B for question ${i + 1}`,
        `Option C for question ${i + 1}`,
        `Option D for question ${i + 1}`,
      ],
      correctOptionIndex: i % 4,
      explanation: `Detailed explanation for question ${i + 1}.`,
      sourcePageNumber: (i % 5) + 1,
      difficulty: i % 2 === 0 ? 'medium' : 'hard',
    });
  }
  return questions;
}

async function runMockTestDeadlineTests() {
  console.log('============================================================');
  console.log(' AI STUDYMATE — TASK 6C EXAM COUNTDOWN & AUTO-SUBMIT SUITE ');
  console.log('============================================================\n');

  env.AI_MOCK_MODE = true;
  await connectDatabase();
  const app = createApp();
  const TEST_PORT = 5098;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  try {
    // 1. Setup Student
    const regRes = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Exam Timer Candidate',
        email: `timer_candidate_${Date.now()}@example.com`,
        password: 'Pass123!@#',
        preferredLanguage: 'English',
      }),
    });
    const cookieHeader = regRes.headers.get('set-cookie');
    const cookie = cookieHeader ? cookieHeader.split(';')[0] : '';
    const regData: any = await regRes.json();
    const studentId = regData.data.student._id;

    const questions10 = generateSampleQuestions(10);

    // --------------------------------------------------------------------------
    // Test 1: Authoritative startedAt and deadline calculation on attempt start
    // --------------------------------------------------------------------------
    console.log('--- Test 1: Authoritative startedAt & Deadline Calculation ---');
    let mockQuiz = await Quiz.create({
      studentId,
      title: 'UPSC Prelims Mock Paper - Timed',
      numQuestions: 10,
      difficulty: 'hard',
      testType: 'mock_test',
      durationMinutes: 30,
      marksPerCorrect: 2.0,
      negativeMarksPerIncorrect: 0.66,
      cutoffScore: 10.0,
      targetExam: 'upsc',
      questions: questions10,
      totalAttemptsCount: 0,
      highestScore: 0,
    });

    const startRes1 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    const startData1: any = await startRes1.json();

    assert(startRes1.status === 200, 'Start endpoint returns 200 OK');
    assert(startData1.success === true, 'Start response reports success');
    assert(!!startData1.data.startedAt, 'Server provides authoritative startedAt');
    assert(!!startData1.data.deadline, 'Server calculates authoritative deadline');

    const startedTime = new Date(startData1.data.startedAt).getTime();
    const deadlineTime = new Date(startData1.data.deadline).getTime();
    const expectedDiffMs = 30 * 60 * 1000;
    assert(
      Math.abs(deadlineTime - startedTime - expectedDiffMs) < 1000,
      'Deadline is exactly startedAt + 30 minutes (±1s)',
      `Actual diff: ${(deadlineTime - startedTime) / 1000}s`
    );
    assert(startData1.data.isResumed === false, 'Fresh session starts with isResumed: false');

    // Verify in-progress attempt created in DB
    const inProgressAttempt = await QuizAttempt.findOne({
      studentId,
      quizId: mockQuiz._id,
      status: 'in_progress',
    });
    assert(!!inProgressAttempt, 'Active in_progress attempt record created in database');
    assert(inProgressAttempt?.status === 'in_progress', 'Attempt status is in_progress');

    // --------------------------------------------------------------------------
    // Test 2: Active Attempt Inspection Endpoint
    // --------------------------------------------------------------------------
    console.log('\n--- Test 2: GET /api/ai/quizzes/:id/active-attempt ---');
    const activeRes = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/active-attempt`, {
      headers: { Cookie: cookie },
    });
    const activeData: any = await activeRes.json();
    assert(activeRes.status === 200, 'Active attempt query returns 200');
    assert(!!activeData.data.activeAttempt, 'Active attempt found');
    assert(
      activeData.data.activeAttempt.remainingSeconds > 0 &&
        activeData.data.activeAttempt.remainingSeconds <= 1800,
      'Remaining seconds accurately computed within duration window',
      `Remaining: ${activeData.data.activeAttempt.remainingSeconds}s`
    );

    // --------------------------------------------------------------------------
    // Test 3: Reload & Recovery Resumes Existing Active Session
    // --------------------------------------------------------------------------
    console.log('\n--- Test 3: Attempt Recovery on Page Reload ---');
    const startRes2 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    const startData2: any = await startRes2.json();
    assert(startData2.data.isResumed === true, 'Subsequent start returns isResumed: true');
    assert(
      startData2.data.attemptId === inProgressAttempt?._id.toString(),
      'Reuses existing in-progress attempt ID without duplicating'
    );
    assert(
      startData2.data.deadline === startData1.data.deadline,
      'Original authoritative deadline is preserved on reload'
    );

    // Check count of attempts for this quiz in DB: must still be exactly 1
    const totalAttemptDocs = await QuizAttempt.countDocuments({
      studentId,
      quizId: mockQuiz._id,
    });
    assert(totalAttemptDocs === 1, 'No duplicate attempt records created during reload/recovery');

    // --------------------------------------------------------------------------
    // Test 4: On-time Manual Submission Within Deadline
    // --------------------------------------------------------------------------
    console.log('\n--- Test 4: On-time Manual Submission ---');
    const answers4 = [
      { questionIndex: 0, selectedOptionIndex: questions10[0].correctOptionIndex },
      { questionIndex: 1, selectedOptionIndex: questions10[1].correctOptionIndex },
      { questionIndex: 2, selectedOptionIndex: (questions10[2].correctOptionIndex + 1) % 4 },
    ];
    const submitRes4 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        submissionId: startData1.data.submissionId,
        answers: answers4,
        timeSpentSeconds: 600,
        submissionReason: 'manual',
      }),
    });
    const submitData4: any = await submitRes4.json();
    assert(submitRes4.status === 200, 'On-time submission returns 200 OK');
    assert(submitData4.data.attempt.status === 'completed', 'Attempt status transitioned to completed');
    assert(
      submitData4.data.attempt.submissionReason === 'manual',
      'Submission reason accepted as manual'
    );
    assert(submitData4.data.attempt.totalQuestions === 10, 'Total questions recorded');
    assert(submitData4.data.attempt.correctAnswers === 2, 'Correct answers graded (2)');
    assert(submitData4.data.attempt.incorrectAnswers === 1, 'Incorrect answers graded (1)');
    assert(submitData4.data.attempt.unansweredCount === 7, 'Unanswered questions recorded (7)');

    // --------------------------------------------------------------------------
    // Test 5: Client-Triggered Auto-Submission (submissionReason: 'time_expired')
    // --------------------------------------------------------------------------
    console.log('\n--- Test 5: Client-Triggered Auto-Submission on Timer Expiry ---');
    const startRes5 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    const startData5: any = await startRes5.json();

    const submitRes5 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        submissionId: startData5.data.submissionId,
        answers: [{ questionIndex: 0, selectedOptionIndex: questions10[0].correctOptionIndex }],
        timeSpentSeconds: 1800,
        submissionReason: 'time_expired',
      }),
    });
    const submitData5: any = await submitRes5.json();
    assert(submitRes5.status === 200, 'Auto-submit on expiry returns 200 OK');
    assert(
      submitData5.data.attempt.submissionReason === 'time_expired',
      'submissionReason is stored as time_expired'
    );
    assert(submitData5.data.attempt.status === 'completed', 'Auto-submitted attempt is marked completed');

    // --------------------------------------------------------------------------
    // Test 6: Server Deadline Enforcement Past Deadline + Grace (30s)
    // --------------------------------------------------------------------------
    console.log('\n--- Test 6: Server-Enforced Deadline (Past Grace Period) ---');
    // Start attempt
    const startRes6 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    const startData6: any = await startRes6.json();

    // Artificially age the startedAt in database to 31 minutes ago (exceeding 30m duration + 30s grace)
    const thirtyOneMinsAgo = new Date(Date.now() - 31 * 60 * 1000);
    await QuizAttempt.updateOne(
      { _id: startData6.data.attemptId },
      { $set: { startedAt: thirtyOneMinsAgo } }
    );

    // Client attempts to submit with 'manual' claim
    const submitRes6 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        submissionId: startData6.data.submissionId,
        answers: [{ questionIndex: 0, selectedOptionIndex: questions10[0].correctOptionIndex }],
        timeSpentSeconds: 500, // client falsely claims 500 seconds
        submissionReason: 'manual', // client falsely claims manual submission
      }),
    });
    const submitData6: any = await submitRes6.json();
    assert(submitRes6.status === 200, 'Expired submission handled cleanly');
    assert(
      submitData6.data.attempt.submissionReason === 'time_expired',
      'Server authoritatively enforced submissionReason: time_expired past deadline + grace'
    );

    // --------------------------------------------------------------------------
    // Test 7: Client Timer Spoofing Prevention
    // --------------------------------------------------------------------------
    console.log('\n--- Test 7: Protection Against Client Timer Spoofing ---');
    assert(
      submitData6.data.attempt.timeSpentSeconds > 500,
      'Backend overrides client spoofed timeSpentSeconds (500s) with server elapsed time',
      `Recorded timeSpentSeconds: ${submitData6.data.attempt.timeSpentSeconds}s`
    );
    assert(
      submitData6.data.attempt.timeSpentSeconds <= 30 * 60 + 30,
      'Server caps maximum recorded time to duration + grace bound'
    );

    // --------------------------------------------------------------------------
    // Test 8: Idempotent Resubmission
    // --------------------------------------------------------------------------
    console.log('\n--- Test 8: Idempotent Resubmission ---');
    const resubmitRes8 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        submissionId: startData6.data.submissionId,
        answers: [{ questionIndex: 0, selectedOptionIndex: questions10[0].correctOptionIndex }],
        timeSpentSeconds: 500,
        submissionReason: 'manual',
      }),
    });
    const resubmitData8: any = await resubmitRes8.json();
    assert(resubmitRes8.status === 200, 'Duplicate submission returns 200');
    assert(
      resubmitData8.data.attempt._id === submitData6.data.attempt._id,
      'Duplicate submission returns existing attempt without duplicate insertion'
    );

    // --------------------------------------------------------------------------
    // Test 9: Concurrent Race Condition Serialization
    // --------------------------------------------------------------------------
    console.log('\n--- Test 9: Concurrent Submission Race Condition Serialization ---');
    const startRes9 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    const startData9: any = await startRes9.json();

    const quizBeforeRace = await Quiz.findById(mockQuiz._id);
    const attemptsCountBefore = quizBeforeRace?.totalAttemptsCount || 0;

    // Fire 2 simultaneous submissions for the same in_progress session
    const [raceRes1, raceRes2] = await Promise.all([
      fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: startData9.data.submissionId,
          answers: [{ questionIndex: 0, selectedOptionIndex: questions10[0].correctOptionIndex }],
          timeSpentSeconds: 100,
          submissionReason: 'manual',
        }),
      }),
      fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: startData9.data.submissionId,
          answers: [{ questionIndex: 0, selectedOptionIndex: questions10[0].correctOptionIndex }],
          timeSpentSeconds: 100,
          submissionReason: 'time_expired',
        }),
      }),
    ]);

    assert(raceRes1.status === 200 && raceRes2.status === 200, 'Both concurrent submissions return 200');
    const quizAfterRace = await Quiz.findById(mockQuiz._id);
    const attemptsCountAfter = quizAfterRace?.totalAttemptsCount || 0;
    assert(
      attemptsCountAfter === attemptsCountBefore + 1,
      'Quiz totalAttemptsCount incremented exactly once despite concurrent race',
      `Before: ${attemptsCountBefore}, After: ${attemptsCountAfter}`
    );

    // --------------------------------------------------------------------------
    // Test 10: Abandoned Attempt Handling on Stale Session
    // --------------------------------------------------------------------------
    console.log('\n--- Test 10: Abandoned Attempt Recovery ---');
    // Create an old in-progress attempt directly in DB from 2 hours ago
    const staleAttempt = await QuizAttempt.create({
      studentId,
      quizId: mockQuiz._id,
      submissionKey: `id:stale_${Date.now()}`,
      answers: [],
      totalQuestions: 10,
      status: 'in_progress',
      startedAt: new Date(Date.now() - 120 * 60 * 1000), // 2 hours ago
      timeSpentSeconds: 0,
    });

    // Calling start must detect the stale attempt, mark it abandoned, and start a fresh session
    const freshStartRes = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    const freshStartData: any = await freshStartRes.json();
    assert(freshStartRes.status === 200, 'Fresh start succeeds despite prior stale attempt');
    assert(freshStartData.data.isResumed === false, 'Starts a fresh session (isResumed: false)');

    const updatedStaleAttempt = await QuizAttempt.findById(staleAttempt._id);
    assert(
      updatedStaleAttempt?.status === 'abandoned',
      'Stale attempt past deadline is marked abandoned'
    );

    // --------------------------------------------------------------------------
    // Test 11: Practice Quiz Stopwatch Compatibility
    // --------------------------------------------------------------------------
    console.log('\n--- Test 11: Practice Quiz Stopwatch Compatibility ---');
    const practiceQuiz = await Quiz.create({
      studentId,
      title: 'Practice Geography Quiz',
      numQuestions: 10,
      difficulty: 'easy',
      testType: 'practice_quiz',
      marksPerCorrect: 1,
      negativeMarksPerIncorrect: 0,
      targetExam: 'ssc',
      questions: questions10,
      totalAttemptsCount: 0,
      highestScore: 0,
    });

    const startPracticeRes = await fetch(`${aiUrl}/quizzes/${practiceQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({}),
    });
    const startPracticeData: any = await startPracticeRes.json();
    assert(startPracticeRes.status === 200, 'Practice quiz start returns 200');
    assert(startPracticeData.data.testType === 'practice_quiz', 'Practice quiz testType verified');
    assert(startPracticeData.data.deadline === null, 'Practice quiz has no deadline');

    // Practice quiz submit preserves stopwatch timeSpentSeconds
    const submitPracticeRes = await fetch(`${aiUrl}/quizzes/${practiceQuiz._id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        submissionId: 'practice_sub_1',
        answers: [{ questionIndex: 0, selectedOptionIndex: questions10[0].correctOptionIndex }],
        timeSpentSeconds: 245,
        submissionReason: 'manual',
      }),
    });
    const submitPracticeData: any = await submitPracticeRes.json();
    assert(submitPracticeRes.status === 200, 'Practice quiz submits successfully');
    assert(
      submitPracticeData.data.attempt.timeSpentSeconds === 245,
      'Practice quiz stopwatch timeSpentSeconds strictly preserved (245s)'
    );
    assert(
      submitPracticeData.data.attempt.submissionReason === 'manual',
      'Practice quiz submissionReason preserved as manual'
    );

  } finally {
    server.close();
    await disconnectDatabase();
  }

  // --------------------------------------------------------------------------
  // Summary
  // --------------------------------------------------------------------------
  console.log('\n============================================================');
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`TOTAL SCENARIOS TESTED : ${results.length}`);
  console.log(`PASSED SCENARIOS       : ${passed}`);
  console.log(`FAILED SCENARIOS       : ${failed}`);
  console.log('============================================================\n');

  if (failed > 0) {
    console.error(`✗ ${failed} test scenario(s) failed!`);
    process.exit(1);
  } else {
    console.log('ALL TASK 6C EXAM TIMER & AUTO-SUBMIT SCENARIOS VERIFIED (EXIT CODE 0).\n');
  }
}

runMockTestDeadlineTests().catch((err) => {
  console.error('Test run failed with unhandled error:', err);
  process.exit(1);
});
