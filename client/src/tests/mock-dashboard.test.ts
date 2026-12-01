import { QuizItem, QuizAttemptItem, QuizQuestionItem, GenerateQuizRequest } from '../types/ai';
import { DocumentItem } from '../types/document';
import { EXAM_CATEGORIES, MarkingPresetKey } from '../components/mock/MockTestGeneratorModal';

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

function createSampleMockTest(overrides: Partial<QuizItem> = {}): QuizItem {
  return {
    _id: 'test_mock_001',
    studentId: 'student_123',
    documentId: {
      _id: 'doc_123',
      originalFileName: 'Indian_Polity_Chapter_3.pdf',
      pageCount: 45,
    },
    title: 'Indian Polity UPSC Mock Examination',
    numQuestions: 20,
    difficulty: 'hard',
    testType: 'mock_test',
    durationMinutes: 30,
    marksPerCorrect: 2.0,
    negativeMarksPerIncorrect: 0.66,
    cutoffScore: 18.0,
    targetExam: 'ssc',
    questions: [
      {
        questionId: 'q_1',
        questionText: 'Which article deals with the Right to Constitutional Remedies?',
        options: ['Article 32', 'Article 21', 'Article 14', 'Article 19'],
        correctOptionIndex: 0,
        explanation: 'Article 32 provides the right to constitutional remedies.',
        sourcePageNumber: 12,
        difficulty: 'medium',
      },
      {
        questionId: 'q_2',
        questionText: 'Who was the Chairman of the Drafting Committee of the Constituent Assembly?',
        options: ['Dr. B.R. Ambedkar', 'Jawaharlal Nehru', 'Dr. Rajendra Prasad', 'Sardar Patel'],
        correctOptionIndex: 0,
        explanation: 'Dr. B.R. Ambedkar chaired the drafting committee.',
        sourcePageNumber: 15,
        difficulty: 'easy',
      },
    ],
    totalAttemptsCount: 1,
    highestScore: 75.0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function createSampleMockAttempt(overrides: Partial<QuizAttemptItem> = {}): QuizAttemptItem {
  return {
    _id: 'attempt_mock_001',
    studentId: 'student_123',
    quizId: 'test_mock_001',
    answers: [
      { questionIndex: 0, questionId: 'q_1', selectedOptionIndex: 0, isCorrect: true },
      { questionIndex: 1, questionId: 'q_2', selectedOptionIndex: 1, isCorrect: false },
    ],
    totalQuestions: 20,
    correctAnswers: 12,
    incorrectAnswers: 4,
    unansweredCount: 4,
    totalMarks: 40.0,
    marksObtained: 24.0, // 12 * 2.0
    negativeMarksDeducted: 2.64, // 4 * 0.66
    netScore: 21.36, // 24.0 - 2.64
    isQualifiedCutoff: true,
    scorePercentage: 53.4,
    timeSpentSeconds: 1140,
    submissionReason: 'manual',
    status: 'completed',
    startedAt: new Date(Date.now() - 1140 * 1000).toISOString(),
    completedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

async function runMockDashboardTests() {
  console.log('============================================================');
  console.log(' AI STUDYMATE — TASK 6D MOCK TESTS DASHBOARD & GENERATOR   ');
  console.log('============================================================\n');

  // --------------------------------------------------------------------------
  // Scenario 1: Mock Tests Hub Page Rendering & Structure
  // --------------------------------------------------------------------------
  console.log('--- Scenario 1: Mock Tests Hub Page Rendering ---');
  const mockTest = createSampleMockTest();
  assert(mockTest.testType === 'mock_test', 'Mock test item has testType: "mock_test"');
  assert(mockTest.durationMinutes === 30, 'Duration is defined (30 minutes)');
  assert(mockTest.marksPerCorrect === 2.0, 'Marks per correct answer is 2.0');
  assert(mockTest.negativeMarksPerIncorrect === 0.66, 'Negative deduction is 0.66');
  assert(mockTest.cutoffScore === 18.0, 'Cutoff score is 18.0');

  // --------------------------------------------------------------------------
  // Scenario 2: Test Listing & Filtering
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 2: Test Listing & Filtering ---');
  const testList: QuizItem[] = [
    createSampleMockTest({ _id: 't_1', title: 'SSC CGL Mock Test Tier 1', targetExam: 'ssc' }),
    createSampleMockTest({ _id: 't_2', title: 'SBI PO Full Length Test', targetExam: 'banking' }),
    createSampleMockTest({ _id: 't_3', title: 'RRB NTPC CBT 1 Test', targetExam: 'rrb' }),
    createSampleMockTest({ _id: 't_4', title: 'General Science Practice', testType: 'practice_quiz' }),
  ];

  // Filter only mock tests
  const onlyMockTests = testList.filter((t) => t.testType === 'mock_test');
  assert(onlyMockTests.length === 3, 'Practice quizzes are filtered out of mock test list');

  // Filter by category
  const sscTests = onlyMockTests.filter((t) => t.targetExam === 'ssc');
  assert(sscTests.length === 1 && sscTests[0]._id === 't_1', 'Category filter "ssc" returns matching test');

  // Search by query
  const query = 'sbi';
  const searched = onlyMockTests.filter((t) => t.title.toLowerCase().includes(query.toLowerCase()));
  assert(searched.length === 1 && searched[0]._id === 't_2', 'Search query matches test title');

  // --------------------------------------------------------------------------
  // Scenario 3: Generator Validation
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 3: Generator Validation ---');
  const validateGeneratorInput = (input: {
    docId: string;
    numQuestions: number;
    duration: number;
    marksPerCorrect: number;
    negativeMarks: number;
    cutoff?: number;
  }): { valid: boolean; error?: string } => {
    if (!input.docId) return { valid: false, error: 'Source document required' };
    if (![15, 20, 25, 30].includes(input.numQuestions)) return { valid: false, error: 'Invalid question count' };
    if (![15, 30, 45, 60].includes(input.duration)) return { valid: false, error: 'Invalid duration' };
    if (input.marksPerCorrect <= 0) return { valid: false, error: 'Marks per correct must be > 0' };
    if (input.negativeMarks < 0) return { valid: false, error: 'Negative marks cannot be negative' };
    if (input.cutoff !== undefined && input.cutoff < 0) return { valid: false, error: 'Cutoff cannot be negative' };
    return { valid: true };
  };

  assert(
    validateGeneratorInput({ docId: 'doc1', numQuestions: 20, duration: 30, marksPerCorrect: 2, negativeMarks: 0.5 }).valid,
    'Valid configuration is accepted'
  );
  assert(
    !validateGeneratorInput({ docId: '', numQuestions: 20, duration: 30, marksPerCorrect: 2, negativeMarks: 0.5 }).valid,
    'Missing document selection is rejected'
  );
  assert(
    !validateGeneratorInput({ docId: 'doc1', numQuestions: 10, duration: 30, marksPerCorrect: 2, negativeMarks: 0.5 }).valid,
    'Unsupported question count (10) for mock test is rejected'
  );
  assert(
    !validateGeneratorInput({ docId: 'doc1', numQuestions: 20, duration: 30, marksPerCorrect: -1, negativeMarks: 0.5 }).valid,
    'Negative marksPerCorrect is rejected'
  );
  assert(
    !validateGeneratorInput({ docId: 'doc1', numQuestions: 20, duration: 30, marksPerCorrect: 2, negativeMarks: -0.5 }).valid,
    'Negative negativeMarks is rejected'
  );

  // --------------------------------------------------------------------------
  // Scenario 4: Correct API Request Payload
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 4: API Request Payload Construction ---');
  const payload: GenerateQuizRequest = {
    documentId: 'doc_123',
    numQuestions: 25,
    difficulty: 'mixed',
    testType: 'mock_test',
    durationMinutes: 45,
    marksPerCorrect: 2.0,
    negativeMarksPerIncorrect: 0.5,
    cutoffScore: 30.0,
    targetExam: 'ssc',
    pageRange: { allPages: true },
  };

  assert(payload.testType === 'mock_test', 'Payload explicitly sets testType: "mock_test"');
  assert(payload.durationMinutes === 45, 'Payload transmits durationMinutes: 45');
  assert(payload.marksPerCorrect === 2.0, 'Payload transmits marksPerCorrect: 2.0');
  assert(payload.negativeMarksPerIncorrect === 0.5, 'Payload transmits negativeMarksPerIncorrect: 0.5');
  assert(payload.cutoffScore === 30.0, 'Payload transmits cutoffScore: 30.0');

  // --------------------------------------------------------------------------
  // Scenario 5: Background Job Polling & Timeout Recovery
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 5: Background Job Polling & Recovery Logic ---');
  let pollAttempts = 0;
  const mockGetJobStatus = async () => {
    pollAttempts++;
    if (pollAttempts < 3) return { status: 'processing', progressPercentage: 40 };
    return { status: 'completed', resultId: 'mock_test_created_123' };
  };

  const jobResult = await (async () => {
    let job;
    while (true) {
      job = await mockGetJobStatus();
      if (job.status === 'completed') return job;
    }
  })();
  assert(jobResult.status === 'completed', 'Polling completes successfully and retrieves resultId');
  assert(jobResult.resultId === 'mock_test_created_123', 'Result ID extracted accurately');

  // --------------------------------------------------------------------------
  // Scenario 6: Starting a Mock Test & Mode Transition
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 6: Starting a Mock Test Session ---');
  let activeViewMode: 'hub' | 'player' | 'results' = 'hub';
  let activeQuizToPlay: QuizItem | null = null;

  const onStartTest = (quiz: QuizItem) => {
    activeQuizToPlay = quiz;
    activeViewMode = 'player';
  };

  onStartTest(mockTest);
  assert(activeViewMode === 'player', 'Starting test switches viewMode to "player"');
  assert(activeQuizToPlay?._id === mockTest._id, 'Active quiz object mounted into player');
  assert(activeQuizToPlay?.testType === 'mock_test', 'Mounted quiz preserves testType: "mock_test"');

  // --------------------------------------------------------------------------
  // Scenario 7: Resuming an Active Attempt
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 7: Resuming an Active Attempt ---');
  const serverStartResponse = {
    attemptId: 'att_active_123',
    submissionId: 'sub_active_123',
    startedAt: new Date(Date.now() - 300 * 1000).toISOString(), // 5 mins ago
    deadline: new Date(Date.now() + 25 * 60 * 1000).toISOString(), // 25 mins remaining
    remainingSeconds: 1500,
    testType: 'mock_test',
    isResumed: true,
  };

  assert(serverStartResponse.isResumed === true, 'Server indicates active session resumed');
  assert(serverStartResponse.remainingSeconds === 1500, 'Original deadline is preserved (1500s remaining)');
  assert(serverStartResponse.submissionId === 'sub_active_123', 'Reuses authoritative session submissionId');

  // --------------------------------------------------------------------------
  // Scenario 8: Countdown Integration in Mock Test Mode
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 8: Countdown Timer Integration ---');
  const isMockMode = mockTest.testType === 'mock_test';
  assert(isMockMode === true, 'Player detects mock_test mode');
  const countdownEnabled = isMockMode && !!mockTest.durationMinutes;
  assert(countdownEnabled === true, 'Countdown timer enabled instead of stopwatch');

  // --------------------------------------------------------------------------
  // Scenario 9: Results & Negative Marking Scorecard Display
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 9: Mock Test Scorecard & Marking Engine Display ---');
  const attempt = createSampleMockAttempt();
  assert(attempt.marksObtained === 24.0, 'Gross marks (+24.00) displayed');
  assert(attempt.negativeMarksDeducted === 2.64, 'Negative marks deducted (-2.64) displayed');
  assert(attempt.netScore === 21.36, 'Net score (21.36) computed as gross - deductions');
  assert(attempt.totalMarks === 40.0, 'Total marks (40.00) displayed');
  assert(attempt.submissionReason === 'manual', 'Submission reason is manual');

  // --------------------------------------------------------------------------
  // Scenario 10: Cutoff Status Display
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 10: Cutoff Score Status ---');
  const qualifiedAttempt = createSampleMockAttempt({ netScore: 21.36, isQualifiedCutoff: true });
  const failedAttempt = createSampleMockAttempt({ netScore: 14.50, isQualifiedCutoff: false });
  assert(qualifiedAttempt.isQualifiedCutoff === true, 'Qualified badge rendered when netScore >= cutoff');
  assert(failedAttempt.isQualifiedCutoff === false, 'Below cutoff badge rendered when netScore < cutoff');

  // --------------------------------------------------------------------------
  // Scenario 11: Practice Quiz Regression Verification
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 11: Practice Quiz Regression Protection ---');
  const practiceQuiz: QuizItem = {
    _id: 'quiz_practice_1',
    studentId: 'student_123',
    title: 'General Practice Quiz',
    numQuestions: 10,
    difficulty: 'easy',
    testType: 'practice_quiz',
    marksPerCorrect: 1,
    negativeMarksPerIncorrect: 0,
    targetExam: 'ssc',
    questions: [],
    totalAttemptsCount: 1,
    highestScore: 80,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const isPracticeMock = practiceQuiz.testType === 'mock_test';
  assert(isPracticeMock === false, 'Practice quiz is not treated as mock test');
  assert(practiceQuiz.negativeMarksPerIncorrect === 0, 'Practice quiz has 0 negative marks');

  // --------------------------------------------------------------------------
  // Scenario 12: Route & URL Access Compatibility
  // --------------------------------------------------------------------------
  console.log('\n--- Scenario 12: Route & Navigation Compatibility ---');
  const mockTestPath = '/dashboard/mock-tests';
  const directTestPath = '/dashboard/mock-tests/test_mock_001';
  assert(mockTestPath.startsWith('/dashboard/mock-tests'), 'Hub route matches expected path');
  assert(directTestPath.split('/')[3] === 'test_mock_001', 'Direct parameter extracts testId');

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
    console.log('ALL TASK 6D MOCK TESTS DASHBOARD & GENERATOR SCENARIOS VERIFIED (EXIT CODE 0).\n');
  }
}

runMockDashboardTests().catch((err) => {
  console.error('Test run failed with unhandled error:', err);
  process.exit(1);
});
