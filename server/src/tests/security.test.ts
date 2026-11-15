import { Server } from 'http';
import { createApp } from '../app.js';
import {
  validateEnvConfig,
  INSECURE_JWT_DEFAULTS,
  INSECURE_COOKIE_DEFAULTS,
} from '../config/env.js';
import { sanitizeSecretStrings, sanitizeErrorMessage } from '../utils/sanitizer.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function recordResult(scenario: string, passed: boolean, details?: string) {
  results.push({ scenario, passed, details });
}

async function runSecurityTests() {
  console.log('🧪 Starting Task 1B Security & Environment Hardening Tests...\n');

  // =========================================================================
  // GROUP A: Production Environment & Secret Validation
  // =========================================================================

  // Test 1: In development mode, default secrets and dev origins are accepted
  {
    const res = validateEnvConfig({
      NODE_ENV: 'development',
    });
    const passed = res.success === true && res.data?.JWT_SECRET !== undefined;
    recordResult(
      '1. Development mode accepts development-safe defaults',
      passed,
      passed ? `Default JWT accepted in ${res.data?.NODE_ENV}` : `Failed: ${res.errors?.join(', ')}`
    );
  }

  // Test 2: In production mode, known insecure default JWT_SECRET is rejected
  {
    const res = validateEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'ai_studymate_default_jwt_secret_change_in_production',
      COOKIE_SECRET: 'a_secure_production_cookie_secret_at_least_32_characters_long',
      CLIENT_ORIGIN: 'https://studymate.example.com',
    });
    const hasJwtError = res.errors?.some((e) => e.includes('Insecure default JWT_SECRET'));
    const passed = !res.success && !!hasJwtError;
    recordResult(
      '2. Production mode rejects known insecure default JWT secret',
      passed,
      passed ? 'Correctly rejected known insecure default JWT secret' : 'Did not reject insecure JWT default'
    );
  }

  // Test 3: In production mode, known insecure default COOKIE_SECRET is rejected
  {
    const res = validateEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'a_secure_production_jwt_secret_at_least_32_characters_long',
      COOKIE_SECRET: 'ai_studymate_default_cookie_secret_change_in_prod',
      CLIENT_ORIGIN: 'https://studymate.example.com',
    });
    const hasCookieError = res.errors?.some((e) => e.includes('Insecure default COOKIE_SECRET'));
    const passed = !res.success && !!hasCookieError;
    recordResult(
      '3. Production mode rejects known insecure default cookie secret',
      passed,
      passed ? 'Correctly rejected known insecure default cookie secret' : 'Did not reject insecure cookie default'
    );
  }

  // Test 4: In production mode, short JWT_SECRET (< 32 chars) is rejected
  {
    const res = validateEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'custom-secret-too-short-12345',
      COOKIE_SECRET: 'a_secure_production_cookie_secret_at_least_32_characters_long',
      CLIENT_ORIGIN: 'https://studymate.example.com',
    });
    const hasShortError = res.errors?.some((e) => e.includes('at least 32 characters'));
    const passed = !res.success && !!hasShortError;
    recordResult(
      '4. Production mode rejects short JWT_SECRET (< 32 chars)',
      passed,
      passed ? 'Correctly enforced 32-character minimum on JWT_SECRET' : 'Failed to enforce length'
    );
  }

  // Test 5: In production mode, short COOKIE_SECRET (< 32 chars) is rejected
  {
    const res = validateEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'a_secure_production_jwt_secret_at_least_32_characters_long',
      COOKIE_SECRET: 'short-cookie-secret',
      CLIENT_ORIGIN: 'https://studymate.example.com',
    });
    const hasShortError = res.errors?.some((e) => e.includes('at least 32 characters'));
    const passed = !res.success && !!hasShortError;
    recordResult(
      '5. Production mode rejects short COOKIE_SECRET (< 32 chars)',
      passed,
      passed ? 'Correctly enforced 32-character minimum on COOKIE_SECRET' : 'Failed to enforce length'
    );
  }

  // Test 6: In production mode, valid 32+ char secrets and valid origin are accepted
  {
    const res = validateEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'production_super_strong_jwt_signing_key_at_least_32_chars!',
      COOKIE_SECRET: 'production_super_strong_cookie_secret_signing_key_32_chars!',
      CLIENT_ORIGIN: 'https://app.studymate.in,https://admin.studymate.in',
    });
    const passed = res.success === true && res.data?.ALLOWED_ORIGINS.length === 2;
    recordResult(
      '6. Production mode accepts valid strong secrets and multiple origins',
      passed,
      passed
        ? `Accepted valid prod secrets & parsed ${res.data?.ALLOWED_ORIGINS.length} allowed origins`
        : `Failed: ${res.errors?.join(', ')}`
    );
  }

  // Test 7: Secret validation error messages do not leak actual secret values
  {
    const testSecret = 'secret-should-never-be-printed-in-any-logs';
    const res = validateEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: testSecret,
      COOKIE_SECRET: 'short',
      CLIENT_ORIGIN: 'https://studymate.example.com',
    });
    const fullErrorMessage = res.errors?.join(' ') || '';
    const leakedSecret = fullErrorMessage.includes(testSecret);
    const passed = !res.success && !leakedSecret;
    recordResult(
      '7. Secret validation errors do not expose or leak secret values',
      passed,
      passed ? 'Confirmed 0 secret values leaked in error messages' : 'Secret value was leaked in error message!'
    );
  }

  // Test 8: Wildcard origin '*' is rejected when credentials are enabled
  {
    const res = validateEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'production_super_strong_jwt_signing_key_at_least_32_chars!',
      COOKIE_SECRET: 'production_super_strong_cookie_secret_signing_key_32_chars!',
      CLIENT_ORIGIN: '*',
    });
    const hasWildcardError = res.errors?.some((e) => e.includes("Wildcard origin '*' is not allowed"));
    const passed = !res.success && !!hasWildcardError;
    recordResult(
      "8. Rejects wildcard origin '*' with credential authentication",
      passed,
      passed ? 'Correctly rejected wildcard origin' : 'Failed to reject wildcard origin'
    );
  }

  // Test 9: Malformed origin in production is rejected
  {
    const res = validateEnvConfig({
      NODE_ENV: 'production',
      JWT_SECRET: 'production_super_strong_jwt_signing_key_at_least_32_chars!',
      COOKIE_SECRET: 'production_super_strong_cookie_secret_signing_key_32_chars!',
      CLIENT_ORIGIN: 'invalid-origin-without-protocol',
    });
    const hasOriginError = res.errors?.some((e) => e.includes('Invalid origin URL') || e.includes('Malformed origin'));
    const passed = !res.success && !!hasOriginError;
    recordResult(
      '9. Rejects malformed origin missing URL protocol in production',
      passed,
      passed ? 'Correctly rejected origin without protocol' : 'Did not reject malformed origin'
    );
  }

  // =========================================================================
  // GROUP B: CORS Configuration & Preflight
  // =========================================================================

  const TEST_PORT = 5088;
  const approvedOrigin1 = 'http://localhost:5173';
  const approvedOrigin2 = 'http://localhost:5174';
  const approvedOrigin3 = 'https://ai-studymate-app.com';
  const unapprovedOrigin = 'https://malicious-attacker-site.com';

  const app = createApp({
    allowedOrigins: [approvedOrigin1, approvedOrigin2, approvedOrigin3],
  });

  const server: Server = app.listen(TEST_PORT);
  const healthUrl = `http://127.0.0.1:${TEST_PORT}/api/health`;

  try {
    // Test 10: Approved primary origin receives Access-Control-Allow-Origin & credentials
    {
      const res = await fetch(healthUrl, {
        method: 'GET',
        headers: { Origin: approvedOrigin1 },
      });
      const allowOrigin = res.headers.get('access-control-allow-origin');
      const allowCredentials = res.headers.get('access-control-allow-credentials');
      const passed = (res.status === 200 || res.status === 503) && allowOrigin === approvedOrigin1 && allowCredentials === 'true';
      recordResult(
        '10. Approved primary origin receives Access-Control-Allow-Origin & credentials',
        passed,
        `Origin header returned: ${allowOrigin}, credentials: ${allowCredentials}`
      );
    }

    // Test 11: Approved secondary origin from comma-separated list receives Access-Control-Allow-Origin
    {
      const res = await fetch(healthUrl, {
        method: 'GET',
        headers: { Origin: approvedOrigin2 },
      });
      const allowOrigin = res.headers.get('access-control-allow-origin');
      const passed = (res.status === 200 || res.status === 503) && allowOrigin === approvedOrigin2;
      recordResult(
        '11. Approved secondary origin receives Access-Control-Allow-Origin',
        passed,
        `Origin header returned: ${allowOrigin}`
      );
    }

    // Test 12: Unapproved browser origin is rejected (no Access-Control-Allow-Origin header)
    {
      const res = await fetch(healthUrl, {
        method: 'GET',
        headers: { Origin: unapprovedOrigin },
      });
      const allowOrigin = res.headers.get('access-control-allow-origin');
      const passed = allowOrigin === null;
      recordResult(
        '12. Unapproved browser origin is rejected (no allow-origin header)',
        passed,
        allowOrigin === null
          ? 'Browser CORS protection verified: Access-Control-Allow-Origin withheld'
          : `Unexpected allow-origin: ${allowOrigin}`
      );
    }

    // Test 13: Verify credentials configuration across approved requests
    {
      const res = await fetch(healthUrl, {
        method: 'GET',
        headers: { Origin: approvedOrigin3 },
      });
      const allowCredentials = res.headers.get('access-control-allow-credentials');
      const passed = allowCredentials === 'true';
      recordResult(
        '13. Access-Control-Allow-Credentials is true for approved cross-origin requests',
        passed,
        `credentials=${allowCredentials}`
      );
    }

    // Test 14: Preflight OPTIONS request returns HTTP 204 with allowed methods and headers for approved origin
    {
      const res = await fetch(healthUrl, {
        method: 'OPTIONS',
        headers: {
          Origin: approvedOrigin1,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Content-Type,Authorization',
        },
      });
      const allowOrigin = res.headers.get('access-control-allow-origin');
      const allowMethods = res.headers.get('access-control-allow-methods');
      const allowHeaders = res.headers.get('access-control-allow-headers');
      const passed =
        res.status === 204 &&
        allowOrigin === approvedOrigin1 &&
        !!allowMethods?.includes('POST') &&
        !!allowHeaders;
      recordResult(
        '14. Preflight OPTIONS request returns HTTP 204 and valid CORS headers for approved origin',
        passed,
        `Status ${res.status}, methods: ${allowMethods}`
      );
    }

    // Test 15: Preflight OPTIONS request from unapproved origin does not return Access-Control-Allow-Origin
    {
      const res = await fetch(healthUrl, {
        method: 'OPTIONS',
        headers: {
          Origin: unapprovedOrigin,
          'Access-Control-Request-Method': 'POST',
        },
      });
      const allowOrigin = res.headers.get('access-control-allow-origin');
      const passed = allowOrigin === null;
      recordResult(
        '15. Preflight OPTIONS request from unapproved origin is rejected',
        passed,
        allowOrigin === null ? 'Preflight safely rejected without allow-origin' : `Leaked origin: ${allowOrigin}`
      );
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  // =========================================================================
  // GROUP C: Secret Sanitization
  // =========================================================================

  // Test 16: Gemini API key (AIzaSy...) in error message is replaced with [REDACTED]
  {
    const dummyGeminiKey = 'AIzaSy' + 'A1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q7R';
    const rawError = `Gemini API call failed with key ${dummyGeminiKey}: quota exceeded`;
    const sanitized = sanitizeSecretStrings(rawError);
    const passed = !sanitized.includes(dummyGeminiKey) && sanitized.includes('[REDACTED]');
    recordResult(
      '16. Gemini API key (AIzaSy...) is sanitized and replaced with [REDACTED]',
      passed,
      `Output: "${sanitized}"`
    );
  }

  // Test 17: Gemini key in URL query parameter (?key=AIzaSy...) is redacted
  {
    const dummyKey = 'AIzaSy' + '9876543210zyxwvutsrqponmlkjihgfedcb';
    const rawUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${dummyKey}`;
    const sanitized = sanitizeSecretStrings(rawUrl);
    const passed = !sanitized.includes(dummyKey) && sanitized.includes('?key=[REDACTED]');
    recordResult(
      '17. Gemini key in URL query parameter (?key=...) is redacted',
      passed,
      `Output: "${sanitized}"`
    );
  }

  // Test 18: OpenAI-style key (sk-...) in error message is replaced with [REDACTED]
  {
    const dummyOpenAiKey = 'sk-proj-' + '1234567890abcdefghijklmnopqrstuvwxyz123456';
    const rawError = `OpenAI request failed using ${dummyOpenAiKey} with 401 Unauthorized`;
    const sanitized = sanitizeSecretStrings(rawError);
    const passed = !sanitized.includes(dummyOpenAiKey) && sanitized.includes('[REDACTED]');
    recordResult(
      '18. OpenAI-style key (sk-...) is sanitized and replaced with [REDACTED]',
      passed,
      `Output: "${sanitized}"`
    );
  }

  // Test 19: Bearer token in authorization header/message is replaced with Bearer [REDACTED]
  {
    const dummyToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdHVkZW50SWQiOiIxMjM0NSJ9.signature123';
    const rawMsg = `Authorization failure for header: Bearer ${dummyToken}`;
    const sanitized = sanitizeSecretStrings(rawMsg);
    const passed = !sanitized.includes(dummyToken) && sanitized.includes('Bearer [REDACTED]');
    recordResult(
      '19. Bearer token is replaced with Bearer [REDACTED]',
      passed,
      `Output: "${sanitized}"`
    );
  }

  // Test 20: Safe error information preserves status codes and error category
  {
    const dummyKey = 'AIzaSy' + 'AbCdEfGhIjKlMnOpQrStUvWxYz01234567';
    const complexError = new Error(`HTTP 429 Too Many Requests: Gemini quota exceeded for API key ${dummyKey}`);
    const sanitized = sanitizeErrorMessage(complexError);
    const passed =
      !sanitized.includes(dummyKey) &&
      sanitized.includes('[REDACTED]') &&
      sanitized.includes('HTTP 429') &&
      sanitized.includes('Too Many Requests');
    recordResult(
      '20. Sanitization preserves HTTP status codes, provider, and error category',
      passed,
      `Output: "${sanitized}"`
    );
  }

  // =========================================================================
  // SUMMARY REPORT
  // =========================================================================
  console.log('\n======================================================');
  console.log('       TASK 1B SECURITY HARDENING TEST RESULTS        ');
  console.log('======================================================');
  let passedCount = 0;
  for (const r of results) {
    const symbol = r.passed ? '✅ PASS' : '❌ FAIL';
    if (r.passed) passedCount++;
    console.log(`${symbol} | ${r.scenario}`);
    if (r.details) {
      console.log(`       ↳ ${r.details}`);
    }
  }
  console.log('======================================================');
  console.log(`Total: ${passedCount}/${results.length} scenarios passed.`);
  console.log('======================================================\n');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runSecurityTests().catch((err) => {
  console.error('Fatal security test runner error:', err);
  process.exit(1);
});
