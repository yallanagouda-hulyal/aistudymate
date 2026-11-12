import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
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
        preferredLanguage: 'Kannada',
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
        data.data.student.preferredLanguage === 'Kannada' &&
        dbStudent !== null &&
        dbStudent.name === 'Pooja S. Sharma' &&
        dbStudent.preferredLanguage === 'Kannada' &&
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
        data.data.student.preferredLanguage === 'Kannada' &&
        data.data.todayProgress.goalMinutes === 60;

      results.push({
        scenario: '6. Dashboard overview reflects updated MongoDB profile',
        passed,
        details: passed
          ? `Verified dashboard has updated name: "${data.data.student.name}", new goal: ${data.data.todayProgress.goalMinutes}m`
          : `Failed: status=${res.status}`,
      });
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
