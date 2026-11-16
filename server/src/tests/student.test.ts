import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Quiz, QuizAttempt } from '../models/Quiz.js';
import { Server } from 'http';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

async function runStudentDashboardTests() {
  console.log('🧪 Starting Phase 4 Student Dashboard & Workspace Tests...\n');

  await connectDatabase();
  const app = createApp();

  const TEST_PORT = 5098;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const studentUrl = `http://127.0.0.1:${TEST_PORT}/api/student`;

  const testEmail = `student_dashboard_${Date.now()}@example.com`;
  const testPassword = 'Password123!@#';
  let authCookie = '';

  try {
    // -------------------------------------------------------------
    // Setup: Register and complete onboarding
    // -------------------------------------------------------------
    {
      const regRes = await fetch(`${authUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Pooja Sharma',
          email: testEmail,
          password: testPassword,
          preferredLanguage: 'English',
        }),
      });

      const rawCookie = regRes.headers.get('set-cookie');
      if (rawCookie) {
        authCookie = rawCookie.split(';')[0];
      }

      // Complete initial onboarding
      await fetch(`${authUrl}/onboarding`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: authCookie,
        },
        body: JSON.stringify({
          name: 'Pooja Sharma',
          preferredLanguage: 'English',
          targetExams: ['ssc', 'railway'],
          subjects: ['gen_studies', 'quant', 'reasoning'],
          dailyStudyGoal: 45,
        }),
      });
    }

    // -------------------------------------------------------------
    // Test 1: Reject unauthenticated GET /api/student/dashboard
    // -------------------------------------------------------------
    {
      const res = await fetch(`${studentUrl}/dashboard`, {
        method: 'GET',
      });

      const data: any = await res.json();
      const passed = res.status === 401 && data.success === false;

      results.push({
        scenario: '1. Reject unauthenticated access to /api/student/dashboard',
        passed,
        details: passed
          ? `Correctly rejected with HTTP 401: "${data.error.message}"`
          : `Failed: status=${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 2: Authenticated GET /api/student/dashboard returns real metrics
    // -------------------------------------------------------------
    {
      const res = await fetch(`${studentUrl}/dashboard`, {
        method: 'GET',
        headers: { Cookie: authCookie },
      });

      const data: any = await res.json();
      const d = data.data;

      const passed =
        res.status === 200 &&
        data.success === true &&
        d.student.name === 'Pooja Sharma' &&
        d.student.email === testEmail &&
        Array.isArray(d.student.targetExams) &&
        d.student.targetExams.includes('ssc') &&
        typeof d.statistics.documentsUploaded === 'number' &&
        typeof d.statistics.notesGenerated === 'number' &&
        typeof d.statistics.totalQuizzesAttempted === 'number' &&
        typeof d.todayProgress.goalMinutes === 'number' &&
        d.todayProgress.goalMinutes === 45 &&
        Array.isArray(d.weeklyActivity) &&
        d.weeklyActivity.length === 7 &&
        Array.isArray(d.recentActivities);

      results.push({
        scenario: '2. Authenticated GET /api/student/dashboard returns real metrics',
        passed,
        details: passed
          ? `Verified student=${d.student.name}, goal=${d.todayProgress.goalMinutes}m, docs=${d.statistics.documentsUploaded}, weeklyDays=${d.weeklyActivity.length}`
          : `Failed: status=${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 3: Authenticated GET /api/student/profile returns profile
    // -------------------------------------------------------------
    {
      const res = await fetch(`${studentUrl}/profile`, {
        method: 'GET',
        headers: { Cookie: authCookie },
      });

      const data: any = await res.json();
      const passed =
        res.status === 200 &&
        data.success === true &&
        data.data.student.email === testEmail &&
        !('password' in data.data.student);

      results.push({
        scenario: '3. Authenticated GET /api/student/profile returns profile safely',
        passed,
        details: passed
          ? `Retrieved profile for ${data.data.student.email} without password hash`
          : `Failed: status=${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 4: PATCH /api/student/profile updates fields in MongoDB
    // -------------------------------------------------------------
    {
      const updatePayload = {
        name: 'Pooja S. Sharma',
        preferredLanguage: 'English',
        targetExams: ['ssc', 'police', 'state-gov'],
        subjects: ['gen_studies', 'kannada', 'science'],
        dailyStudyGoal: 60,
      };

      const res = await fetch(`${studentUrl}/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: authCookie,
        },
        body: JSON.stringify(updatePayload),
      });

      const data: any = await res.json();

      // Verify directly from MongoDB
      const dbStudent = await Student.findOne({ email: testEmail });

      const passed =
        res.status === 200 &&
        data.success === true &&
        data.data.student.name === 'Pooja S. Sharma' &&
        data.data.student.preferredLanguage === 'English' &&
        dbStudent !== null &&
        dbStudent.name === 'Pooja S. Sharma' &&
        dbStudent.preferredLanguage === 'English' &&
        dbStudent.dailyStudyGoal === 60 &&
        dbStudent.targetExams.length === 3 &&
        dbStudent.targetExams.includes('police');

      results.push({
        scenario: '4. PATCH /api/student/profile persists updates to MongoDB',
        passed,
        details: passed
          ? `Updated MongoDB: name="${dbStudent?.name}", lang="${dbStudent?.preferredLanguage}", goal=${dbStudent?.dailyStudyGoal}m, exams=[${dbStudent?.targetExams.join(', ')}]`
          : `Failed: status=${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 5: PATCH /api/student/profile rejects invalid input
    // -------------------------------------------------------------
    {
      const res = await fetch(`${studentUrl}/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Cookie: authCookie,
        },
        body: JSON.stringify({
          dailyStudyGoal: 5, // below minimum 15 mins
          targetExams: [], // minimum 1 required
        }),
      });

      const data: any = await res.json();
      const passed = res.status === 400 && data.success === false;

      results.push({
        scenario: '5. PATCH /api/student/profile rejects invalid data with Zod errors',
        passed,
        details: passed
          ? `Correctly caught validation error: ${JSON.stringify(data.error.details)}`
          : `Failed: status=${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 6: Verify updated profile reflected in dashboard overview
    // -------------------------------------------------------------
    {
      const res = await fetch(`${studentUrl}/dashboard`, {
        method: 'GET',
        headers: { Cookie: authCookie },
      });

      const data: any = await res.json();
      const passed =
        res.status === 200 &&
        data.data.student.name === 'Pooja S. Sharma' &&
        data.data.student.preferredLanguage === 'English' &&
        data.data.todayProgress.goalMinutes === 60;

      results.push({
        scenario: '6. Dashboard overview reflects updated MongoDB profile',
        passed,
        details: passed
          ? `Verified dashboard has updated name: "${data.data.student.name}", new goal: ${data.data.todayProgress.goalMinutes}m`
          : `Failed: status=${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 7: Dashboard returns exact zero metrics for a student with no resources
    // -------------------------------------------------------------
    const testEmailB = `student_dashboard_b_${Date.now()}@example.com`;
    let authCookieB = '';
    try {
      const regResB = await fetch(`${authUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Rohan Verma',
          email: testEmailB,
          password: testPassword,
          preferredLanguage: 'English',
        }),
      });
      const rawCookieB = regResB.headers.get('set-cookie');
      if (rawCookieB) {
        authCookieB = rawCookieB.split(';')[0];
      }

      const emptyDashRes = await fetch(`${studentUrl}/dashboard`, {
        method: 'GET',
        headers: { Cookie: authCookie },
      });
      const emptyDashBody: any = await emptyDashRes.json();
      const emptyStats = emptyDashBody.data.statistics;

      const passedZero =
        emptyDashRes.status === 200 &&
        emptyStats.documentsUploaded === 0 &&
        emptyStats.notesGenerated === 0 &&
        emptyStats.summariesCreated === 0 &&
        emptyStats.totalQuizzesAttempted === 0 &&
        emptyStats.averageScorePercentage === 0 &&
        Array.isArray(emptyDashBody.data.recentActivities) &&
        emptyDashBody.data.recentActivities.length === 0;

      results.push({
        scenario: '7. Dashboard returns accurate zero counts for a student with no resources',
        passed: passedZero,
        details: `docs=${emptyStats.documentsUploaded}, notes=${emptyStats.notesGenerated}, summaries=${emptyStats.summariesCreated}, quizzes=${emptyStats.totalQuizzesAttempted}`,
      });

      // -------------------------------------------------------------
      // Test 8: Dashboard accurately counts existing Notes, Summaries, Documents & QuizAttempts via studentId
      // -------------------------------------------------------------
      const studentA = await Student.findOne({ email: testEmail });
      const studentB = await Student.findOne({ email: testEmailB });

      const docA1 = await DocumentModel.create({
        studentId: studentA!._id,
        originalFileName: 'StudentA_Polity.pdf',
        storedFileName: `doc_a1_${Date.now()}.pdf`,
        storagePath: 'uploads/documents/doc_a1.pdf',
        fileSize: 2048,
        pageCount: 4,
        extractedText: 'Constitutional Polity text for Student A.',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_a1_${Date.now()}`,
      });

      const docA2 = await DocumentModel.create({
        studentId: studentA!._id,
        originalFileName: 'StudentA_Economy.pdf',
        storedFileName: `doc_a2_${Date.now()}.pdf`,
        storagePath: 'uploads/documents/doc_a2.pdf',
        fileSize: 3072,
        pageCount: 6,
        extractedText: 'Macroeconomic policy text for Student A.',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_a2_${Date.now()}`,
      });

      // Create 2 Notes, 3 Summaries, 1 Quiz, and 2 QuizAttempts for Student A
      await Note.create([
        {
          studentId: studentA!._id,
          documentId: docA1._id,
          title: 'Student A Note 1: Fundamental Rights',
          noteType: 'detailed',
          content: 'Detailed note content on Fundamental Rights.',
          keyPoints: ['Article 14 to 18'],
          pageReferences: [1, 2],
        },
        {
          studentId: studentA!._id,
          documentId: docA2._id,
          title: 'Student A Note 2: Fiscal Policy',
          noteType: 'short',
          content: 'Short revision note on Fiscal Policy.',
          keyPoints: ['Repo rate'],
          pageReferences: [1],
        },
      ]);

      await Summary.create([
        {
          studentId: studentA!._id,
          documentId: docA1._id,
          title: 'Student A Summary 1',
          summaryType: 'short',
          content: 'Summary 1 content for Student A.',
          keyTakeaways: ['Takeaway 1'],
          pageReferences: [1],
        },
        {
          studentId: studentA!._id,
          documentId: docA1._id,
          title: 'Student A Summary 2',
          summaryType: 'detailed',
          content: 'Summary 2 content for Student A.',
          keyTakeaways: ['Takeaway 2'],
          pageReferences: [2],
        },
        {
          studentId: studentA!._id,
          documentId: docA2._id,
          title: 'Student A Summary 3',
          summaryType: 'revision',
          content: 'Summary 3 content for Student A.',
          keyTakeaways: ['Takeaway 3'],
          pageReferences: [1],
        },
      ]);

      const quizA = await Quiz.create({
        studentId: studentA!._id,
        documentId: docA1._id,
        title: 'Student A Polity Quiz',
        numQuestions: 5,
        difficulty: 'medium',
        questions: [
          {
            questionText: 'Which part deals with Fundamental Rights?',
            options: ['Part III', 'Part IV', 'Part II', 'Part V'],
            correctOptionIndex: 0,
            explanation: 'Part III deals with Fundamental Rights.',
            sourcePageNumber: 1,
            difficulty: 'easy',
          },
        ],
      });

      await QuizAttempt.create([
        {
          studentId: studentA!._id,
          quizId: quizA._id,
          documentId: docA1._id,
          answers: [{ questionIndex: 0, selectedOptionIndex: 0, isCorrect: true }],
          totalQuestions: 5,
          correctAnswers: 4,
          incorrectAnswers: 1,
          unansweredCount: 0,
          scorePercentage: 80,
          timeSpentSeconds: 600,
          status: 'completed',
        },
        {
          studentId: studentA!._id,
          quizId: quizA._id,
          documentId: docA1._id,
          answers: [{ questionIndex: 0, selectedOptionIndex: 0, isCorrect: true }],
          totalQuestions: 5,
          correctAnswers: 5,
          incorrectAnswers: 0,
          unansweredCount: 0,
          scorePercentage: 100,
          timeSpentSeconds: 600,
          status: 'completed',
        },
      ]);

      const dashResA = await fetch(`${studentUrl}/dashboard`, {
        method: 'GET',
        headers: { Cookie: authCookie },
      });
      const dashBodyA: any = await dashResA.json();
      const statsA = dashBodyA.data.statistics;
      const activitiesA: Array<{ type: string; title: string }> = dashBodyA.data.recentActivities;

      const hasNoteActivity = activitiesA.some(
        (a) => a.type === 'note_created' && a.title.includes('Student A Note')
      );
      const hasQuizActivity = activitiesA.some((a) => a.type === 'quiz_attempt');
      const hasDocActivity = activitiesA.some(
        (a) => a.type === 'document_uploaded' && a.title.includes('StudentA_')
      );

      const passedPopulatedA =
        dashResA.status === 200 &&
        statsA.documentsUploaded === 2 &&
        statsA.notesGenerated === 2 &&
        statsA.summariesCreated === 3 &&
        statsA.totalQuizzesAttempted === 2 &&
        statsA.averageScorePercentage === 90 &&
        dashBodyA.data.todayProgress.minutesSpent === 20 &&
        hasNoteActivity &&
        hasQuizActivity &&
        hasDocActivity;

      results.push({
        scenario: '8. Dashboard returns exact counts, average score, study minutes & recent activities for student with resources',
        passed: passedPopulatedA,
        details: `docs=${statsA.documentsUploaded}, notes=${statsA.notesGenerated}, summaries=${statsA.summariesCreated}, attempts=${statsA.totalQuizzesAttempted}, avg=${statsA.averageScorePercentage}%, minutes=${dashBodyA.data.todayProgress.minutesSpent}`,
      });

      // -------------------------------------------------------------
      // Test 9 & 10: Two students with separate resources & strict cross-student isolation
      // -------------------------------------------------------------
      const docB1 = await DocumentModel.create({
        studentId: studentB!._id,
        originalFileName: 'StudentB_Physics.pdf',
        storedFileName: `doc_b1_${Date.now()}.pdf`,
        storagePath: 'uploads/documents/doc_b1.pdf',
        fileSize: 1024,
        pageCount: 2,
        extractedText: 'Physics mechanics text for Student B.',
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_b1_${Date.now()}`,
      });

      await Note.create({
        studentId: studentB!._id,
        documentId: docB1._id,
        title: 'Student B Secret Note: Laws of Motion',
        noteType: 'short',
        content: 'Newton laws of motion note for Student B.',
        keyPoints: ['F = ma'],
        pageReferences: [1],
      });

      await Summary.create({
        studentId: studentB!._id,
        documentId: docB1._id,
        title: 'Student B Physics Summary',
        summaryType: 'short',
        content: 'Summary of mechanics for Student B.',
        keyTakeaways: ['Inertia'],
        pageReferences: [1],
      });

      await QuizAttempt.create({
        studentId: studentB!._id,
        quizId: quizA._id,
        documentId: docB1._id,
        answers: [{ questionIndex: 0, selectedOptionIndex: 1, isCorrect: false }],
        totalQuestions: 5,
        correctAnswers: 2,
        incorrectAnswers: 3,
        unansweredCount: 0,
        scorePercentage: 40,
        timeSpentSeconds: 300,
        status: 'completed',
      });

      const [recheckResA, dashResB] = await Promise.all([
        fetch(`${studentUrl}/dashboard`, { method: 'GET', headers: { Cookie: authCookie } }),
        fetch(`${studentUrl}/dashboard`, { method: 'GET', headers: { Cookie: authCookieB } }),
      ]);

      const recheckBodyA: any = await recheckResA.json();
      const dashBodyB: any = await dashResB.json();
      const recheckStatsA = recheckBodyA.data.statistics;
      const statsB = dashBodyB.data.statistics;

      const bothAccurate =
        recheckStatsA.documentsUploaded === 2 &&
        recheckStatsA.notesGenerated === 2 &&
        recheckStatsA.summariesCreated === 3 &&
        recheckStatsA.totalQuizzesAttempted === 2 &&
        recheckStatsA.averageScorePercentage === 90 &&
        statsB.documentsUploaded === 1 &&
        statsB.notesGenerated === 1 &&
        statsB.summariesCreated === 1 &&
        statsB.totalQuizzesAttempted === 1 &&
        statsB.averageScorePercentage === 40;

      results.push({
        scenario: '9. Two different students with separate resources receive distinct, accurate dashboard counts',
        passed: bothAccurate,
        details: `Student A (docs=${recheckStatsA.documentsUploaded}, notes=${recheckStatsA.notesGenerated}, summaries=${recheckStatsA.summariesCreated}, avg=${recheckStatsA.averageScorePercentage}%) vs Student B (docs=${statsB.documentsUploaded}, notes=${statsB.notesGenerated}, summaries=${statsB.summariesCreated}, avg=${statsB.averageScorePercentage}%)`,
      });

      const aLeakedB = recheckBodyA.data.recentActivities.some((act: any) =>
        act.title.includes('Student B') || act.title.includes('StudentB_')
      );
      const bLeakedA = dashBodyB.data.recentActivities.some((act: any) =>
        act.title.includes('Student A') || act.title.includes('StudentA_')
      );

      results.push({
        scenario: '10. Strict tenant isolation: one student cannot see another student’s resources in dashboard activities',
        passed: !aLeakedB && !bLeakedA,
        details: `Student A leaked B=${aLeakedB}, Student B leaked A=${bLeakedA}`,
      });

      // Clean up test resources
      await Promise.all([
        Note.deleteMany({ studentId: { $in: [studentA!._id, studentB!._id] } }),
        Summary.deleteMany({ studentId: { $in: [studentA!._id, studentB!._id] } }),
        QuizAttempt.deleteMany({ studentId: { $in: [studentA!._id, studentB!._id] } }),
        Quiz.deleteMany({ studentId: { $in: [studentA!._id, studentB!._id] } }),
        DocumentModel.deleteMany({ studentId: { $in: [studentA!._id, studentB!._id] } }),
      ]);
    } finally {
      await Student.deleteMany({ email: testEmailB });
    }
  } finally {
    await Student.deleteMany({ email: testEmail });
    server.close();
    await disconnectDatabase();
  }

  // Print Summary
  console.log('====================================================');
  console.log('         STUDENT DASHBOARD TEST RESULTS             ');
  console.log('====================================================');
  let allPassed = true;
  for (const r of results) {
    const symbol = r.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${symbol} | ${r.scenario}`);
    if (r.details) {
      console.log(`       ↳ ${r.details}`);
    }
    if (!r.passed) allPassed = false;
  }
  console.log('====================================================\n');

  if (!allPassed) {
    process.exit(1);
  }
}

runStudentDashboardTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
