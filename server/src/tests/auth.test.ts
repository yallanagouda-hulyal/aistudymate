import mongoose from 'mongoose';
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

async function runAuthTests() {
  console.log('🧪 Starting Phase 3 Backend Authentication & Student Profile Tests...\n');

  await connectDatabase();
  const app = createApp();

  const TEST_PORT = 5099;
  const server: Server = app.listen(TEST_PORT);
  const baseUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;

  // Clean test accounts before starting
  await Student.deleteMany({ email: /test.*@example\.com/ });

  const testEmail = `test_${Date.now()}@example.com`;
  const testPassword = 'StrongPassword123!';
  let authCookie = '';

  try {
    // -------------------------------------------------------------
    // Test 1: Register a new student
    // -------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Ramesh Patil',
          email: testEmail,
          password: testPassword,
          preferredLanguage: 'Kannada',
        }),
      });

      const data: any = await res.json();
      const rawCookie = res.headers.get('set-cookie');
      if (rawCookie) {
        authCookie = rawCookie.split(';')[0];
      }

      const passed =
        res.status === 201 &&
        data.success === true &&
        data.data.student.email === testEmail &&
        data.data.student.onboardingCompleted === false &&
        !('password' in data.data.student) &&
        authCookie.includes('studymate_token=');

      results.push({
        scenario: '1. Register a new student',
        passed,
        details: passed
          ? `Created student ${data.data.student.name} (${data.data.student.email}) with HttpOnly cookie`
          : `Status: ${res.status}, body: ${JSON.stringify(data)}`,
      });
    }

    // -------------------------------------------------------------
    // Test 2: Reject duplicate email
    // -------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Ramesh Patil Duplicate',
          email: testEmail,
          password: 'AnotherPassword456',
          preferredLanguage: 'English',
        }),
      });

      const data: any = await res.json();
      const passed = res.status === 409 && data.success === false && data.error.statusCode === 409;

      results.push({
        scenario: '2. Reject duplicate email',
        passed,
        details: passed
          ? `Correctly returned HTTP 409 Conflict: "${data.error.message}"`
          : `Failed: Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 3: Reject invalid registration data
    // -------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'A', // too short
          email: 'not-an-email',
          password: '123', // too short
        }),
      });

      const data: any = await res.json();
      const passed = res.status === 400 && data.success === false && data.error.statusCode === 400;

      results.push({
        scenario: '3. Reject invalid registration data',
        passed,
        details: passed
          ? `Correctly caught validation errors via Zod: ${JSON.stringify(data.error.details)}`
          : `Failed: Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 4: Login with correct credentials
    // -------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          password: testPassword,
        }),
      });

      const data: any = await res.json();
      const rawCookie = res.headers.get('set-cookie');
      if (rawCookie) {
        authCookie = rawCookie.split(';')[0];
      }

      const passed =
        res.status === 200 &&
        data.success === true &&
        data.data.student.email === testEmail &&
        authCookie.includes('studymate_token=');

      results.push({
        scenario: '4. Login with correct credentials',
        passed,
        details: passed
          ? `Authenticated successfully and received HttpOnly session cookie`
          : `Failed: Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 5: Reject incorrect password
    // -------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          password: 'WrongPassword999!',
        }),
      });

      const data: any = await res.json();
      const passed = res.status === 401 && data.success === false;

      results.push({
        scenario: '5. Reject incorrect password',
        passed,
        details: passed
          ? `Correctly rejected with HTTP 401: "${data.error.message}"`
          : `Failed: Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 6: Access /api/auth/me when logged in
    // -------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/me`, {
        method: 'GET',
        headers: {
          Cookie: authCookie,
        },
      });

      const data: any = await res.json();
      const passed =
        res.status === 200 &&
        data.success === true &&
        data.data.student.email === testEmail &&
        !('password' in data.data.student);

      results.push({
        scenario: '6. Access /api/auth/me when logged in',
        passed,
        details: passed
          ? `Returned student profile for ${data.data.student.email} without password hash`
          : `Failed: Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 7: Reject unauthenticated access
    // -------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/me`, {
        method: 'GET',
      });

      const data: any = await res.json();
      const passed = res.status === 401 && data.success === false;

      results.push({
        scenario: '7. Reject unauthenticated access',
        passed,
        details: passed
          ? `Correctly rejected with HTTP 401: "${data.error.message}"`
          : `Failed: Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 8: Logout and verify session is cleared
    // -------------------------------------------------------------
    {
      const logoutRes = await fetch(`${baseUrl}/logout`, {
        method: 'POST',
        headers: { Cookie: authCookie },
      });

      const logoutData: any = await logoutRes.json();
      const rawCookie = logoutRes.headers.get('set-cookie') || '';
      const cookieCleared = rawCookie.includes('studymate_token=;') || rawCookie.includes('Max-Age=0') || rawCookie.includes('expires=');

      // Now verify subsequent request without valid cookie is rejected
      const meResAfterLogout = await fetch(`${baseUrl}/me`, {
        method: 'GET',
        headers: { Cookie: 'studymate_token=deleted' },
      });

      const passed =
        logoutRes.status === 200 &&
        logoutData.success === true &&
        cookieCleared &&
        meResAfterLogout.status === 401;

      results.push({
        scenario: '8. Logout and verify session is cleared',
        passed,
        details: passed
          ? `Cookie cleared with Max-Age=0, subsequent /api/auth/me returned 401 Unauthorized`
          : `Failed: status=${logoutRes.status}`,
      });
    }

    // Re-login to complete onboarding test
    {
      const loginRes = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail, password: testPassword }),
      });
      const rawCookie = loginRes.headers.get('set-cookie');
      if (rawCookie) authCookie = rawCookie.split(';')[0];
    }

    // -------------------------------------------------------------
    // Test 9: Complete onboarding and verify data in MongoDB
    // -------------------------------------------------------------
    {
      const onboardingPayload = {
        name: 'Ramesh Patil',
        preferredLanguage: 'Kannada',
        targetExams: ['ssc', 'police'],
        subjects: ['gen_studies', 'kannada', 'quant'],
        dailyStudyGoal: 60,
      };

      const res = await fetch(`${baseUrl}/onboarding`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: authCookie,
        },
        body: JSON.stringify(onboardingPayload),
      });

      const data: any = await res.json();

      // Verify directly in MongoDB
      const dbStudent = await Student.findOne({ email: testEmail });

      const passed =
        res.status === 200 &&
        data.success === true &&
        data.data.student.onboardingCompleted === true &&
        dbStudent !== null &&
        dbStudent.onboardingCompleted === true &&
        dbStudent.dailyStudyGoal === 60 &&
        dbStudent.targetExams.includes('ssc') &&
        dbStudent.subjects.includes('kannada');

      results.push({
        scenario: '9. Complete onboarding and verify data in MongoDB',
        passed,
        details: passed
          ? `Onboarding saved: onboardingCompleted=${dbStudent?.onboardingCompleted}, exams=[${dbStudent?.targetExams.join(', ')}], goal=${dbStudent?.dailyStudyGoal}m`
          : `Failed: Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 10: Refresh browser simulation (session persistence via cookie)
    // -------------------------------------------------------------
    {
      const res = await fetch(`${baseUrl}/me`, {
        method: 'GET',
        headers: { Cookie: authCookie },
      });

      const data: any = await res.json();
      const passed =
        res.status === 200 &&
        data.success === true &&
        data.data.student.email === testEmail &&
        data.data.student.onboardingCompleted === true;

      results.push({
        scenario: '10. Refresh the browser and verify authentication persists',
        passed,
        details: passed
          ? `Verified persistent session via HttpOnly cookie: ${data.data.student.name} (${data.data.student.email})`
          : `Failed: Status ${res.status}`,
      });
    }

    // -------------------------------------------------------------
    // Test 11: Verify protected-route redirects logic
    // -------------------------------------------------------------
    {
      // A) Unauthenticated attempt to protected /api/auth/onboarding
      const unauthRes = await fetch(`${baseUrl}/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferredLanguage: 'English',
          targetExams: ['ssc'],
          subjects: ['quant'],
          dailyStudyGoal: 45,
        }),
      });

      // B) Authenticated attempt with completed onboarding
      const authRes = await fetch(`${baseUrl}/me`, {
        method: 'GET',
        headers: { Cookie: authCookie },
      });
      const authData: any = await authRes.json();

      const passed =
        unauthRes.status === 401 &&
        authRes.status === 200 &&
        authData.data.student.onboardingCompleted === true;

      results.push({
        scenario: '11. Verify protected-route redirects and guard criteria',
        passed,
        details: passed
          ? `Unauthenticated access rejected with 401; student with onboardingCompleted=true verified for dashboard routing`
          : `Failed: unauth status=${unauthRes.status}`,
      });
    }
  } finally {
    // Clean up test account
    await Student.deleteMany({ email: testEmail });
    server.close();
    await disconnectDatabase();
  }

  // Print Summary
  console.log('====================================================');
  console.log('               TEST RESULTS SUMMARY                 ');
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

runAuthTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
