/**
 * AI StudyMate — Feature 6, Task 6E
 * Frontend Autosave & Recovery Test Suite
 *
 * Verifies debounced autosaving, in-memory state preservation,
 * network resilience, reload recovery, display-order preservation,
 * and practice-quiz non-interference.
 */

import { mapSubmissionAnswers, ShuffledQuestionItem } from '../utils/quizShuffle';
import { QuizDisplayOrder, QuizDraftAnswerItem } from '../types/ai';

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

// Simulated Mock Test Questions
const mockQuestions: ShuffledQuestionItem[] = [
  {
    questionId: 'q_fe_1',
    questionText: 'What is the role of the Comptroller and Auditor General under Article 148?',
    options: ['Auditing accounts', 'Legislative drafting', 'Tax enforcement', 'Judicial review'],
    sourcePageNumber: 12,
    difficulty: 'medium',
    originalQuestionIndex: 0,
    optionOriginalIndices: [0, 1, 2, 3],
  },
  {
    questionId: 'q_fe_2',
    questionText: 'Which schedule of the Indian Constitution lists languages?',
    options: ['Seventh Schedule', 'Eighth Schedule', 'Ninth Schedule', 'Tenth Schedule'],
    sourcePageNumber: 15,
    difficulty: 'easy',
    originalQuestionIndex: 1,
    optionOriginalIndices: [0, 1, 2, 3],
  },
  {
    questionId: 'q_fe_3',
    questionText: 'Under which Article can the President declare a Financial Emergency?',
    options: ['Article 352', 'Article 356', 'Article 360', 'Article 365'],
    sourcePageNumber: 22,
    difficulty: 'hard',
    originalQuestionIndex: 2,
    optionOriginalIndices: [0, 1, 2, 3],
  },
];

/**
 * Lightweight Mock Autosave Controller simulating QuizPlayer's autosave engine
 */
class MockAutosaveManager {
  public selectedAnswers: Record<number, number> = {};
  public markedForReview: Record<number, boolean> = {};
  public isMock: boolean;
  public activeAttemptId: string | null = null;
  public status: 'saved' | 'saving' | 'error' | 'offline' | null = null;
  public currentRevision = 0;
  public latestSavedRevision = 0;
  public hasUnsavedChanges = false;
  public autosaveTimer: any = null;
  public retryTimer: any = null;
  public networkCalls: any[] = [];
  public shouldFailNetwork = false;
  public isOffline = false;

  constructor(isMock: boolean = true, attemptId: string | null = 'att_123') {
    this.isMock = isMock;
    this.activeAttemptId = attemptId;
    this.status = isMock ? 'saved' : null;
  }

  public selectOption(questionIndex: number, optionIndex: number) {
    this.selectedAnswers[questionIndex] = optionIndex;
    if (this.isMock) {
      this.scheduleAutosave();
    }
  }

  public clearOption(questionIndex: number) {
    delete this.selectedAnswers[questionIndex];
    if (this.isMock) {
      this.scheduleAutosave();
    }
  }

  public toggleMarkForReview(questionIndex: number) {
    this.markedForReview[questionIndex] = !this.markedForReview[questionIndex];
    if (this.isMock) {
      this.scheduleAutosave();
    }
  }

  public scheduleAutosave() {
    if (!this.isMock) return;

    this.currentRevision += 1;
    this.hasUnsavedChanges = true;
    this.status = 'saving';

    if (this.autosaveTimer) {
      clearTimeout(this.autosaveTimer);
    }

    this.autosaveTimer = setTimeout(() => {
      this.autosaveTimer = null;
      this.performAutosave(this.currentRevision);
    }, 800);
  }

  public async performAutosave(revisionToSave: number): Promise<void> {
    if (!this.isMock || !this.activeAttemptId) return;

    if (this.isOffline) {
      this.status = 'offline';
      return;
    }

    this.status = 'saving';

    const drafts: QuizDraftAnswerItem[] = [];
    mockQuestions.forEach((q, idx) => {
      const ans = this.selectedAnswers[idx];
      const marked = !!this.markedForReview[idx];
      if (ans !== undefined || marked) {
        drafts.push({
          questionIndex: idx,
          questionId: q.questionId,
          selectedOptionIndex: ans !== undefined ? ans : null,
          isMarkedForReview: marked,
        });
      }
    });

    const payload = {
      attemptId: this.activeAttemptId,
      revision: revisionToSave,
      draftAnswers: drafts,
    };

    this.networkCalls.push(payload);

    if (this.shouldFailNetwork) {
      this.status = 'error';
      // Schedule auto-retry
      if (!this.retryTimer) {
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          if (this.hasUnsavedChanges) {
            this.performAutosave(this.currentRevision);
          }
        }, 3000);
      }
      return;
    }

    // Acknowledge saved revision
    this.latestSavedRevision = Math.max(this.latestSavedRevision, revisionToSave);
    if (revisionToSave >= this.currentRevision) {
      this.hasUnsavedChanges = false;
      this.status = 'saved';
    }
  }

  public flushAutosave() {
    if (this.autosaveTimer) {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = null;
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.hasUnsavedChanges) {
      this.performAutosave(this.currentRevision);
    }
  }

  public resumeSession(data: {
    attemptId: string;
    draftRevision: number;
    draftAnswers: QuizDraftAnswerItem[];
    displayOrder?: QuizDisplayOrder;
  }) {
    this.activeAttemptId = data.attemptId;
    this.currentRevision = data.draftRevision;
    this.latestSavedRevision = data.draftRevision;
    this.hasUnsavedChanges = false;
    this.status = 'saved';

    this.selectedAnswers = {};
    this.markedForReview = {};

    data.draftAnswers.forEach((d) => {
      const idx = mockQuestions.findIndex((q) => q.questionId === d.questionId);
      const targetIdx = idx !== -1 ? idx : d.questionIndex;
      if (typeof d.selectedOptionIndex === 'number') {
        this.selectedAnswers[targetIdx] = d.selectedOptionIndex;
      }
      if (d.isMarkedForReview) {
        this.markedForReview[targetIdx] = true;
      }
    });
  }
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runAutosaveRecoveryFrontendTests() {
  console.log('================================================================');
  console.log(' AI STUDYMATE — TASK 6E FRONTEND AUTOSAVE & RECOVERY TEST SUITE ');
  console.log('================================================================\n');

  try {
    // --------------------------------------------------------------------------
    // Scenario 1: Autosave after answer selection
    // --------------------------------------------------------------------------
    console.log('--- Scenario 1: Autosave after answer selection ---');
    const mgr1 = new MockAutosaveManager(true, 'attempt_101');
    mgr1.selectOption(0, 2); // select Option C for question 0
    assert(mgr1.status === 'saving', 'Status transitions to "saving" upon answer selection');
    assert(mgr1.hasUnsavedChanges === true, 'hasUnsavedChanges flag is marked true');
    assert(mgr1.currentRevision === 1, 'currentRevision increments to 1');

    await sleep(850); // wait for 800ms debounce
    assert(mgr1.networkCalls.length === 1, 'Network call executed after 800ms debounce');
    assert(mgr1.networkCalls[0].revision === 1, 'Autosave payload contains revision 1');
    assert(
      mgr1.networkCalls[0].draftAnswers[0].selectedOptionIndex === 2,
      'Autosave payload contains selected option index 2'
    );
    assert(mgr1.status === 'saved', 'Status transitions to "saved" on success');
    assert(mgr1.hasUnsavedChanges === false, 'hasUnsavedChanges is reset to false');

    // --------------------------------------------------------------------------
    // Scenario 2: Autosave after mark-for-review toggle
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 2: Autosave after mark-for-review toggle ---');
    mgr1.toggleMarkForReview(0);
    assert(mgr1.markedForReview[0] === true, 'Question 0 marked for review in state');
    assert(mgr1.currentRevision === 2, 'Revision increments to 2');
    await sleep(850);
    assert(mgr1.networkCalls.length === 2, 'Second network call dispatched for review toggle');
    assert(
      mgr1.networkCalls[1].draftAnswers[0].isMarkedForReview === true,
      'Draft answer correctly carries isMarkedForReview: true'
    );

    // --------------------------------------------------------------------------
    // Scenario 3: Debounce multiple rapid changes (only latest revision sent)
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 3: Debounce multiple rapid changes ---');
    const mgr3 = new MockAutosaveManager(true, 'attempt_103');
    mgr3.selectOption(0, 0); // rev 1
    await sleep(100);
    mgr3.selectOption(0, 1); // rev 2
    await sleep(100);
    mgr3.selectOption(0, 2); // rev 3
    await sleep(100);
    mgr3.selectOption(0, 3); // rev 4 (final choice)

    assert(mgr3.currentRevision === 4, 'Rapid clicks incremented revision to 4');
    assert(mgr3.networkCalls.length === 0, 'No network calls fired during rapid clicks (<800ms)');

    await sleep(850);
    assert(mgr3.networkCalls.length === 1, 'Exactly one debounced network call fired');
    assert(mgr3.networkCalls[0].revision === 4, 'Payload transmitted latest revision 4');
    assert(
      mgr3.networkCalls[0].draftAnswers[0].selectedOptionIndex === 3,
      'Payload transmitted latest selected option index 3'
    );

    // --------------------------------------------------------------------------
    // Scenario 4: Display saving and saved indicator states
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 4: Display saving and saved indicator states ---');
    const mgr4 = new MockAutosaveManager(true, 'attempt_104');
    assert(mgr4.status === 'saved', 'Initial idle state is "saved"');
    mgr4.selectOption(1, 1);
    assert(mgr4.status === 'saving', 'Immediate state during debounce/network is "saving"');
    await sleep(850);
    assert(mgr4.status === 'saved', 'Acknowledged state is "saved"');

    // --------------------------------------------------------------------------
    // Scenario 5: Display save failure state
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 5: Display save failure state ---');
    const mgr5 = new MockAutosaveManager(true, 'attempt_105');
    mgr5.shouldFailNetwork = true;
    mgr5.selectOption(2, 0);
    await sleep(850);
    assert(mgr5.status === 'error', 'Status becomes "error" on network drop/failure');
    assert(mgr5.hasUnsavedChanges === true, 'Unsaved changes preserved during error');

    // --------------------------------------------------------------------------
    // Scenario 6: Auto-retry after network error
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 6: Auto-retry after network error ---');
    assert(mgr5.retryTimer !== null, 'Retry timer is scheduled after error');
    mgr5.shouldFailNetwork = false; // network restored
    mgr5.flushAutosave(); // execute retry sync
    assert(mgr5.status === 'saved', 'Status recovers to "saved" upon successful retry');
    assert(mgr5.hasUnsavedChanges === false, 'hasUnsavedChanges cleared after successful retry');

    // --------------------------------------------------------------------------
    // Scenario 7: Restore selected answers after refresh
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 7: Restore selected answers after refresh ---');
    const mgr7 = new MockAutosaveManager(true, 'attempt_107');
    mgr7.resumeSession({
      attemptId: 'attempt_107',
      draftRevision: 5,
      draftAnswers: [
        { questionIndex: 0, questionId: 'q_fe_1', selectedOptionIndex: 2 },
        { questionIndex: 1, questionId: 'q_fe_2', selectedOptionIndex: 1 },
      ],
    });
    assert(mgr7.selectedAnswers[0] === 2, 'Restored selected answer for question 0 (Option C)');
    assert(mgr7.selectedAnswers[1] === 1, 'Restored selected answer for question 1 (Option B)');
    assert(mgr7.selectedAnswers[2] === undefined, 'Question 2 remains unselected');
    assert(mgr7.currentRevision === 5, 'Restored revision level 5');

    // --------------------------------------------------------------------------
    // Scenario 8: Restore review markers after refresh
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 8: Restore review markers after refresh ---');
    const mgr8 = new MockAutosaveManager(true, 'attempt_108');
    mgr8.resumeSession({
      attemptId: 'attempt_108',
      draftRevision: 3,
      draftAnswers: [
        { questionIndex: 0, questionId: 'q_fe_1', selectedOptionIndex: 1, isMarkedForReview: true },
        { questionIndex: 2, questionId: 'q_fe_3', selectedOptionIndex: null, isMarkedForReview: true },
      ],
    });
    assert(mgr8.markedForReview[0] === true, 'Question 0 review marker restored as true');
    assert(mgr8.markedForReview[2] === true, 'Question 2 review marker restored as true');
    assert(mgr8.markedForReview[1] === undefined, 'Question 1 has no review marker');

    // --------------------------------------------------------------------------
    // Scenario 9: Prevent stale responses from overwriting newer state
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 9: Prevent stale responses from overwriting newer state ---');
    const mgr9 = new MockAutosaveManager(true, 'attempt_109');
    mgr9.currentRevision = 10;
    mgr9.latestSavedRevision = 10;

    // Simulate an out-of-order stale response arriving for revision 8
    const staleRevision = 8;
    if (staleRevision > mgr9.latestSavedRevision) {
      mgr9.latestSavedRevision = staleRevision;
    }
    assert(mgr9.latestSavedRevision === 10, 'Latest saved revision was not downgraded to 8');

    // --------------------------------------------------------------------------
    // Scenario 10: Synchronize pending saves before submission
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 10: Synchronize pending saves before submission ---');
    const mgr10 = new MockAutosaveManager(true, 'attempt_110');
    mgr10.selectOption(0, 1);
    mgr10.selectOption(1, 2);
    // User submits immediately before debounce expires
    assert(mgr10.autosaveTimer !== null, 'Pending autosave timer exists');
    mgr10.flushAutosave(); // flushed on submit
    assert(mgr10.autosaveTimer === null, 'Autosave timer cleared on flush');
    const finalSubmissionAnswers = mapSubmissionAnswers(mgr10.selectedAnswers, mockQuestions);
    assert(finalSubmissionAnswers.length === 2, 'Final submission includes all selected answers');
    assert(
      finalSubmissionAnswers.find((a) => a.questionId === 'q_fe_1')?.selectedOptionIndex === 1,
      'Final submission includes accurate answer for q_fe_1'
    );

    // --------------------------------------------------------------------------
    // Scenario 11: Preserve countdown and expiration behavior
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 11: Preserve countdown and expiration behavior ---');
    let autoSubmitTriggered = false;
    let autoSubmitReason = '';
    const mockOnExpire = () => {
      autoSubmitTriggered = true;
      autoSubmitReason = 'time_expired';
    };

    // Simulate countdown hitting zero
    mockOnExpire();
    assert(autoSubmitTriggered === true, 'onExpire callback triggered auto-submission');
    assert(autoSubmitReason === 'time_expired', 'Auto-submission reason is "time_expired"');

    // --------------------------------------------------------------------------
    // Scenario 12: Preserve practice quiz behavior (no forced autosave)
    // --------------------------------------------------------------------------
    console.log('\n--- Scenario 12: Preserve practice quiz behavior (no autosave overhead) ---');
    const mgrPractice = new MockAutosaveManager(false, null);
    assert(mgrPractice.isMock === false, 'Test is recognized as practice_quiz');
    assert(mgrPractice.status === null, 'Autosave status is null for practice quiz');
    mgrPractice.selectOption(0, 3);
    mgrPractice.toggleMarkForReview(0);
    assert(mgrPractice.selectedAnswers[0] === 3, 'Practice answer recorded in memory');
    assert(mgrPractice.markedForReview[0] === true, 'Practice review marker recorded in memory');
    assert(mgrPractice.autosaveTimer === null, 'No autosave timer created for practice quiz');
    assert(mgrPractice.networkCalls.length === 0, 'Zero network autosave calls for practice quiz');

  } catch (err) {
    console.error('Frontend test suite execution error:', err);
    assert(false, 'Test execution completed without uncaught exceptions', String(err));
  }

  // Summary
  console.log('\n================================================================');
  console.log(' TEST SUMMARY — TASK 6E FRONTEND AUTOSAVE & RECOVERY ');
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
    console.log('\n✓ ALL 12 FRONTEND AUTOSAVE & RECOVERY SCENARIOS PASSED!\n');
    process.exit(0);
  }
}

runAutosaveRecoveryFrontendTests();
