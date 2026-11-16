import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Server } from 'http';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { Note, Summary, MindMap, Flashcard } from '../models/NoteAndSummary.js';
import { Quiz, QuizAttempt } from '../models/Quiz.js';
import { SchemaMigrationService } from '../services/schemaMigration.service.js';
import { generateToken } from '../utils/token.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

async function runSchemaSecurityTests(): Promise<void> {
  console.log('🧪 Starting Task 1K: Schema and Security Hardening Regression Suite...\n');

  await connectDatabase();
  const app = createApp();
  const TEST_PORT = 5119;
  const server: Server = app.listen(TEST_PORT);
  const baseUrl = `http://127.0.0.1:${TEST_PORT}/api`;

  const createdStudentIds: mongoose.Types.ObjectId[] = [];
  const createdQuizIds: mongoose.Types.ObjectId[] = [];
  const createdNoteIds: mongoose.Types.ObjectId[] = [];
  const createdSummaryIds: mongoose.Types.ObjectId[] = [];
  const createdMindMapIds: mongoose.Types.ObjectId[] = [];
  const createdFlashcardIds: mongoose.Types.ObjectId[] = [];

  try {
    const passwordPlain = 'Task1KSecurePass!99';
    const passwordHash = await bcrypt.hash(passwordPlain, 10);

    const studentA = await Student.create({
      name: 'Task 1K Student A',
      email: `task1k_a_${Date.now()}@example.com`,
      password: passwordHash,
      preferredLanguage: 'English',
      targetExams: ['ssc'],
      subjects: ['polity'],
      dailyStudyGoal: 60,
      onboardingCompleted: true,
    });
    createdStudentIds.push(studentA._id as mongoose.Types.ObjectId);

    const studentB = await Student.create({
      name: 'Task 1K Student B',
      email: `task1k_b_${Date.now()}@example.com`,
      password: passwordHash,
      preferredLanguage: 'English',
      targetExams: ['railway'],
      subjects: ['history'],
      dailyStudyGoal: 45,
      onboardingCompleted: true,
    });
    createdStudentIds.push(studentB._id as mongoose.Types.ObjectId);

    const tokenA = generateToken(String(studentA._id));
    const cookieA = `studymate_token=${tokenA}`;

    const tokenB = generateToken(String(studentB._id));
    const cookieB = `studymate_token=${tokenB}`;

    // =========================================================================
    // Scenario 1: Default Student query omits password hash (select: false)
    // =========================================================================
    {
      const defaultStudent = await Student.findById(studentA._id);
      const defaultByEmail = await Student.findOne({ email: studentA.email });
      const withPassword = await Student.findById(studentA._id).select('+password');
      const serialized = withPassword ? JSON.parse(JSON.stringify(withPassword.toJSON())) : null;

      const passed =
        !!defaultStudent &&
        defaultStudent.password === undefined &&
        !!defaultByEmail &&
        defaultByEmail.password === undefined &&
        !!withPassword &&
        typeof withPassword.password === 'string' &&
        withPassword.password.startsWith('$2') &&
        !!serialized &&
        serialized.password === undefined;

      results.push({
        scenario: '1. Default Student queries omit password hash (select: false) & toJSON strips password',
        passed,
        details: `findById.password=${String(defaultStudent?.password)}, +password loaded=${Boolean(withPassword?.password)}, toJSON.password=${String(serialized?.password)}`,
      });
    }

    // =========================================================================
    // Scenario 2: Registration, login, and password updates work with select: false
    // =========================================================================
    {
      const regEmail = `task1k_reg_${Date.now()}@example.com`;
      const regPass1 = 'InitialPass123!';
      const regPass2 = 'UpdatedPass456!';

      // 2a. Registration via POST /api/auth/register
      const regRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Task 1K Registered User',
          email: regEmail,
          password: regPass1,
          preferredLanguage: 'English',
        }),
      });
      const regBody: any = await regRes.json();
      const regStudent = await Student.findOne({ email: regEmail });
      if (regStudent) {
        createdStudentIds.push(regStudent._id as mongoose.Types.ObjectId);
      }

      // 2b. Login with initial password
      const loginOkRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail,
          password: regPass1,
        }),
      });
      const loginOkBody: any = await loginOkRes.json();

      // 2c. Update password on a default-queried Student document (where password was not selected)
      if (regStudent) {
        regStudent.password = await bcrypt.hash(regPass2, 10);
        await regStudent.save();
      }

      // 2d. Old password must fail (401), new password must succeed (200), default query still omits password
      const oldLoginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail, password: regPass1 }),
      });
      const newLoginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: regEmail, password: regPass2 }),
      });
      const newLoginBody: any = await newLoginRes.json();
      const reloadedDefault = await Student.findOne({ email: regEmail });

      const passed =
        regRes.status === 201 &&
        !('password' in (regBody?.data?.student || {})) &&
        !!regStudent &&
        loginOkRes.status === 200 &&
        !('password' in (loginOkBody?.data?.student || {})) &&
        oldLoginRes.status === 401 &&
        newLoginRes.status === 200 &&
        !('password' in (newLoginBody?.data?.student || {})) &&
        !!reloadedDefault &&
        reloadedDefault.password === undefined;

      results.push({
        scenario: '2. Registration, login (+password), and password updates work cleanly with select: false',
        passed,
        details: `reg=${regRes.status}, login1=${loginOkRes.status}, oldPass=${oldLoginRes.status}, newPass=${newLoginRes.status}, reloaded.password=${String(reloadedDefault?.password)}`,
      });
    }

    // =========================================================================
    // Scenario 3: Auth middleware & profile endpoints never load or expose password
    // =========================================================================
    {
      const meRes = await fetch(`${baseUrl}/auth/me`, {
        headers: { Cookie: cookieA },
      });
      const meBody: any = await meRes.json();

      const profileRes = await fetch(`${baseUrl}/student/profile`, {
        headers: { Cookie: cookieA },
      });
      const profileBody: any = await profileRes.json();

      const patchRes = await fetch(`${baseUrl}/student/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({ dailyStudyGoal: 90 }),
      });
      const patchBody: any = await patchRes.json();

      // Exact query executed by authenticateStudent middleware
      const middlewareStudent = await Student.findById(String(studentA._id));

      const passed =
        meRes.status === 200 &&
        !('password' in (meBody?.data?.student || {})) &&
        profileRes.status === 200 &&
        !('password' in (profileBody?.data?.student || {})) &&
        patchRes.status === 200 &&
        !('password' in (patchBody?.data?.student || {})) &&
        !!middlewareStudent &&
        middlewareStudent.password === undefined;

      results.push({
        scenario: '3. Authenticated requests & profile endpoints never load or return password hash',
        passed,
        details: `me=${meRes.status}, profile=${profileRes.status}, patch=${patchRes.status}, req.student.password=${String(middlewareStudent?.password)}`,
      });
    }

    // =========================================================================
    // Scenario 4: Atomic parallel quiz submissions preserve totalAttemptsCount & highestScore
    // =========================================================================
    const quizA = await Quiz.create({
      studentId: studentA._id,
      title: 'Atomic Concurrency Verification Quiz',
      numQuestions: 5,
      difficulty: 'medium',
      targetExam: 'ssc',
      questions: [
        {
          questionId: 'q1',
          questionText: 'Question 1?',
          options: ['A', 'B', 'C', 'D'],
          correctOptionIndex: 0,
          explanation: 'Exp 1',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
        {
          questionId: 'q2',
          questionText: 'Question 2?',
          options: ['A', 'B', 'C', 'D'],
          correctOptionIndex: 1,
          explanation: 'Exp 2',
          sourcePageNumber: 1,
          difficulty: 'easy',
        },
        {
          questionId: 'q3',
          questionText: 'Question 3?',
          options: ['A', 'B', 'C', 'D'],
          correctOptionIndex: 2,
          explanation: 'Exp 3',
          sourcePageNumber: 2,
          difficulty: 'medium',
        },
        {
          questionId: 'q4',
          questionText: 'Question 4?',
          options: ['A', 'B', 'C', 'D'],
          correctOptionIndex: 3,
          explanation: 'Exp 4',
          sourcePageNumber: 2,
          difficulty: 'medium',
        },
        {
          questionId: 'q5',
          questionText: 'Question 5?',
          options: ['A', 'B', 'C', 'D'],
          correctOptionIndex: 0,
          explanation: 'Exp 5',
          sourcePageNumber: 3,
          difficulty: 'hard',
        },
      ],
      totalAttemptsCount: 0,
      highestScore: 0,
    });
    createdQuizIds.push(quizA._id as mongoose.Types.ObjectId);

    {
      // Helper to build a payload with N correct answers out of 5 (0..5 -> 0%, 20%, 40%, 60%, 80%, 100%)
      const buildAnswersForCorrectCount = (numCorrect: number) =>
        quizA.questions.map((q, idx) => ({
          questionIndex: idx,
          selectedOptionIndex:
            idx < numCorrect ? q.correctOptionIndex : (q.correctOptionIndex + 1) % 4,
        }));

      // 8 distinct concurrent submissions with scores: 20%, 40%, 100%, 60%, 80%, 0%, 40%, 20%
      // Notice 100% is in the middle while lower scores (0%, 20%, 40%) run concurrently!
      const correctCounts = [1, 2, 5, 3, 4, 0, 2, 1];

      const parallelResponses = await Promise.all(
        correctCounts.map((count, index) =>
          fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookieA },
            body: JSON.stringify({
              submissionId: `parallel-attempt-${index + 1}`,
              answers: buildAnswersForCorrectCount(count),
              timeSpentSeconds: 30 + index,
            }),
          })
        )
      );

      const allStatuses200 = parallelResponses.every((r) => r.status === 200);
      const updatedQuiz = await Quiz.findById(quizA._id);
      const attemptDocsCount = await QuizAttempt.countDocuments({
        quizId: quizA._id,
        studentId: studentA._id,
      });

      const passed =
        allStatuses200 &&
        attemptDocsCount === 8 &&
        updatedQuiz?.totalAttemptsCount === 8 &&
        updatedQuiz?.highestScore === 100;

      results.push({
        scenario: '4. Parallel quiz submissions atomically increment totalAttemptsCount (8) & preserve highestScore (100)',
        passed,
        details: `all200=${allStatuses200}, attemptsInDb=${attemptDocsCount}, totalAttemptsCount=${updatedQuiz?.totalAttemptsCount}, highestScore=${updatedQuiz?.highestScore}`,
      });
    }

    // =========================================================================
    // Scenario 5: Lower score submission increments count without lowering highestScore
    // =========================================================================
    {
      const lowScoreRes = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          submissionId: 'sequential-low-score-attempt-9',
          answers: [{ questionIndex: 0, selectedOptionIndex: 0 }], // 1/5 = 20%
          timeSpentSeconds: 15,
        }),
      });

      const updatedQuiz = await Quiz.findById(quizA._id);

      const passed =
        lowScoreRes.status === 200 &&
        updatedQuiz?.totalAttemptsCount === 9 &&
        updatedQuiz?.highestScore === 100;

      results.push({
        scenario: '5. Subsequent lower score (20%) increments totalAttemptsCount (9) while keeping highestScore (100)',
        passed,
        details: `status=${lowScoreRes.status}, totalAttemptsCount=${updatedQuiz?.totalAttemptsCount}, highestScore=${updatedQuiz?.highestScore}`,
      });
    }

    // =========================================================================
    // Scenario 6: Comprehensive duplicate submission & idempotency verification
    // =========================================================================
    {
      const standardAnswers = [
        { questionIndex: 0, selectedOptionIndex: 0 },
        { questionIndex: 1, selectedOptionIndex: 1 },
        { questionIndex: 2, selectedOptionIndex: 2 },
      ]; // 3/5 = 60%
      const standardDuration = 47;

      // 6a: Submit attempt with submissionId "attempt-001"
      const res001First = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          submissionId: 'attempt-001',
          answers: standardAnswers,
          timeSpentSeconds: standardDuration,
        }),
      });
      const body001First: any = await res001First.json();
      const attempt001Id = body001First?.data?.attempt?._id;

      // 6b: Submit the exact same request again with submissionId "attempt-001"
      const res001Second = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          submissionId: 'attempt-001',
          answers: standardAnswers,
          timeSpentSeconds: standardDuration,
        }),
      });
      const body001Second: any = await res001Second.json();
      const attempt001SecondId = body001Second?.data?.attempt?._id;

      const quizAfter001 = await Quiz.findById(quizA._id);
      const attemptsCountAfter001 = await QuizAttempt.countDocuments({ quizId: quizA._id });

      // 6c: Submit the exact same answers and duration with new submissionId "attempt-002"
      const res002 = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          submissionId: 'attempt-002',
          answers: standardAnswers,
          timeSpentSeconds: standardDuration,
        }),
      });
      const body002: any = await res002.json();
      const attempt002Id = body002?.data?.attempt?._id;

      const quizAfter002 = await Quiz.findById(quizA._id);
      const attemptsCountAfter002 = await QuizAttempt.countDocuments({ quizId: quizA._id });

      // 6d: Verify concurrent requests using the same submissionId do not create duplicates
      const concurrentResponses = await Promise.all(
        [1, 2, 3, 4, 5].map(() =>
          fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookieA },
            body: JSON.stringify({
              submissionId: 'concurrent-attempt-dup',
              answers: standardAnswers,
              timeSpentSeconds: standardDuration,
            }),
          })
        )
      );

      const concurrentBodies: any[] = await Promise.all(concurrentResponses.map((r) => r.json()));
      const allConcurrent200 = concurrentResponses.every((r) => r.status === 200);
      const firstConcurId = concurrentBodies[0]?.data?.attempt?._id;
      const allSameConcurrentId = concurrentBodies.every(
        (b) => b?.data?.attempt?._id && b.data.attempt._id === firstConcurId
      );

      const quizAfterConcurrent = await Quiz.findById(quizA._id);
      const attemptsCountAfterConcurrent = await QuizAttempt.countDocuments({ quizId: quizA._id });

      // 6e: Verify requests with different submissionIds create legitimate new attempts with identical answers & duration
      const res003 = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          submissionId: 'attempt-003-retake',
          answers: standardAnswers,
          timeSpentSeconds: standardDuration,
        }),
      });
      const body003: any = await res003.json();
      const attempt003Id = body003?.data?.attempt?._id;

      const quizAfter003 = await Quiz.findById(quizA._id);
      const attemptsCountAfter003 = await QuizAttempt.countDocuments({ quizId: quizA._id });

      // 6f: Inspect fingerprint fallback when submissionId is missing (submitting identical logical attempt twice)
      const resFp1 = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          answers: standardAnswers,
          timeSpentSeconds: 99,
        }),
      });
      const bodyFp1: any = await resFp1.json();
      const fp1Id = bodyFp1?.data?.attempt?._id;

      const resFp2 = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          answers: standardAnswers,
          timeSpentSeconds: 99,
        }),
      });
      const bodyFp2: any = await resFp2.json();
      const fp2Id = bodyFp2?.data?.attempt?._id;

      const quizAfterFp = await Quiz.findById(quizA._id);
      const attemptsCountAfterFp = await QuizAttempt.countDocuments({ quizId: quizA._id });

      // 6g: Duplicate questionIndex in answers rejected
      const dupIndexRes = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          answers: [
            { questionIndex: 0, selectedOptionIndex: 0 },
            { questionIndex: 0, selectedOptionIndex: 0 },
          ],
        }),
      });

      // 6h: Out-of-bounds questionIndex rejected
      const oobRes = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          answers: [{ questionIndex: 10, selectedOptionIndex: 0 }],
        }),
      });

      // 6i: Non-owner Student B submission rejected
      const unauthorizedRes = await fetch(`${baseUrl}/ai/quizzes/${quizA._id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieB },
        body: JSON.stringify({
          answers: [{ questionIndex: 0, selectedOptionIndex: 0 }],
        }),
      });

      // Tracking the counts:
      // Start: totalAttemptsCount was 9 (from Scenario 4 [8] + Scenario 5 [1] = 9)
      // 6a/6b ("attempt-001" submitted twice): counter increments ONCE to 10. attempts in DB = 10.
      // 6c ("attempt-002" with same answers/duration): counter increments to 11. attempts in DB = 11.
      // 6d (5 concurrent "concurrent-attempt-dup"): counter increments ONCE to 12. attempts in DB = 12.
      // 6e ("attempt-003-retake" with same answers/duration): counter increments to 13. attempts in DB = 13.
      // 6f (missing submissionId, submitted twice): counter increments ONCE to 14. attempts in DB = 14.
      // 6g, 6h, 6i (invalid submissions): rejected, counter remains 14.

      const isAttempt001Deduped =
        res001First.status === 200 &&
        res001Second.status === 200 &&
        Boolean(attempt001Id) &&
        attempt001Id === attempt001SecondId &&
        attemptsCountAfter001 === 10 &&
        quizAfter001?.totalAttemptsCount === 10;

      const isAttempt002Separate =
        res002.status === 200 &&
        Boolean(attempt002Id) &&
        attempt002Id !== attempt001Id &&
        attemptsCountAfter002 === 11 &&
        quizAfter002?.totalAttemptsCount === 11 &&
        quizAfter002?.highestScore === 100;

      const isConcurrentDeduped =
        allConcurrent200 &&
        allSameConcurrentId &&
        attemptsCountAfterConcurrent === 12 &&
        quizAfterConcurrent?.totalAttemptsCount === 12;

      const isAttempt003LegitimateRetake =
        res003.status === 200 &&
        Boolean(attempt003Id) &&
        attempt003Id !== attempt002Id &&
        attempt003Id !== attempt001Id &&
        attemptsCountAfter003 === 13 &&
        quizAfter003?.totalAttemptsCount === 13 &&
        quizAfter003?.highestScore === 100;

      const isFpFallbackDeduped =
        resFp1.status === 200 &&
        resFp2.status === 200 &&
        Boolean(fp1Id) &&
        fp1Id === fp2Id &&
        attemptsCountAfterFp === 14 &&
        quizAfterFp?.totalAttemptsCount === 14 &&
        quizAfterFp?.highestScore === 100;

      const isValidationPreserved =
        dupIndexRes.status === 400 &&
        oobRes.status === 400 &&
        unauthorizedRes.status === 404;

      const passed =
        isAttempt001Deduped &&
        isAttempt002Separate &&
        isConcurrentDeduped &&
        isAttempt003LegitimateRetake &&
        isFpFallbackDeduped &&
        isValidationPreserved;

      results.push({
        scenario: '6. Duplicate quiz submission protection (submissionId idempotency, concurrency, retakes & fingerprint fallback)',
        passed,
        details: `001Dedup=${isAttempt001Deduped}, 002New=${isAttempt002Separate}, concurrentDedup=${isConcurrentDeduped}, retake003=${isAttempt003LegitimateRetake}, fpDedup=${isFpFallbackDeduped}, validCheck=${isValidationPreserved}`,
      });
    }

    // =========================================================================
    // Scenario 7: MindMap and Flashcard enforce canonical studentId in BSON & support userId alias
    // =========================================================================
    {
      const mindMap = await MindMap.create({
        studentId: studentA._id,
        title: 'Indian Constitution MindMap',
        examCode: 'ssc',
        nodes: [{ id: 'n1', label: 'Preamble' }],
        edges: [],
      });
      createdMindMapIds.push(mindMap._id as mongoose.Types.ObjectId);

      const flashcard = await Flashcard.create({
        studentId: studentA._id,
        deckName: 'Polity Articles',
        frontQuestion: 'Article 14 deals with?',
        backAnswer: 'Equality before law',
      });
      createdFlashcardIds.push(flashcard._id as mongoose.Types.ObjectId);

      const rawMindMap = await MindMap.collection.findOne({ _id: mindMap._id });
      const rawFlashcard = await Flashcard.collection.findOne({ _id: flashcard._id });

      // Missing studentId validation check
      let missingOwnerRejected = false;
      try {
        await MindMap.validate({ title: 'Orphan MindMap', nodes: [], edges: [] });
      } catch {
        missingOwnerRejected = true;
      }

      const passed =
        !!rawMindMap &&
        String(rawMindMap.studentId) === String(studentA._id) &&
        rawMindMap.userId === undefined &&
        String(mindMap.userId) === String(studentA._id) &&
        !!rawFlashcard &&
        String(rawFlashcard.studentId) === String(studentA._id) &&
        rawFlashcard.userId === undefined &&
        String(flashcard.userId) === String(studentA._id) &&
        missingOwnerRejected;

      results.push({
        scenario: '7. MindMap and Flashcard store physical studentId in BSON, expose userId alias, and reject missing studentId',
        passed,
        details: `mindMap.studentId=${String(rawMindMap?.studentId)}, raw.userId=${String(rawMindMap?.userId)}, missingRejected=${missingOwnerRejected}`,
      });
    }

    // =========================================================================
    // Scenario 8: Legacy MindMap/Flashcard userId -> studentId migration (dryRun + idempotent)
    // =========================================================================
    {
      const legacyMindMapId = new mongoose.Types.ObjectId();
      const legacyFlashcardId = new mongoose.Types.ObjectId();
      createdMindMapIds.push(legacyMindMapId);
      createdFlashcardIds.push(legacyFlashcardId);

      await MindMap.collection.insertOne({
        _id: legacyMindMapId,
        userId: studentA._id,
        title: 'Legacy Prototype MindMap',
        examCode: 'ssc',
        language: 'en',
        nodes: [{ id: '1', label: 'Root' }],
        edges: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await Flashcard.collection.insertOne({
        _id: legacyFlashcardId,
        userId: studentA._id,
        deckName: 'Legacy Prototype Deck',
        frontQuestion: 'Legacy Q',
        backAnswer: 'Legacy A',
        language: 'en',
        difficulty: 'medium',
        intervalDays: 1,
        easeFactor: 2.5,
        reviewCount: 0,
        nextReviewDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const filterIds = [legacyMindMapId, legacyFlashcardId];

      // 8a. Dry-run does not modify database
      const dryRunRes = await SchemaMigrationService.migrateLegacyOwnershipFields({
        dryRun: true,
        filterIds,
      });
      const rawBefore = await MindMap.collection.findOne({ _id: legacyMindMapId });
      const dryRunUntouched =
        dryRunRes.mindMapsMigrated === 1 &&
        dryRunRes.flashcardsMigrated === 1 &&
        rawBefore?.studentId === undefined &&
        String(rawBefore?.userId) === String(studentA._id);

      // 8b. Live migration converts userId -> studentId and unsets physical userId
      const liveRes = await SchemaMigrationService.migrateLegacyOwnershipFields({
        dryRun: false,
        filterIds,
      });
      const rawMindMapAfter = await MindMap.collection.findOne({ _id: legacyMindMapId });
      const rawFlashcardAfter = await Flashcard.collection.findOne({ _id: legacyFlashcardId });

      // 8c. Second run is idempotent
      const secondRes = await SchemaMigrationService.migrateLegacyOwnershipFields({
        dryRun: false,
        filterIds,
      });

      const passed =
        dryRunUntouched &&
        liveRes.mindMapsMigrated === 1 &&
        liveRes.flashcardsMigrated === 1 &&
        String(rawMindMapAfter?.studentId) === String(studentA._id) &&
        rawMindMapAfter?.userId === undefined &&
        String(rawFlashcardAfter?.studentId) === String(studentA._id) &&
        rawFlashcardAfter?.userId === undefined &&
        secondRes.mindMapsMigrated === 0 &&
        secondRes.flashcardsMigrated === 0 &&
        secondRes.mindMapsAlreadyCanonical === 1 &&
        secondRes.flashcardsAlreadyCanonical === 1;

      results.push({
        scenario: '8. Legacy userId -> studentId migration supports dry-run, migrates cleanly, and is idempotent',
        passed,
        details: `dryRunUntouched=${dryRunUntouched}, liveMigrated=${liveRes.mindMapsMigrated + liveRes.flashcardsMigrated}, secondRunMigrated=${secondRes.mindMapsMigrated + secondRes.flashcardsMigrated}`,
      });
    }

    // =========================================================================
    // Scenario 9: English-only validation rejects 'Kannada' and 'kn' in API & Mongoose
    // =========================================================================
    {
      // 9a. API Validator checks
      const regKnRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Kannada Reject Test',
          email: `kn_reject_${Date.now()}@example.com`,
          password: passwordPlain,
          preferredLanguage: 'Kannada',
        }),
      });

      const onboardKnRes = await fetch(`${baseUrl}/auth/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          name: 'Task 1K Student A',
          preferredLanguage: 'Kannada',
          targetExams: ['ssc'],
          subjects: ['polity'],
          dailyStudyGoal: 60,
        }),
      });

      const patchKnRes = await fetch(`${baseUrl}/student/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          preferredLanguage: 'Kannada',
        }),
      });

      // 9b. Mongoose schema enum checks
      const checkMongooseRejects = async (fn: () => Promise<unknown>): Promise<boolean> => {
        try {
          await fn();
          return false;
        } catch {
          return true;
        }
      };

      const studentKnRejected = await checkMongooseRejects(() =>
        Student.validate({
          name: 'Test',
          email: 't@example.com',
          password: 'hashedpassword123',
          preferredLanguage: 'Kannada',
        })
      );
      const noteKnRejected = await checkMongooseRejects(() =>
        Note.validate({
          studentId: studentA._id,
          title: 'Note',
          content: 'Valid note content',
          language: 'kn',
        })
      );
      const summaryKnRejected = await checkMongooseRejects(() =>
        Summary.validate({
          studentId: studentA._id,
          title: 'Summary',
          content: 'Valid summary content',
          language: 'kn',
        })
      );
      const mindMapKnRejected = await checkMongooseRejects(() =>
        MindMap.validate({
          studentId: studentA._id,
          title: 'MindMap',
          language: 'kn',
          nodes: [],
          edges: [],
        })
      );
      const flashcardKnRejected = await checkMongooseRejects(() =>
        Flashcard.validate({
          studentId: studentA._id,
          deckName: 'Deck',
          frontQuestion: 'Q',
          backAnswer: 'A',
          language: 'kn',
        })
      );

      const passed =
        regKnRes.status === 400 &&
        onboardKnRes.status === 400 &&
        patchKnRes.status === 400 &&
        studentKnRejected &&
        noteKnRejected &&
        summaryKnRejected &&
        mindMapKnRejected &&
        flashcardKnRejected;

      results.push({
        scenario: "9. Validators and Mongoose schemas enforce English-only ('English' / 'en') and reject 'Kannada' / 'kn'",
        passed,
        details: `API(reg=${regKnRes.status}, onboard=${onboardKnRes.status}, patch=${patchKnRes.status}), MongooseRejected=${studentKnRejected && noteKnRejected && summaryKnRejected && mindMapKnRejected && flashcardKnRejected}`,
      });
    }

    // =========================================================================
    // Scenario 10: Legacy language migration changes metadata only & never mislabels Kannada content
    // =========================================================================
    {
      const englishContentLegacyNoteId = new mongoose.Types.ObjectId();
      const englishContentLegacySummaryId = new mongoose.Types.ObjectId();
      const kannadaScriptLegacyNoteId = new mongoose.Types.ObjectId();
      createdNoteIds.push(englishContentLegacyNoteId, kannadaScriptLegacyNoteId);
      createdSummaryIds.push(englishContentLegacySummaryId);

      // 10a. Student with legacy preferredLanguage='Kannada', English-content Note/Summary with language='kn',
      // and a Note whose actual generated content is in Kannada script (must NOT be mislabeled as 'en')
      await Student.collection.updateOne(
        { _id: studentB._id },
        { $set: { preferredLanguage: 'Kannada' } }
      );
      await Note.collection.insertOne({
        _id: englishContentLegacyNoteId,
        studentId: studentB._id,
        title: 'Legacy Metadata English Note',
        noteType: 'detailed',
        examCode: 'ssc',
        language: 'kn',
        content: 'Preserved English study note content across language metadata normalization.',
        keyPoints: ['Point 1'],
        definitions: [],
        formulas: [],
        pageReferences: [1],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await Summary.collection.insertOne({
        _id: englishContentLegacySummaryId,
        studentId: studentB._id,
        title: 'Legacy Metadata English Summary',
        summaryType: 'short',
        examCode: 'ssc',
        language: 'kn',
        content: 'Preserved English summary content across language metadata normalization.',
        keyTakeaways: ['Takeaway 1'],
        pageReferences: [1],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await Note.collection.insertOne({
        _id: kannadaScriptLegacyNoteId,
        studentId: studentB._id,
        title: 'ಭಾರತದ ಸಂವಿಧಾನ (Kannada Script Note)',
        noteType: 'detailed',
        examCode: 'kpsc',
        language: 'kn',
        content: 'ಭಾರತದ ಸಂವಿಧಾನದ ಮೂಲಭೂತ ಹಕ್ಕುಗಳ ಕುರಿತಾದ ನೋಟ್ಸ್.',
        keyPoints: ['ಮೂಲಭೂತ ಹಕ್ಕುಗಳು'],
        definitions: [],
        formulas: [],
        pageReferences: [1],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const dryLangRes = await SchemaMigrationService.migrateLegacyLanguageFields({
        dryRun: true,
        studentIds: [studentB._id as mongoose.Types.ObjectId],
      });

      const liveLangRes = await SchemaMigrationService.migrateLegacyLanguageFields({
        dryRun: false,
        studentIds: [studentB._id as mongoose.Types.ObjectId],
      });

      const secondLangRes = await SchemaMigrationService.migrateLegacyLanguageFields({
        dryRun: false,
        studentIds: [studentB._id as mongoose.Types.ObjectId],
      });

      const migratedStudent = await Student.findById(studentB._id);
      const migratedEnglishNote = await Note.findById(englishContentLegacyNoteId);
      const migratedEnglishSummary = await Summary.findById(englishContentLegacySummaryId);
      const rawKannadaScriptNote = await Note.collection.findOne({ _id: kannadaScriptLegacyNoteId });

      const passed =
        dryLangRes.studentsMigrated === 1 &&
        dryLangRes.notesMigrated === 1 &&
        dryLangRes.summariesMigrated === 1 &&
        dryLangRes.skippedNonEnglishContent === 1 &&
        liveLangRes.studentsMigrated === 1 &&
        liveLangRes.notesMigrated === 1 &&
        liveLangRes.summariesMigrated === 1 &&
        liveLangRes.skippedNonEnglishContent === 1 &&
        migratedStudent?.preferredLanguage === 'English' &&
        migratedEnglishNote?.language === 'en' &&
        migratedEnglishNote?.content ===
          'Preserved English study note content across language metadata normalization.' &&
        migratedEnglishSummary?.language === 'en' &&
        migratedEnglishSummary?.content ===
          'Preserved English summary content across language metadata normalization.' &&
        rawKannadaScriptNote?.language === 'kn' &&
        secondLangRes.studentsMigrated === 0 &&
        secondLangRes.notesMigrated === 0 &&
        secondLangRes.summariesMigrated === 0 &&
        secondLangRes.skippedNonEnglishContent === 1;

      results.push({
        scenario: '10. Legacy language migration updates metadata only, skips Kannada-script content without mislabeling, and is idempotent',
        passed,
        details: `englishMigrated=${liveLangRes.notesMigrated + liveLangRes.summariesMigrated}, skippedKannadaScript=${liveLangRes.skippedNonEnglishContent}, kannadaNoteLang=${String(rawKannadaScriptNote?.language)}, repeatMigrated=${secondLangRes.notesMigrated}`,
      });
    }
  } catch (err: unknown) {
    console.error('❌ Unexpected error in Task 1K test suite:', err);
    results.push({
      scenario: 'Unexpected Test Suite Exception',
      passed: false,
      details: err instanceof Error ? err.message : String(err),
    });
  } finally {
    // Clean up test data
    if (createdQuizIds.length > 0) {
      await QuizAttempt.deleteMany({ quizId: { $in: createdQuizIds } });
      await Quiz.deleteMany({ _id: { $in: createdQuizIds } });
    }
    if (createdNoteIds.length > 0) {
      await Note.deleteMany({ _id: { $in: createdNoteIds } });
    }
    if (createdSummaryIds.length > 0) {
      await Summary.deleteMany({ _id: { $in: createdSummaryIds } });
    }
    if (createdMindMapIds.length > 0) {
      await MindMap.deleteMany({ _id: { $in: createdMindMapIds } });
    }
    if (createdFlashcardIds.length > 0) {
      await Flashcard.deleteMany({ _id: { $in: createdFlashcardIds } });
    }
    if (createdStudentIds.length > 0) {
      await Student.deleteMany({ _id: { $in: createdStudentIds } });
    }

    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log('\n======================================================');
  console.log('   TASK 1K: SCHEMA & SECURITY HARDENING TEST REPORT   ');
  console.log('======================================================');
  for (const r of results) {
    console.log(`${r.passed ? '✅' : '❌'} ${r.scenario}`);
    if (r.details) {
      console.log(`   └─ ${r.details}`);
    }
  }
  const passedCount = results.filter((r) => r.passed).length;
  console.log('------------------------------------------------------');
  console.log(`Results: ${passedCount}/${results.length} scenarios passed.`);
  console.log('======================================================\n');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runSchemaSecurityTests();
