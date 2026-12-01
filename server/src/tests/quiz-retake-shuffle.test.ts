import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { Quiz, QuizAttempt, IQuizQuestion } from '../models/Quiz.js';
import {
  shuffleQuizForRetake,
  shuffleQuestionOptions,
  shuffleArray,
  mapSubmissionAnswers,
  createDeterministicRng,
  ShuffledQuestionItem,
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

async function runTask5FTests() {
  console.log('============================================================');
  console.log('  AI STUDYMATE — TASK 5F QUIZ RETAKE SHUFFLE TEST SUITE');
  console.log('============================================================\n');

  // Sample canonical test questions
  const sampleQuestions: IQuizQuestion[] = [
    {
      questionId: 'q_hist_01',
      questionText: 'In which year was the Indian National Congress founded?',
      options: ['1857', '1885', '1905', '1947'],
      correctOptionIndex: 1, // '1885'
      explanation: 'INC was founded in Bombay in December 1885 by Allan Octavian Hume.',
      sourcePageNumber: 2,
      difficulty: 'easy',
    },
    {
      questionId: 'q_hist_02',
      questionText: 'Who led the Revolt of 1857 in Jhansi?',
      options: ['Begum Hazrat Mahal', 'Rani Lakshmibai', 'Kunwar Singh', 'Mangal Pandey'],
      correctOptionIndex: 1, // 'Rani Lakshmibai'
      explanation: 'Rani Lakshmibai was one of the leading figures of the Indian Rebellion of 1857 in Jhansi.',
      sourcePageNumber: 1,
      difficulty: 'medium',
    },
    {
      questionId: 'q_hist_03',
      questionText: 'Which Viceroy partitioned Bengal in 1905?',
      options: ['Lord Curzon', 'Lord Dalhousie', 'Lord Canning', 'Lord Mountbatten'],
      correctOptionIndex: 0, // 'Lord Curzon'
      explanation: 'The partition of Bengal was carried out by Lord Curzon on 16 October 1905.',
      sourcePageNumber: 3,
      difficulty: 'hard',
    },
    {
      questionId: 'q_hist_04',
      questionText: 'Which movement was launched in 1920 by Mahatma Gandhi?',
      options: ['Civil Disobedience', 'Quit India', 'Non-Cooperation Movement', 'Champaran Satyagraha'],
      correctOptionIndex: 2, // 'Non-Cooperation Movement'
      explanation: 'The Non-Cooperation Movement was launched on 1 August 1920.',
      sourcePageNumber: 4,
      difficulty: 'medium',
    },
    {
      questionId: 'q_hist_05',
      questionText: 'Who gave the slogan "Do or Die" during the Quit India Movement in 1942?',
      options: ['Subhas Chandra Bose', 'Mahatma Gandhi', 'Jawaharlal Nehru', 'Bal Gangadhar Tilak'],
      correctOptionIndex: 1, // 'Mahatma Gandhi'
      explanation: 'Mahatma Gandhi gave the famous slogan "Do or Die" at the Gowalia Tank Maidan in Mumbai.',
      sourcePageNumber: 4,
      difficulty: 'easy',
    },
  ];

  // --------------------------------------------------------------------------
  // Suite 1: Question Shuffling (Step 6 #1)
  // --------------------------------------------------------------------------
  console.log('--- Suite 1: Question Shuffling ---');
  {
    const rng = createDeterministicRng(101);
    const { questions: shuffled } = shuffleQuizForRetake(sampleQuestions, {
      shuffleQuestions: true,
      shuffleOptions: false,
      rng,
    });

    assert(shuffled.length === sampleQuestions.length, 'Shuffled questions preserve total count');
    const originalOrder = sampleQuestions.map((q) => q.questionId);
    const newOrder = shuffled.map((q) => q.questionId);
    assert(
      JSON.stringify(originalOrder) !== JSON.stringify(newOrder),
      'Question order is randomized and differs from original order'
    );
    assert(
      newOrder.sort().join(',') === originalOrder.sort().join(','),
      'All original questions are preserved in the shuffled list'
    );
  }

  // --------------------------------------------------------------------------
  // Suite 2: Option Shuffling (Step 6 #2)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 2: Option Shuffling ---');
  {
    const q0 = sampleQuestions[0];
    const rng = createDeterministicRng(202);
    const shuffledQ = shuffleQuestionOptions(q0, 0, rng);

    assert(shuffledQ.options.length === 4, 'Shuffled question preserves exactly 4 options');
    assert(
      JSON.stringify(shuffledQ.options) !== JSON.stringify(q0.options),
      'Options are randomized into a different order'
    );
    assert(
      [...shuffledQ.options].sort().join(',') === [...q0.options].sort().join(','),
      'All 4 original option texts are preserved'
    );
    assert(
      shuffledQ.optionOriginalIndices.length === 4,
      'optionOriginalIndices array tracks all 4 permutations'
    );
  }

  // --------------------------------------------------------------------------
  // Suite 3: Correct-Answer Mapping After Shuffling (Step 6 #3)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 3: Correct-Answer Mapping After Shuffling ---');
  {
    sampleQuestions.forEach((q, idx) => {
      const rng = createDeterministicRng(300 + idx);
      const shuffledQ = shuffleQuestionOptions(q, idx, rng);
      const originalCorrectText = q.options[q.correctOptionIndex!];
      const remappedIndex = shuffledQ.correctOptionIndex!;
      const remappedCorrectText = shuffledQ.options[remappedIndex];

      assert(
        remappedCorrectText === originalCorrectText,
        `Question ${idx + 1}: remapped correctOptionIndex (${remappedIndex}) correctly points to "${originalCorrectText}"`
      );
    });

    // Sanitized questions (before submission, where correctOptionIndex is undefined)
    const sanitizedQ = { ...sampleQuestions[0] };
    delete (sanitizedQ as any).correctOptionIndex;
    const shuffledSanitized = shuffleQuestionOptions(sanitizedQ, 0, createDeterministicRng(999));
    assert(
      shuffledSanitized.correctOptionIndex === undefined,
      'Sanitized question leaves correctOptionIndex undefined (never exposes answer key)'
    );
  }

  // --------------------------------------------------------------------------
  // Suite 4: Scoring After Question Shuffling (Step 6 #4)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 4: Scoring After Question Shuffling ---');
  {
    const rng = createDeterministicRng(404);
    const { questions: shuffled } = shuffleQuizForRetake(sampleQuestions, {
      shuffleQuestions: true,
      shuffleOptions: false,
      rng,
    });

    // Student selects the correct answer for each displayed question
    const selectedAnswers: Record<number, number> = {};
    shuffled.forEach((shuffledQ, dispIdx) => {
      // Find original question
      const orig = sampleQuestions.find((sq) => sq.questionId === shuffledQ.questionId)!;
      // Because options are not shuffled in this scenario, selectedOptionIndex is orig.correctOptionIndex
      selectedAnswers[dispIdx] = orig.correctOptionIndex!;
    });

    const mapped = mapSubmissionAnswers(selectedAnswers, shuffled);
    assert(mapped.length === 5, 'All 5 answers mapped for submission');

    let correctCount = 0;
    mapped.forEach((ans) => {
      const origQ = sampleQuestions[ans.questionIndex];
      if (origQ.correctOptionIndex === ans.selectedOptionIndex) {
        correctCount++;
      }
    });

    assert(correctCount === 5, 'Scoring achieves 100% (5/5) when answering question-shuffled quiz');
  }

  // --------------------------------------------------------------------------
  // Suite 5: Scoring After Option Shuffling (Step 6 #5)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 5: Scoring After Option Shuffling ---');
  {
    const rng = createDeterministicRng(505);
    const { questions: shuffled } = shuffleQuizForRetake(sampleQuestions, {
      shuffleQuestions: true,
      shuffleOptions: true,
      rng,
    });

    // Student selects the option that corresponds to the correct answer in the displayed UI
    const selectedAnswers: Record<number, number> = {};
    shuffled.forEach((shuffledQ, dispIdx) => {
      const orig = sampleQuestions.find((sq) => sq.questionId === shuffledQ.questionId)!;
      const targetText = orig.options[orig.correctOptionIndex!];
      const displayedOptIdx = shuffledQ.options.indexOf(targetText);
      selectedAnswers[dispIdx] = displayedOptIdx;
    });

    const mapped = mapSubmissionAnswers(selectedAnswers, shuffled);

    let correctCount = 0;
    mapped.forEach((ans) => {
      const origQ = sampleQuestions[ans.questionIndex];
      assert(
        ans.questionId === origQ.questionId,
        `Submission mapping links questionId ${ans.questionId} to canonical question`
      );
      if (origQ.correctOptionIndex === ans.selectedOptionIndex) {
        correctCount++;
      }
    });

    assert(
      correctCount === 5,
      'Scoring achieves 100% (5/5) when both questions and options are shuffled'
    );

    // Intentional wrong answer on question 0
    const wrongAnswers = { ...selectedAnswers };
    // Pick an option that is not correct
    const targetQ0 = shuffled[0];
    const origQ0 = sampleQuestions.find((sq) => sq.questionId === targetQ0.questionId)!;
    const correctDisplayedOpt = wrongAnswers[0];
    const wrongDisplayedOpt = (correctDisplayedOpt + 1) % 4;
    wrongAnswers[0] = wrongDisplayedOpt;

    const mappedWrong = mapSubmissionAnswers(wrongAnswers, shuffled);
    let wrongScoreCount = 0;
    mappedWrong.forEach((ans) => {
      const origQ = sampleQuestions[ans.questionIndex];
      if (origQ.correctOptionIndex === ans.selectedOptionIndex) {
        wrongScoreCount++;
      }
    });
    assert(
      wrongScoreCount === 4,
      'Incorrect selection on shuffled question is scored as incorrect (4/5 = 80%)'
    );
  }

  // --------------------------------------------------------------------------
  // Suite 6: Question IDs Remaining Unchanged (Step 6 #6)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 6: Question IDs Remaining Unchanged ---');
  {
    const rng = createDeterministicRng(606);
    const { questions: shuffled } = shuffleQuizForRetake(sampleQuestions, {
      shuffleQuestions: true,
      shuffleOptions: true,
      rng,
    });

    shuffled.forEach((shuffledQ) => {
      const orig = sampleQuestions[shuffledQ.originalQuestionIndex];
      assert(
        shuffledQ.questionId === orig.questionId,
        `Question ID "${shuffledQ.questionId}" matches original ID exactly`
      );
    });
  }

  // --------------------------------------------------------------------------
  // Suite 7: Citations Remaining Attached to Correct Question (Step 6 #7)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 7: Citation References Remaining Attached ---');
  {
    const rng = createDeterministicRng(707);
    const { questions: shuffled } = shuffleQuizForRetake(sampleQuestions, {
      shuffleQuestions: true,
      shuffleOptions: true,
      rng,
    });

    shuffled.forEach((shuffledQ) => {
      const orig = sampleQuestions.find((q) => q.questionId === shuffledQ.questionId)!;
      assert(
        shuffledQ.sourcePageNumber === orig.sourcePageNumber,
        `Citation page ${shuffledQ.sourcePageNumber} stays attached to question "${orig.questionId}"`
      );
    });
  }

  // --------------------------------------------------------------------------
  // Suite 8: Explanations Remaining Attached to Correct Question (Step 6 #8)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 8: Explanations Remaining Attached ---');
  {
    const rng = createDeterministicRng(808);
    const { questions: shuffled } = shuffleQuizForRetake(sampleQuestions, {
      shuffleQuestions: true,
      shuffleOptions: true,
      rng,
    });

    shuffled.forEach((shuffledQ) => {
      const orig = sampleQuestions.find((q) => q.questionId === shuffledQ.questionId)!;
      assert(
        shuffledQ.explanation === orig.explanation,
        `Explanation stays attached to question "${orig.questionId}"`
      );
    });
  }

  // --------------------------------------------------------------------------
  // Suite 9: Original Saved Quiz Remaining Unchanged (Step 6 #9)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 9: Original Saved Quiz Immutability ---');
  {
    const cloneBefore = JSON.parse(JSON.stringify(sampleQuestions));
    const rng = createDeterministicRng(909);
    shuffleQuizForRetake(sampleQuestions, {
      shuffleQuestions: true,
      shuffleOptions: true,
      rng,
    });

    assert(
      JSON.stringify(sampleQuestions) === JSON.stringify(cloneBefore),
      'Original questions array and objects were not mutated by shuffleQuizForRetake'
    );
  }

  // --------------------------------------------------------------------------
  // Suite 10 & 11: End-to-End Retake with Database & Deterministic Random Values (Step 6 #10, #11)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 10 & 11: End-to-End Retake Database Integration ---');
  env.AI_MOCK_MODE = true;
  await connectDatabase();
  const app = createApp();
  const TEST_PORT = 5098;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  try {
    // 1. Register student
    const regRes = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Retake Tester',
        email: `retake_student_${Date.now()}@example.com`,
        password: 'Pass123!@#',
        preferredLanguage: 'English',
      }),
    });
    const cookieHeader = regRes.headers.get('set-cookie');
    const cookie = cookieHeader ? cookieHeader.split(';')[0] : '';
    const regData: any = await regRes.json();
    const studentId = regData.data.student._id;

    // 2. Insert canonical Quiz into MongoDB
    const quizDoc = await Quiz.create({
      studentId,
      title: 'History Retake Mastery Quiz',
      numQuestions: 5,
      difficulty: 'mixed',
      targetExam: 'ssc',
      questions: sampleQuestions,
      totalAttemptsCount: 0,
      highestScore: 0,
    });
    const quizId = quizDoc._id.toString();

    // 3. Attempt 1 (Initial run): Student answers questions 0, 1, 4 correctly, 2 and 3 incorrectly (60%)
    const attempt1SubmissionId = `att_1_${Date.now()}`;
    const submitRes1 = await fetch(`${aiUrl}/quizzes/${quizId}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
      },
      body: JSON.stringify({
        submissionId: attempt1SubmissionId,
        answers: [
          { questionIndex: 0, selectedOptionIndex: 1 }, // 1885 (correct)
          { questionIndex: 1, selectedOptionIndex: 1 }, // Rani Lakshmibai (correct)
          { questionIndex: 2, selectedOptionIndex: 2 }, // wrong (correct is 0)
          { questionIndex: 3, selectedOptionIndex: 0 }, // wrong (correct is 2)
          { questionIndex: 4, selectedOptionIndex: 1 }, // Mahatma Gandhi (correct)
        ],
        timeSpentSeconds: 65,
      }),
    });
    const submitData1: any = await submitRes1.json();
    assert(submitRes1.status === 200, 'Initial quiz submission succeeded (200)');
    assert(submitData1.data.attempt.scorePercentage === 60, 'Initial attempt scored 60%');
    const attempt1Id = submitData1.data.attempt._id;

    // 4. Retake: Student starts retake session with deterministic seed
    const rng = createDeterministicRng(12345);
    const plainQuestions = quizDoc.toObject().questions;
    const { questions: retakeQuestions } = shuffleQuizForRetake(plainQuestions, {
      shuffleQuestions: true,
      shuffleOptions: true,
      rng,
    });

    // Student answers all 5 questions correctly in retake UI
    const retakeAnswers: Record<number, number> = {};
    retakeQuestions.forEach((shuffledQ, dispIdx) => {
      const orig = sampleQuestions.find((sq) => sq.questionId === shuffledQ.questionId)!;
      const targetText = orig.options[orig.correctOptionIndex!];
      const displayedOptIdx = shuffledQ.options.indexOf(targetText);
      retakeAnswers[dispIdx] = displayedOptIdx;
    });

    const mappedRetakePayload = mapSubmissionAnswers(retakeAnswers, retakeQuestions);

    const attempt2SubmissionId = `att_2_retake_${Date.now()}`;
    const submitRes2 = await fetch(`${aiUrl}/quizzes/${quizId}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
      },
      body: JSON.stringify({
        submissionId: attempt2SubmissionId,
        answers: mappedRetakePayload,
        timeSpentSeconds: 42,
      }),
    });
    const submitData2: any = await submitRes2.json();
    assert(submitRes2.status === 200, 'Retake submission succeeded (200)');
    assert(submitData2.data.attempt.scorePercentage === 100, 'Retake attempt scored 100%');
    const attempt2Id = submitData2.data.attempt._id;
    assert(attempt1Id !== attempt2Id, 'Retake created a distinct attempt document');

    // 5. Verify Previous Attempt 1 remains unchanged in DB (Step 6 #10)
    const storedAttempt1 = await QuizAttempt.findById(attempt1Id);
    assert(storedAttempt1 !== null, 'Previous Attempt 1 exists in DB');
    assert(storedAttempt1!.scorePercentage === 60, 'Previous Attempt 1 score remains 60%');
    assert(storedAttempt1!.correctAnswers === 3, 'Previous Attempt 1 correct count remains 3');
    assert(storedAttempt1!.submissionKey === `id:${attempt1SubmissionId}`, 'Previous Attempt 1 submissionKey unchanged');

    // 6. Verify Original Saved Quiz in DB is completely unchanged (Step 6 #9)
    const storedQuiz = await Quiz.findById(quizId);
    assert(storedQuiz !== null, 'Stored quiz exists in DB');
    assert(storedQuiz!.totalAttemptsCount === 2, 'Quiz totalAttemptsCount updated to 2');
    assert(storedQuiz!.highestScore === 100, 'Quiz highestScore updated to 100');
    assert(
      storedQuiz!.questions[0].questionId === 'q_hist_01',
      'Stored quiz question 0 ID is still q_hist_01 in original position'
    );
    assert(
      storedQuiz!.questions[0].options[1] === '1885',
      'Stored quiz question 0 options remain in original order'
    );
    assert(
      storedQuiz!.questions[0].correctOptionIndex === 1,
      'Stored quiz question 0 correctOptionIndex remains 1'
    );

    // 7. Verify Idempotency of Retake Submission
    const duplicateSubmitRes = await fetch(`${aiUrl}/quizzes/${quizId}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
      },
      body: JSON.stringify({
        submissionId: attempt2SubmissionId,
        answers: mappedRetakePayload,
        timeSpentSeconds: 42,
      }),
    });
    const duplicateData: any = await duplicateSubmitRes.json();
    assert(duplicateSubmitRes.status === 200, 'Duplicate submission call succeeds idempotently');
    assert(duplicateData.data.attempt._id === attempt2Id, 'Duplicate submission returns existing attempt without creating duplicate');

    // Verify list of attempts
    const attemptsListRes = await fetch(`${aiUrl}/quizzes/${quizId}/attempts`, {
      headers: { Cookie: cookie },
    });
    const attemptsListData: any = await attemptsListRes.json();
    assert(attemptsListData.data.attempts.length === 2, 'Total attempts count in DB is exactly 2');
  } finally {
    server.close();
    await disconnectDatabase();
  }

  // --------------------------------------------------------------------------
  // Suite 12: Existing Quiz Functionality Intact (Step 6 #12)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 12: Existing Quiz Functionality Remaining Intact ---');
  {
    // Standard non-retake session (isRetake: false)
    const standardSession = shuffleQuizForRetake(sampleQuestions, {
      shuffleQuestions: false,
      shuffleOptions: false,
    });

    assert(
      !standardSession.isShuffled,
      'isShuffled is false when shuffling is not requested'
    );
    assert(
      JSON.stringify(standardSession.questions.map((q) => q.questionId)) ===
        JSON.stringify(sampleQuestions.map((q) => q.questionId)),
      'Question order is identical to original in standard session'
    );
    standardSession.questions.forEach((q, idx) => {
      assert(
        JSON.stringify(q.options) === JSON.stringify(sampleQuestions[idx].options),
        `Question ${idx + 1} options identical to original in standard session`
      );
    });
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

runTask5FTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
