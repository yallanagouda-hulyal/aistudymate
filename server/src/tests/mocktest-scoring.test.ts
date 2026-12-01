import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Quiz, QuizAttempt, IQuizQuestion } from '../models/Quiz.js';
import { generateQuizSchema, submitQuizAttemptSchema } from '../validators/ai.validator.js';
import {
  shuffleQuizForRetake,
  mapSubmissionAnswers,
  createDeterministicRng,
} from '../utils/quizShuffle.js';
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

// Generate N mock questions for testing
function generateSampleQuestions(count: number): IQuizQuestion[] {
  const questions: IQuizQuestion[] = [];
  for (let i = 0; i < count; i++) {
    questions.push({
      questionId: `mock_q_${i + 1}`,
      questionText: `Competitive exam question ${i + 1} regarding statutory and constitutional provisions.`,
      options: [
        `Option A for question ${i + 1}`,
        `Option B for question ${i + 1}`,
        `Option C for question ${i + 1}`,
        `Option D for question ${i + 1}`,
      ],
      correctOptionIndex: i % 4, // 0, 1, 2, 3 rotating
      explanation: `Detailed rationale for question ${i + 1} grounded in source materials.`,
      sourcePageNumber: (i % 5) + 1,
      difficulty: i % 3 === 0 ? 'hard' : i % 2 === 0 ? 'medium' : 'easy',
    });
  }
  return questions;
}

async function runTask6BTests() {
  console.log('============================================================');
  console.log('  AI STUDYMATE — TASK 6B BACKEND MOCK TEST SCORING SUITE   ');
  console.log('============================================================\n');

  env.AI_MOCK_MODE = true;
  await connectDatabase();
  const app = createApp();
  const TEST_PORT = 5099;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  try {
    // 1. Setup Student
    const regRes = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Mock Test Candidate',
        email: `mock_candidate_${Date.now()}@example.com`,
        password: 'Pass123!@#',
        preferredLanguage: 'English',
      }),
    });
    const cookieHeader = regRes.headers.get('set-cookie');
    const cookie = cookieHeader ? cookieHeader.split(';')[0] : '';
    const regData: any = await regRes.json();
    const studentId = regData.data.student._id;

    // --------------------------------------------------------------------------
    // Test 1: +2 / -0.5 Scoring Scheme (10 correct, 5 incorrect, 5 unanswered = 17.50 / 40)
    // --------------------------------------------------------------------------
    console.log('--- Test 1: SSC CGL +2.0 / -0.50 Scoring Scheme ---');
    {
      const questions20 = generateSampleQuestions(20);
      const mockQuiz = await Quiz.create({
        studentId,
        title: 'SSC CGL Tier-1 Full Mock Test',
        numQuestions: 20,
        difficulty: 'mixed',
        testType: 'mock_test',
        durationMinutes: 30,
        marksPerCorrect: 2.0,
        negativeMarksPerIncorrect: 0.5,
        cutoffScore: 15.0, // net marks required
        targetExam: 'ssc',
        questions: questions20,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      // Submit 10 correct, 5 incorrect, 5 unanswered (questions 15..19 left unattempted)
      const answersPayload: Array<{ questionIndex: number; selectedOptionIndex: number }> = [];
      // 10 correct: questions 0..9
      for (let i = 0; i < 10; i++) {
        answersPayload.push({
          questionIndex: i,
          selectedOptionIndex: questions20[i].correctOptionIndex,
        });
      }
      // 5 incorrect: questions 10..14 (choose wrong option)
      for (let i = 10; i < 15; i++) {
        const correct = questions20[i].correctOptionIndex;
        answersPayload.push({
          questionIndex: i,
          selectedOptionIndex: (correct + 1) % 4,
        });
      }

      const submissionId = `sub_ssc_${Date.now()}`;
      const res = await fetch(`${aiUrl}/quizzes/${mockQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId,
          answers: answersPayload,
          timeSpentSeconds: 1200,
          submissionReason: 'manual',
        }),
      });
      const data: any = await res.json();
      assert(res.status === 200, 'Mock test submission accepted (200)');

      const att = data.data.attempt;
      assert(att.totalQuestions === 20, 'Total questions is 20');
      assert(att.correctAnswers === 10, '10 correct answers recorded');
      assert(att.incorrectAnswers === 5, '5 incorrect answers recorded');
      assert(att.unansweredCount === 5, '5 unanswered questions recorded');
      assert(att.totalMarks === 40, 'Total marks: 20 x 2.0 = 40.00');
      assert(att.marksObtained === 20, 'Gross marks: 10 x 2.0 = 20.00');
      assert(att.negativeMarksDeducted === 2.5, 'Negative marks: 5 x 0.5 = 2.50');
      assert(att.netScore === 17.5, 'Net score: 20.00 - 2.50 = 17.50');
      assert(att.scorePercentage === 43.75, 'Score percentage: (17.50 / 40.00) * 100 = 43.75%');
      assert(att.isQualifiedCutoff === true, 'Cutoff (15.0) qualified since 17.50 >= 15.0');
      assert(att.submissionReason === 'manual', 'Submission reason is manual');
    }

    // --------------------------------------------------------------------------
    // Test 2: +1 / -0.25 Marking Scheme (RRB / Banking pattern)
    // --------------------------------------------------------------------------
    console.log('\n--- Test 2: RRB NTPC +1.0 / -0.25 Marking Scheme ---');
    {
      const questions10 = generateSampleQuestions(10);
      const rrbQuiz = await Quiz.create({
        studentId,
        title: 'RRB NTPC General Awareness Mock Test',
        numQuestions: 10,
        difficulty: 'medium',
        testType: 'mock_test',
        durationMinutes: 15,
        marksPerCorrect: 1.0,
        negativeMarksPerIncorrect: 0.25,
        cutoffScore: 6.0,
        targetExam: 'rrb',
        questions: questions10,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      // 6 correct (0..5), 2 incorrect (6..7), 2 unanswered (8..9)
      const answersPayload: Array<{ questionIndex: number; selectedOptionIndex: number }> = [];
      for (let i = 0; i < 6; i++) {
        answersPayload.push({
          questionIndex: i,
          selectedOptionIndex: questions10[i].correctOptionIndex,
        });
      }
      for (let i = 6; i < 8; i++) {
        answersPayload.push({
          questionIndex: i,
          selectedOptionIndex: (questions10[i].correctOptionIndex + 1) % 4,
        });
      }

      const res = await fetch(`${aiUrl}/quizzes/${rrbQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: `sub_rrb_${Date.now()}`,
          answers: answersPayload,
          timeSpentSeconds: 500,
          submissionReason: 'time_expired',
        }),
      });
      const data: any = await res.json();
      assert(res.status === 200, 'RRB submission accepted (200)');

      const att = data.data.attempt;
      assert(att.totalMarks === 10, 'Total marks: 10 x 1.0 = 10.00');
      assert(att.marksObtained === 6, 'Gross marks: 6 x 1.0 = 6.00');
      assert(att.negativeMarksDeducted === 0.5, 'Negative marks: 2 x 0.25 = 0.50');
      assert(att.netScore === 5.5, 'Net score: 6.00 - 0.50 = 5.50');
      assert(att.scorePercentage === 55, 'Score percentage: 55.00%');
      assert(att.isQualifiedCutoff === false, 'Cutoff (6.0) not qualified since 5.50 < 6.0');
      assert(att.submissionReason === 'time_expired', 'Submission reason is time_expired');
    }

    // --------------------------------------------------------------------------
    // Test 3: No Negative Aggregate Score (Floor at Zero)
    // --------------------------------------------------------------------------
    console.log('\n--- Test 3: Floor at Zero (No Negative Net Score) ---');
    {
      const questions5 = generateSampleQuestions(5);
      const toughQuiz = await Quiz.create({
        studentId,
        title: 'Tough Penalized Mock Test',
        numQuestions: 5,
        difficulty: 'hard',
        testType: 'mock_test',
        durationMinutes: 10,
        marksPerCorrect: 1.0,
        negativeMarksPerIncorrect: 0.5,
        targetExam: 'upsc',
        questions: questions5,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      // All 5 incorrect -> 0 correct, 5 incorrect -> Gross: 0, Deduction: 2.5 -> Net should be 0, not -2.5
      const allWrongAnswers = questions5.map((q, idx) => ({
        questionIndex: idx,
        selectedOptionIndex: (q.correctOptionIndex + 1) % 4,
      }));

      const res = await fetch(`${aiUrl}/quizzes/${toughQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: `sub_zero_${Date.now()}`,
          answers: allWrongAnswers,
          timeSpentSeconds: 300,
        }),
      });
      const data: any = await res.json();
      const att = data.data.attempt;

      assert(att.marksObtained === 0, 'Gross marks is 0');
      assert(att.negativeMarksDeducted === 2.5, 'Negative marks calculated as 2.50');
      assert(att.netScore === 0, 'Net score is floored at 0.00 (not negative)');
      assert(att.scorePercentage === 0, 'Score percentage is 0%');
    }

    // --------------------------------------------------------------------------
    // Test 4: Unanswered Questions Receive Zero Deduction
    // --------------------------------------------------------------------------
    console.log('\n--- Test 4: Unanswered Questions Incur No Deduction ---');
    {
      const questions5 = generateSampleQuestions(5);
      const skipQuiz = await Quiz.create({
        studentId,
        title: 'Skipped Questions Test',
        numQuestions: 5,
        difficulty: 'medium',
        testType: 'mock_test',
        durationMinutes: 10,
        marksPerCorrect: 2.0,
        negativeMarksPerIncorrect: 0.5,
        targetExam: 'ssc',
        questions: questions5,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      // Submit only 1 question (correct), 4 left unanswered
      const res = await fetch(`${aiUrl}/quizzes/${skipQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: `sub_skip_${Date.now()}`,
          answers: [{ questionIndex: 0, selectedOptionIndex: questions5[0].correctOptionIndex }],
          timeSpentSeconds: 120,
        }),
      });
      const data: any = await res.json();
      const att = data.data.attempt;

      assert(att.correctAnswers === 1, '1 correct answer');
      assert(att.incorrectAnswers === 0, '0 incorrect answers');
      assert(att.unansweredCount === 4, '4 unanswered questions');
      assert(att.negativeMarksDeducted === 0, '0.00 negative marks deducted for unattempted questions');
      assert(att.netScore === 2.0, 'Net score equals gross marks (2.00)');
    }

    // --------------------------------------------------------------------------
    // Test 5: Two-Decimal Rounding & Precision
    // --------------------------------------------------------------------------
    console.log('\n--- Test 5: Two-Decimal Rounding & Decimal Arithmetic Precision ---');
    {
      const questions5 = generateSampleQuestions(5);
      const precisionQuiz = await Quiz.create({
        studentId,
        title: 'Precision Scheme Test',
        numQuestions: 5,
        difficulty: 'medium',
        testType: 'mock_test',
        durationMinutes: 15,
        marksPerCorrect: 1.33,
        negativeMarksPerIncorrect: 0.33,
        targetExam: 'banking',
        questions: questions5,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      // 3 correct, 2 incorrect
      const answers = [
        { questionIndex: 0, selectedOptionIndex: questions5[0].correctOptionIndex },
        { questionIndex: 1, selectedOptionIndex: questions5[1].correctOptionIndex },
        { questionIndex: 2, selectedOptionIndex: questions5[2].correctOptionIndex },
        { questionIndex: 3, selectedOptionIndex: (questions5[3].correctOptionIndex + 1) % 4 },
        { questionIndex: 4, selectedOptionIndex: (questions5[4].correctOptionIndex + 1) % 4 },
      ];

      const res = await fetch(`${aiUrl}/quizzes/${precisionQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: `sub_prec_${Date.now()}`,
          answers,
          timeSpentSeconds: 240,
        }),
      });
      const data: any = await res.json();
      const att = data.data.attempt;

      // 3 x 1.33 = 3.99, 2 x 0.33 = 0.66, Net = 3.33
      assert(att.marksObtained === 3.99, 'Gross marks is exactly 3.99 without float drift');
      assert(att.negativeMarksDeducted === 0.66, 'Negative marks is exactly 0.66 without float drift');
      assert(att.netScore === 3.33, 'Net score is exactly 3.33 without float drift');
      assert(att.totalMarks === 6.65, 'Total marks is exactly 6.65');
      assert(att.scorePercentage === 50.08, 'Score percentage is rounded to 50.08%');
    }

    // --------------------------------------------------------------------------
    // Test 6: Cutoff Evaluation Logic
    // --------------------------------------------------------------------------
    console.log('\n--- Test 6: Cutoff Evaluation Logic ---');
    {
      const questions5 = generateSampleQuestions(5);
      const cutoffQuiz = await Quiz.create({
        studentId,
        title: 'Cutoff Verification Test',
        numQuestions: 5,
        difficulty: 'medium',
        testType: 'mock_test',
        durationMinutes: 10,
        marksPerCorrect: 2.0,
        negativeMarksPerIncorrect: 0.5,
        cutoffScore: 6.0,
        targetExam: 'ssc',
        questions: questions5,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      // Exactly at cutoff: 3 correct, 0 incorrect = 6.00 net -> Should qualify
      const qualifyingAnswers = [
        { questionIndex: 0, selectedOptionIndex: questions5[0].correctOptionIndex },
        { questionIndex: 1, selectedOptionIndex: questions5[1].correctOptionIndex },
        { questionIndex: 2, selectedOptionIndex: questions5[2].correctOptionIndex },
      ];
      const res1 = await fetch(`${aiUrl}/quizzes/${cutoffQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: `sub_cut_pass_${Date.now()}`,
          answers: qualifyingAnswers,
          timeSpentSeconds: 150,
        }),
      });
      const data1: any = await res1.json();
      assert(data1.data.attempt.netScore === 6.0, 'Net score equals exact cutoff (6.00)');
      assert(data1.data.attempt.isQualifiedCutoff === true, 'Exact cutoff score qualifies');

      // Below cutoff: 3 correct, 1 incorrect = 6.0 - 0.5 = 5.50 -> Should fail
      const failingAnswers = [
        ...qualifyingAnswers,
        { questionIndex: 3, selectedOptionIndex: (questions5[3].correctOptionIndex + 1) % 4 },
      ];
      const res2 = await fetch(`${aiUrl}/quizzes/${cutoffQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: `sub_cut_fail_${Date.now()}`,
          answers: failingAnswers,
          timeSpentSeconds: 180,
        }),
      });
      const data2: any = await res2.json();
      assert(data2.data.attempt.netScore === 5.5, 'Net score is 5.50');
      assert(data2.data.attempt.isQualifiedCutoff === false, 'Below cutoff score fails');
    }

    // --------------------------------------------------------------------------
    // Test 7: Practice Quiz Backward Compatibility
    // --------------------------------------------------------------------------
    console.log('\n--- Test 7: Practice Quiz Backward Compatibility ---');
    {
      const questions5 = generateSampleQuestions(5);
      // Create quiz with legacy fields (testType omitted -> defaults to practice_quiz)
      const legacyQuiz = await Quiz.create({
        studentId,
        title: 'Legacy Practice Quiz',
        numQuestions: 5,
        difficulty: 'medium',
        targetExam: 'ssc',
        questions: questions5,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      assert(legacyQuiz.testType === 'practice_quiz', 'Default testType is practice_quiz');
      assert(legacyQuiz.marksPerCorrect === 1, 'Default marksPerCorrect is 1');
      assert(legacyQuiz.negativeMarksPerIncorrect === 0, 'Default negativeMarksPerIncorrect is 0');

      // 2 correct (0..1), 2 incorrect (2..3), 1 unanswered (4)
      const res = await fetch(`${aiUrl}/quizzes/${legacyQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: `sub_legacy_${Date.now()}`,
          answers: [
            { questionIndex: 0, selectedOptionIndex: questions5[0].correctOptionIndex },
            { questionIndex: 1, selectedOptionIndex: questions5[1].correctOptionIndex },
            { questionIndex: 2, selectedOptionIndex: (questions5[2].correctOptionIndex + 1) % 4 },
            { questionIndex: 3, selectedOptionIndex: (questions5[3].correctOptionIndex + 1) % 4 },
          ],
          timeSpentSeconds: 90,
        }),
      });
      const data: any = await res.json();
      const att = data.data.attempt;

      assert(att.negativeMarksDeducted === 0, 'Zero negative marking on practice quiz');
      assert(att.netScore === 2, 'Net score is 2 for 2 correct answers');
      assert(att.scorePercentage === 40, 'Legacy percentage scoring matches exact 40%');
      assert(att.isQualifiedCutoff === null, 'isQualifiedCutoff is null when cutoffScore not set');
    }

    // --------------------------------------------------------------------------
    // Test 8: Mock Test Schema Validation
    // --------------------------------------------------------------------------
    console.log('\n--- Test 8: Mock Test Schema Validation ---');
    {
      // Valid mock test generation request
      const validMockReq = generateQuizSchema.safeParse({
        documentId: '507f1f77bcf86cd799439011',
        numQuestions: 25,
        difficulty: 'hard',
        testType: 'mock_test',
        durationMinutes: 45,
        marksPerCorrect: 2.0,
        negativeMarksPerIncorrect: 0.5,
        cutoffScore: 35.0,
      });
      assert(validMockReq.success, 'Valid mock test schema parses successfully (25 questions, 45 mins)');

      // Valid 30-question mock test
      const valid30Req = generateQuizSchema.safeParse({
        documentId: '507f1f77bcf86cd799439011',
        numQuestions: 30,
        testType: 'mock_test',
      });
      assert(valid30Req.success, '30 questions mock test is valid');

      // Invalid: negative duration
      const invalidDuration = generateQuizSchema.safeParse({
        documentId: '507f1f77bcf86cd799439011',
        durationMinutes: -15,
      });
      assert(!invalidDuration.success, 'Negative duration is rejected by schema');

      // Invalid: negative marksPerCorrect
      const invalidMarks = generateQuizSchema.safeParse({
        documentId: '507f1f77bcf86cd799439011',
        marksPerCorrect: -1,
      });
      assert(!invalidMarks.success, 'Negative marksPerCorrect is rejected');

      // Invalid: negative negativeMarksPerIncorrect
      const invalidNegMarks = generateQuizSchema.safeParse({
        documentId: '507f1f77bcf86cd799439011',
        negativeMarksPerIncorrect: -0.5,
      });
      assert(!invalidNegMarks.success, 'Negative negativeMarksPerIncorrect is rejected');

      // Invalid: negative cutoffScore
      const invalidCutoff = generateQuizSchema.safeParse({
        documentId: '507f1f77bcf86cd799439011',
        cutoffScore: -10,
      });
      assert(!invalidCutoff.success, 'Negative cutoffScore is rejected');

      // Invalid: invalid testType
      const invalidTestType = generateQuizSchema.safeParse({
        documentId: '507f1f77bcf86cd799439011',
        testType: 'speed_test',
      });
      assert(!invalidTestType.success, 'Invalid testType is rejected');

      // Invalid: malformed submissionReason
      const invalidSubReason = submitQuizAttemptSchema.safeParse({
        answers: [{ questionIndex: 0, selectedOptionIndex: 1 }],
        submissionReason: 'hacked_reason',
      });
      assert(!invalidSubReason.success, 'Malformed submissionReason is rejected');
    }

    // --------------------------------------------------------------------------
    // Test 9: Anti-Tampering: Client-Submitted isCorrect & Answer Key Ignored
    // --------------------------------------------------------------------------
    console.log('\n--- Test 9: Anti-Tampering: Client-Submitted isCorrect Ignored ---');
    {
      const questions5 = generateSampleQuestions(5);
      const secureQuiz = await Quiz.create({
        studentId,
        title: 'Security Verification Mock Test',
        numQuestions: 5,
        testType: 'mock_test',
        marksPerCorrect: 2.0,
        negativeMarksPerIncorrect: 0.5,
        questions: questions5,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      // Attacker sends isCorrect: true for wrong option, along with fake score
      const tamperedPayload = {
        submissionId: `sub_tamper_${Date.now()}`,
        answers: [
          {
            questionIndex: 0,
            selectedOptionIndex: (questions5[0].correctOptionIndex + 1) % 4, // WRONG option
            isCorrect: true, // CLIENT FAKE
          },
        ],
        scorePercentage: 100, // CLIENT FAKE
        netScore: 10.0, // CLIENT FAKE
      };

      const res = await fetch(`${aiUrl}/quizzes/${secureQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(tamperedPayload),
      });
      const data: any = await res.json();
      const att = data.data.attempt;

      assert(att.answers[0].isCorrect === false, 'Server overrides client isCorrect and grades false');
      assert(att.correctAnswers === 0, 'Server awards 0 correct answers');
      assert(att.negativeMarksDeducted === 0.5, 'Server deducts 0.50 negative marks');
      assert(att.netScore === 0, 'Server computes 0.00 net score');
      assert(att.scorePercentage === 0, 'Server computes 0% score percentage');
    }

    // --------------------------------------------------------------------------
    // Test 10: Duplicate Submission Idempotency
    // --------------------------------------------------------------------------
    console.log('\n--- Test 10: Submission Idempotency ---');
    {
      const questions5 = generateSampleQuestions(5);
      const idemQuiz = await Quiz.create({
        studentId,
        title: 'Idempotency Mock Test',
        numQuestions: 5,
        testType: 'mock_test',
        marksPerCorrect: 1.0,
        negativeMarksPerIncorrect: 0.25,
        questions: questions5,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      const submissionId = `sub_idem_${Date.now()}`;
      const payload = {
        submissionId,
        answers: [{ questionIndex: 0, selectedOptionIndex: questions5[0].correctOptionIndex }],
        timeSpentSeconds: 60,
      };

      const res1 = await fetch(`${aiUrl}/quizzes/${idemQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(payload),
      });
      const data1: any = await res1.json();
      const attempt1Id = data1.data.attempt._id;

      // Duplicate submission
      const res2 = await fetch(`${aiUrl}/quizzes/${idemQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(payload),
      });
      const data2: any = await res2.json();

      assert(res2.status === 200, 'Duplicate submission call succeeds with 200');
      assert(data2.data.attempt._id === attempt1Id, 'Same attempt returned without creating duplicate');

      const attemptCount = await QuizAttempt.countDocuments({ quizId: idemQuiz._id });
      assert(attemptCount === 1, 'Database contains exactly 1 attempt document');
    }

    // --------------------------------------------------------------------------
    // Test 11: Task 5F Shuffling Integration with Mock Test Negative Marking
    // --------------------------------------------------------------------------
    console.log('\n--- Test 11: Task 5F Shuffling with Mock Test Negative Marking ---');
    {
      const questions5 = generateSampleQuestions(5);
      const shuffleMockQuiz = await Quiz.create({
        studentId,
        title: 'Shuffled Mock Test',
        numQuestions: 5,
        testType: 'mock_test',
        marksPerCorrect: 2.0,
        negativeMarksPerIncorrect: 0.5,
        questions: questions5,
        totalAttemptsCount: 0,
        highestScore: 0,
      });

      // Retake shuffle with deterministic seed
      const rng = createDeterministicRng(9876);
      const { questions: shuffled } = shuffleQuizForRetake(shuffleMockQuiz.toObject().questions, {
        shuffleQuestions: true,
        shuffleOptions: true,
        rng,
      });

      // Student answers displayed question 0 correctly, displayed question 1 incorrectly, leaves 2..4 unattempted
      const selectedAnswers: Record<number, number> = {};

      // Q0 correct:
      const origQ0 = questions5.find((q) => q.questionId === shuffled[0].questionId)!;
      const targetTextQ0 = origQ0.options[origQ0.correctOptionIndex];
      selectedAnswers[0] = shuffled[0].options.indexOf(targetTextQ0);

      // Q1 incorrect:
      const origQ1 = questions5.find((q) => q.questionId === shuffled[1].questionId)!;
      const targetTextQ1 = origQ1.options[origQ1.correctOptionIndex];
      const correctDispOptQ1 = shuffled[1].options.indexOf(targetTextQ1);
      selectedAnswers[1] = (correctDispOptQ1 + 1) % 4; // wrong choice

      const mappedPayload = mapSubmissionAnswers(selectedAnswers, shuffled);

      const res = await fetch(`${aiUrl}/quizzes/${shuffleMockQuiz._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          submissionId: `sub_shuff_mock_${Date.now()}`,
          answers: mappedPayload,
          timeSpentSeconds: 200,
        }),
      });
      const data: any = await res.json();
      const att = data.data.attempt;

      assert(att.correctAnswers === 1, '1 correct answer recorded from shuffled question');
      assert(att.incorrectAnswers === 1, '1 incorrect answer recorded from shuffled question');
      assert(att.unansweredCount === 3, '3 unanswered questions');
      assert(att.marksObtained === 2.0, 'Gross marks: 2.00');
      assert(att.negativeMarksDeducted === 0.5, 'Negative marks: 0.50 deducted');
      assert(att.netScore === 1.5, 'Net score: 2.00 - 0.50 = 1.50');
      assert(att.totalMarks === 10.0, 'Total marks: 10.00');
      assert(att.scorePercentage === 15.0, 'Score percentage: 15.00%');
    }

  } finally {
    server.close();
    await disconnectDatabase();
  }

  // Summary
  console.log('\n============================================================');
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;
  console.log(`TOTAL SCENARIOS TESTED : ${results.length}`);
  console.log(`PASSED SCENARIOS       : ${passedCount}`);
  console.log(`FAILED SCENARIOS       : ${failedCount}`);
  console.log('============================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runTask6BTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
