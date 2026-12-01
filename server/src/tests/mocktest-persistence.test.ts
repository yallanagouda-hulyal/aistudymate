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
      questionId: `mock_pers_q_${i + 1}`,
      questionText: `Persistence test question ${i + 1} regarding Indian Polity.`,
      options: [
        `Option A for question ${i + 1}`,
        `Option B for question ${i + 1}`,
        `Option C for question ${i + 1}`,
        `Option D for question ${i + 1}`,
      ],
      correctOptionIndex: i % 4,
      explanation: `Detailed explanation for question ${i + 1}.`,
      sourcePageNumber: (i % 5) + 1,
      difficulty: 'medium',
    });
  }
  return questions;
}

async function runMockTestPersistenceTests() {
  console.log('================================================================');
  console.log(' AI STUDYMATE — TASK 6E MOCK TEST DRAFT PERSISTENCE TEST SUITE ');
  console.log('================================================================\n');

  env.AI_MOCK_MODE = true;
  await connectDatabase();
  const app = createApp();
  const TEST_PORT = 5099;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  try {
    // Setup Primary Candidate
    const regRes1 = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Persistence Candidate 1',
        email: `candidate1_${Date.now()}@example.com`,
        password: 'Pass123!@#',
        preferredLanguage: 'English',
      }),
    });
    const cookieHeader1 = regRes1.headers.get('set-cookie');
    const cookie1 = cookieHeader1 ? cookieHeader1.split(';')[0] : '';
    const regData1: any = await regRes1.json();
    const student1Id = regData1.data.student._id;

    // Setup Secondary Candidate (for unauthorized tests)
    const regRes2 = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Persistence Candidate 2',
        email: `candidate2_${Date.now()}@example.com`,
        password: 'Pass123!@#',
        preferredLanguage: 'English',
      }),
    });
    const cookieHeader2 = regRes2.headers.get('set-cookie');
    const cookie2 = cookieHeader2 ? cookieHeader2.split(';')[0] : '';

    const questions5 = generateSampleQuestions(5);

    // Create a mock test
    const mockQuiz = await Quiz.create({
      studentId: student1Id,
      title: 'UPSC Civil Services Prelims GS Paper 1',
      numQuestions: 5,
      difficulty: 'medium',
      testType: 'mock_test',
      durationMinutes: 45,
      marksPerCorrect: 2.0,
      negativeMarksPerIncorrect: 0.66,
      cutoffScore: 4.0,
      targetExam: 'upsc',
      questions: questions5,
      totalAttemptsCount: 0,
      highestScore: 0,
    });

    // Start an active attempt session
    const startRes = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        displayOrder: {
          questionIds: questions5.map((q) => q.questionId),
          optionOrders: {
            [questions5[0].questionId]: [1, 0, 3, 2],
          },
        },
      }),
    });
    const startData: any = await startRes.json();
    assert(startRes.status === 200, 'Start attempt returns 200 OK');
    const attemptId = startData.data.attemptId;
    assert(!!attemptId, 'Attempt ID is generated');

    // --------------------------------------------------------------------------
    // Test 1: Save answer successfully via PATCH progress endpoint
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 1: Save answer successfully via PATCH progress endpoint ---');
    const patchRes1 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        draftAnswers: [
          {
            questionIndex: 0,
            questionId: questions5[0].questionId,
            selectedOptionIndex: 2,
            isMarkedForReview: false,
          },
        ],
        revision: 1,
        timeSpentSeconds: 45,
      }),
    });
    const patchData1: any = await patchRes1.json();
    assert(patchRes1.status === 200, 'PATCH returns 200 OK');
    assert(patchData1.success === true, 'Response reports success');
    assert(patchData1.data.revision === 1, 'Draft revision updated to 1');
    assert(patchData1.data.savedAnswersCount === 1, 'Saved answers count is 1');

    // --------------------------------------------------------------------------
    // Test 2: Save mark-for-review change via PATCH progress endpoint
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 2: Save mark-for-review change via PATCH progress endpoint ---');
    const patchRes2 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        draftAnswers: [
          {
            questionIndex: 0,
            questionId: questions5[0].questionId,
            selectedOptionIndex: 2,
            isMarkedForReview: true,
          },
          {
            questionIndex: 1,
            questionId: questions5[1].questionId,
            selectedOptionIndex: 1,
            isMarkedForReview: false,
          },
        ],
        revision: 2,
        timeSpentSeconds: 90,
      }),
    });
    const patchData2: any = await patchRes2.json();
    assert(patchRes2.status === 200, 'PATCH returns 200 OK for review marker update');
    assert(patchData2.data.revision === 2, 'Revision updated to 2');
    assert(patchData2.data.savedAnswersCount === 2, 'Saved answers count is 2');

    // --------------------------------------------------------------------------
    // Test 3: Reject another student's attempt (unauthorized access)
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 3: Reject another student\'s attempt (ownership enforcement) ---');
    const patchRes3 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie2 },
      body: JSON.stringify({
        draftAnswers: [
          {
            questionIndex: 0,
            questionId: questions5[0].questionId,
            selectedOptionIndex: 0,
          },
        ],
        revision: 3,
      }),
    });
    assert(
      patchRes3.status === 404,
      'Another student receives 404 Not Found / Unauthorized',
      `Status was: ${patchRes3.status}`
    );

    // --------------------------------------------------------------------------
    // Test 4: Reject unknown question ID (400 validation error)
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 4: Reject unknown question ID ---');
    const patchRes4 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        draftAnswers: [
          {
            questionIndex: 0,
            questionId: 'unknown_fake_question_999',
            selectedOptionIndex: 1,
          },
        ],
        revision: 3,
      }),
    });
    const patchData4: any = await patchRes4.json();
    assert(patchRes4.status === 400, 'Rejects unknown question ID with 400 Bad Request');
    assert(
      patchData4.error?.message?.includes('not found in this quiz'),
      'Returns descriptive error message for unknown question ID'
    );

    // --------------------------------------------------------------------------
    // Test 5: Reject invalid option index outside 0..3 (400 validation error)
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 5: Reject invalid option index outside 0..3 ---');
    const patchRes5 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        draftAnswers: [
          {
            questionIndex: 0,
            questionId: questions5[0].questionId,
            selectedOptionIndex: 4, // invalid: must be 0, 1, 2, or 3
          },
        ],
        revision: 3,
      }),
    });
    assert(patchRes5.status === 400, 'Rejects option index 4 with 400 Bad Request');

    // --------------------------------------------------------------------------
    // Test 6: Prevent stale revision overwrites
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 6: Prevent stale revision overwrites (revision <= currentRevision) ---');
    const patchRes6 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        draftAnswers: [
          {
            questionIndex: 0,
            questionId: questions5[0].questionId,
            selectedOptionIndex: 0, // stale old answer
          },
        ],
        revision: 1, // older than current revision 2
      }),
    });
    const patchData6: any = await patchRes6.json();
    assert(patchRes6.status === 200, 'Stale revision returns 200 OK');
    assert(patchData6.data.ignored === true, 'Stale revision flagged as ignored: true');
    assert(patchData6.data.revision === 2, 'Revision remains at 2 without being overwritten');

    // --------------------------------------------------------------------------
    // Test 7: Retrieve saved draft answers on startQuizAttempt resume
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 7: Retrieve saved draft answers on startQuizAttempt resume ---');
    const resumeRes7 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({}),
    });
    const resumeData7: any = await resumeRes7.json();
    assert(resumeRes7.status === 200, 'Resume attempt returns 200 OK');
    assert(resumeData7.data.isResumed === true, 'Session recognized as isResumed: true');
    assert(resumeData7.data.draftRevision === 2, 'Returned draftRevision is 2');
    assert(
      Array.isArray(resumeData7.data.draftAnswers) && resumeData7.data.draftAnswers.length === 2,
      'Returned 2 draft answers upon resume'
    );
    assert(
      resumeData7.data.draftAnswers[0].isMarkedForReview === true,
      'Restores markedForReview flag on question 0'
    );

    // --------------------------------------------------------------------------
    // Test 8: Retrieve saved draft answers on GET /active-attempt
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 8: Retrieve saved draft answers on GET /active-attempt ---');
    const activeRes8 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/active-attempt`, {
      method: 'GET',
      headers: { Cookie: cookie1 },
    });
    const activeData8: any = await activeRes8.json();
    assert(activeRes8.status === 200, 'GET /active-attempt returns 200 OK');
    assert(!!activeData8.data.activeAttempt, 'activeAttempt is present');
    assert(
      activeData8.data.activeAttempt.draftAnswers.length === 2,
      'activeAttempt includes saved draftAnswers'
    );
    assert(
      activeData8.data.activeAttempt.draftRevision === 2,
      'activeAttempt includes current draftRevision'
    );

    // --------------------------------------------------------------------------
    // Test 9: Preserve display order without question regeneration across resume
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 9: Preserve display order without question regeneration across resume ---');
    assert(
      !!resumeData7.data.displayOrder,
      'start response includes saved displayOrder'
    );
    assert(
      resumeData7.data.displayOrder.questionIds.length === 5,
      'displayOrder preserves exact questionIds sequence'
    );
    assert(
      JSON.stringify(resumeData7.data.displayOrder.optionOrders[questions5[0].questionId]) ===
        JSON.stringify([1, 0, 3, 2]),
      'displayOrder preserves exact option permutation map'
    );

    // --------------------------------------------------------------------------
    // Test 10: Prevent answer-key leakage (no correct answers or explanations exposed)
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 10: Prevent answer-key leakage in draft and active attempt responses ---');
    const draftPayloadString = JSON.stringify(resumeData7.data);
    assert(
      !draftPayloadString.includes('correctOptionIndex'),
      'startQuizAttempt resume does NOT contain correctOptionIndex'
    );
    assert(
      !draftPayloadString.includes('Detailed explanation'),
      'startQuizAttempt resume does NOT contain question explanations'
    );
    const activePayloadString = JSON.stringify(activeData8.data);
    assert(
      !activePayloadString.includes('correctOptionIndex'),
      'GET active-attempt does NOT contain correctOptionIndex'
    );
    assert(
      !activePayloadString.includes('Detailed explanation'),
      'GET active-attempt does NOT contain question explanations'
    );

    // --------------------------------------------------------------------------
    // Test 11: Reject draft updates after attempt completion
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 11: Reject draft updates after attempt completion ---');
    // First submit the attempt
    const submitRes = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        submissionId: startData.data.submissionId,
        answers: [
          { questionIndex: 0, questionId: questions5[0].questionId, selectedOptionIndex: 0 },
          { questionIndex: 1, questionId: questions5[1].questionId, selectedOptionIndex: 1 },
          { questionIndex: 2, questionId: questions5[2].questionId, selectedOptionIndex: 2 },
        ],
        timeSpentSeconds: 120,
        submissionReason: 'manual',
      }),
    });
    assert(submitRes.status === 200, 'Attempt submitted successfully');

    // Now try to PATCH progress on the completed attempt
    const patchRes11 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/attempts/${attemptId}/progress`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        draftAnswers: [
          {
            questionIndex: 0,
            questionId: questions5[0].questionId,
            selectedOptionIndex: 3,
          },
        ],
        revision: 4,
      }),
    });
    const patchData11: any = await patchRes11.json();
    assert(patchRes11.status === 409, 'Rejects draft updates on completed attempt with 409 Conflict');
    assert(
      patchData11.error?.message?.includes('completed'),
      'Error message states attempt is no longer active'
    );

    // --------------------------------------------------------------------------
    // Test 12: Maintain submission idempotency and grading after draft persistence
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 12: Maintain submission idempotency and grading after draft persistence ---');
    const submitRes12 = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        submissionId: startData.data.submissionId, // identical submissionId
        answers: [
          { questionIndex: 0, questionId: questions5[0].questionId, selectedOptionIndex: 0 },
          { questionIndex: 1, questionId: questions5[1].questionId, selectedOptionIndex: 1 },
          { questionIndex: 2, questionId: questions5[2].questionId, selectedOptionIndex: 2 },
        ],
        timeSpentSeconds: 120,
        submissionReason: 'manual',
      }),
    });
    const submitData12: any = await submitRes12.json();
    assert(submitRes12.status === 200, 'Resubmission returns 200 OK');
    assert(
      submitData12.data.attempt.status === 'completed',
      'Attempt status is completed'
    );
    assert(
      submitData12.data.attempt._id === attemptId,
      'Duplicate submission returns identical attempt ID without duplicating'
    );
    assert(
      submitData12.data.attempt.correctAnswers === 3,
      'Correct answers graded accurately (3 of 3 correct)'
    );

    // Cleanup created records
    await QuizAttempt.deleteMany({ quizId: mockQuiz._id });
    await Quiz.findByIdAndDelete(mockQuiz._id);

  } catch (err) {
    console.error('Test suite execution error:', err);
    assert(false, 'Test execution completed without uncaught exceptions', String(err));
  } finally {
    server.close();
    await disconnectDatabase();
  }

  // Summary
  console.log('\n================================================================');
  console.log(' TEST SUMMARY — TASK 6E BACKEND DRAFT PERSISTENCE ');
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
    console.log('\n✓ ALL 12 BACKEND DRAFT PERSISTENCE SCENARIOS PASSED!\n');
    process.exit(0);
  }
}

runMockTestPersistenceTests();
