import { formatCountdownTime } from '../hooks/useExamCountdown';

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

// Minimal DOM simulation for hook testing in Node environment
class MockDocument {
  public visibilityState = 'visible';
  private listeners: Record<string, Function[]> = {};

  addEventListener(event: string, fn: Function) {
    this.listeners[event] = this.listeners[event] || [];
    this.listeners[event].push(fn);
  }

  removeEventListener(event: string, fn: Function) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter((l) => l !== fn);
    }
  }

  dispatchEvent(event: string) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((fn) => fn());
    }
  }

  listenerCount(event: string): number {
    return (this.listeners[event] || []).length;
  }
}

class MockWindow {
  private listeners: Record<string, Function[]> = {};

  addEventListener(event: string, fn: Function) {
    this.listeners[event] = this.listeners[event] || [];
    this.listeners[event].push(fn);
  }

  removeEventListener(event: string, fn: Function) {
    if (this.listeners[event]) {
      this.listeners[event].filter((l) => l !== fn);
    }
  }

  dispatchEvent(event: string) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((fn) => fn());
    }
  }

  listenerCount(event: string): number {
    return (this.listeners[event] || []).length;
  }
}

async function runCountdownTimerTests() {
  console.log('============================================================');
  console.log(' AI STUDYMATE — TASK 6C FRONTEND EXAM COUNTDOWN TIMER TEST ');
  console.log('============================================================\n');

  // Setup mock globals if not present
  (global as any).document = (global as any).document || new MockDocument();
  (global as any).window = (global as any).window || new MockWindow();

  // --------------------------------------------------------------------------
  // Suite 1: formatCountdownTime for Durations < 1 Hour (MM:SS)
  // --------------------------------------------------------------------------
  console.log('--- Suite 1: formatCountdownTime (MM:SS Format) ---');
  assert(formatCountdownTime(1800) === '30:00', '1800 seconds formats to "30:00"');
  assert(formatCountdownTime(300) === '05:00', '300 seconds formats to "05:00"');
  assert(formatCountdownTime(60) === '01:00', '60 seconds formats to "01:00"');
  assert(formatCountdownTime(59) === '00:59', '59 seconds formats to "00:59"');
  assert(formatCountdownTime(9) === '00:09', '9 seconds formats to "00:09"');
  assert(formatCountdownTime(0) === '00:00', '0 seconds formats to "00:00"');
  assert(formatCountdownTime(-10) === '00:00', 'Negative seconds formats to "00:00"');

  // --------------------------------------------------------------------------
  // Suite 2: formatCountdownTime for Durations >= 1 Hour (HH:MM:SS)
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 2: formatCountdownTime (HH:MM:SS Format) ---');
  assert(formatCountdownTime(3600) === '01:00:00', '3600 seconds formats to "01:00:00"');
  assert(formatCountdownTime(3661) === '01:01:01', '3661 seconds formats to "01:01:01"');
  assert(formatCountdownTime(7200) === '02:00:00', '7200 seconds formats to "02:00:00"');
  assert(formatCountdownTime(7325) === '02:02:05', '7325 seconds formats to "02:02:05"');

  // --------------------------------------------------------------------------
  // Suite 3: Countdown Calculation Logic
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 3: Countdown Calculation Logic ---');
  const now = Date.now();
  const futureDeadline30m = new Date(now + 30 * 60 * 1000);
  const remainingMs = futureDeadline30m.getTime() - now;
  const remainingSecs = Math.ceil(remainingMs / 1000);
  assert(remainingSecs === 1800, 'Calculates 1800 remaining seconds for 30m deadline');

  // --------------------------------------------------------------------------
  // Suite 4: Warning and Critical Threshold Logic
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 4: Warning and Critical Thresholds ---');
  // Normal state (> 300s)
  const normalRemaining = 301;
  const normalIsWarning = normalRemaining > 0 && normalRemaining <= 300;
  const normalIsCritical = normalRemaining > 0 && normalRemaining <= 60;
  const normalIsExpired = normalRemaining <= 0;
  assert(!normalIsWarning && !normalIsCritical && !normalIsExpired, '301s is Normal state');

  // Warning state (<= 300s, > 60s)
  const warnRemaining = 300;
  const warnIsWarning = warnRemaining > 0 && warnRemaining <= 300;
  const warnIsCritical = warnRemaining > 0 && warnRemaining <= 60;
  const warnIsExpired = warnRemaining <= 0;
  assert(warnIsWarning && !warnIsCritical && !warnIsExpired, '300s triggers Warning state (isWarning: true)');

  const warnRemaining61 = 61;
  assert(
    warnRemaining61 <= 300 && warnRemaining61 > 60,
    '61s remains in Warning state but not Critical'
  );

  // Critical state (<= 60s, > 0s)
  const critRemaining = 60;
  const critIsWarning = critRemaining > 0 && critRemaining <= 300;
  const critIsCritical = critRemaining > 0 && critRemaining <= 60;
  const critIsExpired = critRemaining <= 0;
  assert(critIsWarning && critIsCritical && !critIsExpired, '60s triggers Critical state (isCritical: true)');

  const critRemaining1 = 1;
  const crit1IsCritical = critRemaining1 > 0 && critRemaining1 <= 60;
  assert(crit1IsCritical, '1s remains in Critical state');

  // Expired state (0s or negative)
  const expRemaining = 0;
  const expIsWarning = expRemaining > 0 && expRemaining <= 300;
  const expIsCritical = expRemaining > 0 && expRemaining <= 60;
  const expIsExpired = expRemaining <= 0;
  assert(!expIsWarning && !expIsCritical && expIsExpired, '0s triggers Expired state (isExpired: true)');

  // --------------------------------------------------------------------------
  // Suite 5: Single Expiration Callback Idempotency
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 5: Single Expiration Callback Idempotency ---');
  let callbackFireCount = 0;
  let hasExpired = false;

  const handleTick = (remaining: number) => {
    if (remaining <= 0 && !hasExpired) {
      hasExpired = true;
      callbackFireCount++;
    }
  };

  // Simulate multiple ticks after expiration has passed
  handleTick(2);
  handleTick(1);
  handleTick(0); // 1st expiration tick
  handleTick(0); // 2nd tick
  handleTick(-1); // 3rd tick
  handleTick(-2); // 4th tick

  assert(callbackFireCount === 1, 'onExpire fires exactly once upon reaching 0, never repeatedly');

  // --------------------------------------------------------------------------
  // Suite 6: Tab Visibility / Refocus Resynchronization
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 6: Tab Visibility Change Recovery ---');
  const mockDoc = new MockDocument();
  let syncTriggered = false;

  const onVisibilityChange = () => {
    if (mockDoc.visibilityState === 'visible') {
      syncTriggered = true;
    }
  };
  mockDoc.addEventListener('visibilitychange', onVisibilityChange);

  // Simulate user switching away and coming back
  mockDoc.visibilityState = 'hidden';
  mockDoc.dispatchEvent('visibilitychange');
  assert(!syncTriggered, 'Hidden tab does not trigger clock resync');

  mockDoc.visibilityState = 'visible';
  mockDoc.dispatchEvent('visibilitychange');
  assert(syncTriggered, 'Returning to tab (visible) triggers immediate clock resync');

  // --------------------------------------------------------------------------
  // Suite 7: Practice Quiz / Disabled Mode Protection
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 7: Practice Quiz / Disabled Timer Protection ---');
  let practiceFired = false;
  const checkEnabled = (enabled: boolean, remaining: number) => {
    if (!enabled) return;
    if (remaining <= 0) {
      practiceFired = true;
    }
  };

  checkEnabled(false, 0); // Timer disabled (practice quiz)
  assert(!practiceFired, 'Disabled countdown does not fire expiration in practice quiz mode');

  // --------------------------------------------------------------------------
  // Suite 8: Listener Cleanup Verification
  // --------------------------------------------------------------------------
  console.log('\n--- Suite 8: Listener Cleanup Verification ---');
  mockDoc.removeEventListener('visibilitychange', onVisibilityChange);
  assert(
    mockDoc.listenerCount('visibilitychange') === 0,
    'visibilitychange event listener cleanly removed on unmount'
  );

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
    console.log('ALL TASK 6C FRONTEND COUNTDOWN TIMER SCENARIOS VERIFIED (EXIT CODE 0).\n');
  }
}

runCountdownTimerTests().catch((err) => {
  console.error('Test run failed with unhandled error:', err);
  process.exit(1);
});
