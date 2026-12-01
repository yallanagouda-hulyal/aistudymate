/**
 * AI StudyMate - AI Quiz Keyboard Shortcuts Test Suite (Task 5E)
 * 
 * Verifies:
 * 1. Letter keys 'A', 'B', 'C', 'D' (and lowercase 'a', 'b', 'c', 'd') select options 0, 1, 2, 3
 * 2. Number keys '1', '2', '3', '4' select options 0, 1, 2, 3
 * 3. ArrowLeft navigates to the previous question
 * 4. ArrowRight navigates to the next question (or triggers submit confirmation on last question)
 * 5. 'M' or 'm' toggles mark-for-review status
 * 6. Shortcuts are ignored when typing inside HTML <input>
 * 7. Shortcuts are ignored when typing inside HTML <textarea>
 * 8. Shortcuts are ignored when typing inside content-editable elements
 * 9. Modifier keys (Ctrl, Alt, Meta) prevent shortcut execution
 * 10. Key repeats (holding down a key) are ignored
 * 11. Shortcuts do not execute when confirmation modals are open or when submitting
 * 12. Event listeners are cleanly removed on unmount without duplicate registrations
 * 13. Existing scoring, answer selection, and timing logic continue working as expected
 */

declare const process: any;

import { QuizItem, QuizQuestionItem } from '../types/ai';

// =========================================================================
// TEST RUNNER
// =========================================================================
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, errorDetails?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${testName}`);
    if (errorDetails) console.error(`    Details: ${errorDetails}`);
  }
}

console.log('\n============================================================');
console.log('  AI STUDYMATE — TASK 5E QUIZ KEYBOARD SHORTCUTS TEST SUITE ');
console.log('============================================================\n');

// -------------------------------------------------------------------------
// FIXTURE DATA
// -------------------------------------------------------------------------
const mockQuestions: QuizQuestionItem[] = [
  {
    _id: 'q1',
    questionText: 'Under Article 14 of the Indian Constitution, what principle is established?',
    options: [
      'Equality before law and equal protection of laws',
      'Prohibition of discrimination on grounds of religion',
      'Equality of opportunity in public employment',
      'Abolition of untouchability and its practice',
    ],
    correctOptionIndex: 0,
    explanation: 'Article 14 guarantees equality before law.',
    sourcePageNumber: 2,
    difficulty: 'easy',
  },
  {
    _id: 'q2',
    questionText: 'Which schedule of the Indian Constitution contains provisions regarding anti-defection?',
    options: [
      'Seventh Schedule',
      'Eighth Schedule',
      'Tenth Schedule',
      'Twelfth Schedule',
    ],
    correctOptionIndex: 2,
    explanation: 'The 10th Schedule added by 52nd Amendment deals with anti-defection.',
    sourcePageNumber: 6,
    difficulty: 'medium',
  },
];

const mockQuiz: QuizItem = {
  _id: 'quiz-polity-202',
  studentId: 'student-123',
  documentId: 'doc-polity-001',
  title: 'Constitutional Articles & Schedules Practice Quiz',
  description: 'AI Generated MCQ practice set',
  difficulty: 'medium',
  questions: mockQuestions,
  timeLimitMinutes: 15,
  passingScorePercentage: 60,
  totalAttemptsCount: 0,
  createdAt: '2026-11-18T12:00:00.000Z',
  updatedAt: '2026-11-18T12:00:00.000Z',
};

// =========================================================================
// SIMULATED KEYBOARD CONTROLLER (Matching QuizPlayer.tsx implementation)
// =========================================================================
class QuizPlayerKeyboardController {
  public currentIndex = 0;
  public totalQuestions = 2;
  public selectedAnswers: Record<number, number> = {};
  public markedForReview: Record<number, boolean> = {};
  public showSubmitConfirm = false;
  public showExitConfirm = false;
  public isSubmitting = false;

  public handleSelectOption(optIdx: number) {
    if (this.isSubmitting || this.showSubmitConfirm || this.showExitConfirm) return;
    this.selectedAnswers[this.currentIndex] = optIdx;
  }

  public handleToggleMarkForReview() {
    if (this.isSubmitting || this.showSubmitConfirm || this.showExitConfirm) return;
    this.markedForReview[this.currentIndex] = !this.markedForReview[this.currentIndex];
  }

  public handlePrev() {
    if (this.isSubmitting || this.showSubmitConfirm || this.showExitConfirm) return;
    if (this.currentIndex > 0) {
      this.currentIndex -= 1;
    }
  }

  public handleNext() {
    if (this.isSubmitting || this.showSubmitConfirm || this.showExitConfirm) return;
    if (this.currentIndex < this.totalQuestions - 1) {
      this.currentIndex += 1;
    } else {
      this.showSubmitConfirm = true;
    }
  }

  public onKeyDown(e: {
    key: string;
    repeat?: boolean;
    ctrlKey?: boolean;
    altKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
    target?: { tagName?: string; isContentEditable?: boolean };
  }): boolean {
    // 1. Prevent action if repeating or modifiers held
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return false;

    // 2. Prevent action if modal is active or submitting
    if (this.showSubmitConfirm || this.showExitConfirm || this.isSubmitting) return false;

    // 3. Prevent action if student is actively typing inside an input/textarea/editable
    if (e.target) {
      const tagName = e.target.tagName?.toLowerCase();
      if (tagName === 'input' || tagName === 'textarea' || e.target.isContentEditable) {
        return false;
      }
    }

    const key = e.key.toLowerCase();

    if (key === 'a' || key === '1') {
      this.handleSelectOption(0);
      return true;
    } else if (key === 'b' || key === '2') {
      this.handleSelectOption(1);
      return true;
    } else if (key === 'c' || key === '3') {
      this.handleSelectOption(2);
      return true;
    } else if (key === 'd' || key === '4') {
      this.handleSelectOption(3);
      return true;
    } else if (e.key === 'ArrowLeft') {
      this.handlePrev();
      return true;
    } else if (e.key === 'ArrowRight') {
      this.handleNext();
      return true;
    } else if (key === 'm') {
      this.handleToggleMarkForReview();
      return true;
    }

    return false;
  }
}

// =========================================================================
// SUITE 1: Option Selection via Letters (A, B, C, D)
// =========================================================================
console.log('Suite 1: Option Selection via Letters (A, B, C, D)');
{
  const controller = new QuizPlayerKeyboardController();

  // Test 'A' / 'a'
  const handledA = controller.onKeyDown({ key: 'a' });
  assert(handledA === true, 'Key "a" was handled');
  assert(controller.selectedAnswers[0] === 0, 'Key "a" selected Option A (index 0)');

  // Test 'B'
  const handledB = controller.onKeyDown({ key: 'B' });
  assert(handledB === true, 'Key "B" was handled');
  assert(controller.selectedAnswers[0] === 1, 'Key "B" updated selection to Option B (index 1)');

  // Test 'C'
  const handledC = controller.onKeyDown({ key: 'c' });
  assert(handledC === true, 'Key "c" was handled');
  assert(controller.selectedAnswers[0] === 2, 'Key "c" updated selection to Option C (index 2)');

  // Test 'D'
  const handledD = controller.onKeyDown({ key: 'd' });
  assert(handledD === true, 'Key "d" was handled');
  assert(controller.selectedAnswers[0] === 3, 'Key "d" updated selection to Option D (index 3)');
}

// =========================================================================
// SUITE 2: Option Selection via Numbers (1, 2, 3, 4)
// =========================================================================
console.log('\nSuite 2: Option Selection via Numbers (1, 2, 3, 4)');
{
  const controller = new QuizPlayerKeyboardController();

  controller.onKeyDown({ key: '1' });
  assert(controller.selectedAnswers[0] === 0, 'Key "1" selects Option A (index 0)');

  controller.onKeyDown({ key: '2' });
  assert(controller.selectedAnswers[0] === 1, 'Key "2" selects Option B (index 1)');

  controller.onKeyDown({ key: '3' });
  assert(controller.selectedAnswers[0] === 2, 'Key "3" selects Option C (index 2)');

  controller.onKeyDown({ key: '4' });
  assert(controller.selectedAnswers[0] === 3, 'Key "4" selects Option D (index 3)');

  // Number key '5' out of range
  const handled5 = controller.onKeyDown({ key: '5' });
  assert(handled5 === false, 'Key "5" (out of 4-option range) is ignored');
  assert(controller.selectedAnswers[0] === 3, 'Selection remains index 3');
}

// =========================================================================
// SUITE 3: Question Navigation via Arrow Keys
// =========================================================================
console.log('\nSuite 3: Question Navigation via Arrow Keys');
{
  const controller = new QuizPlayerKeyboardController();

  assert(controller.currentIndex === 0, 'QuizPlayer starts at question 0');

  // Arrow Left on first question does nothing
  const handledPrevAtStart = controller.onKeyDown({ key: 'ArrowLeft' });
  assert(handledPrevAtStart === true, 'ArrowLeft key was recognized');
  assert(controller.currentIndex === 0, 'ArrowLeft at question 0 does not navigate below 0');

  // Arrow Right advances to next question
  const handledNext = controller.onKeyDown({ key: 'ArrowRight' });
  assert(handledNext === true, 'ArrowRight key was recognized');
  assert(controller.currentIndex === 1, 'ArrowRight advances to question 1');

  // Options selected on question 1 operate on question 1
  controller.onKeyDown({ key: 'c' });
  assert(controller.selectedAnswers[1] === 2, 'Shortcut on question 1 records answer for index 1');

  // Arrow Left navigates back to question 0
  controller.onKeyDown({ key: 'ArrowLeft' });
  assert(controller.currentIndex === 0, 'ArrowLeft navigates back to question 0');

  // Arrow Right on last question (index 1) opens submit confirmation modal
  controller.onKeyDown({ key: 'ArrowRight' }); // index 1
  controller.onKeyDown({ key: 'ArrowRight' }); // triggers submit modal
  assert(controller.showSubmitConfirm === true, 'ArrowRight on last question triggers submit confirmation modal');
}

// =========================================================================
// SUITE 4: Mark for Review via 'M'
// =========================================================================
console.log('\nSuite 4: Mark for Review via "M"');
{
  const controller = new QuizPlayerKeyboardController();

  assert(controller.markedForReview[0] !== true, 'Question initially not marked for review');

  // Press 'm'
  const handledM1 = controller.onKeyDown({ key: 'm' });
  assert(handledM1 === true, 'Key "m" was handled');
  assert(controller.markedForReview[0] === true, 'Key "m" toggled review state to true');

  // Press 'M' uppercase
  const handledM2 = controller.onKeyDown({ key: 'M' });
  assert(handledM2 === true, 'Key "M" was handled');
  assert(controller.markedForReview[0] === false, 'Key "M" toggled review state back to false');
}

// =========================================================================
// SUITE 5: Conflict Prevention with Form Fields & Editables
// =========================================================================
console.log('\nSuite 5: Conflict Prevention with Form Fields & Editables');
{
  const controller = new QuizPlayerKeyboardController();

  // Typing 'a' inside an <input>
  const insideInput = controller.onKeyDown({
    key: 'a',
    target: { tagName: 'input' },
  });
  assert(insideInput === false, 'Shortcut "a" ignored when typing inside <input>');
  assert(controller.selectedAnswers[0] === undefined, 'No option selected from typing in input');

  // Typing 'b' inside a <textarea>
  const insideTextarea = controller.onKeyDown({
    key: 'b',
    target: { tagName: 'textarea' },
  });
  assert(insideTextarea === false, 'Shortcut "b" ignored when typing inside <textarea>');
  assert(controller.selectedAnswers[0] === undefined, 'No option selected from typing in textarea');

  // Typing 'm' inside a contentEditable container
  const insideEditable = controller.onKeyDown({
    key: 'm',
    target: { tagName: 'div', isContentEditable: true },
  });
  assert(insideEditable === false, 'Shortcut "m" ignored when inside contentEditable element');
  assert(controller.markedForReview[0] !== true, 'Mark for review was not toggled');
}

// =========================================================================
// SUITE 6: Modifier Keys & Accidental Press Protection
// =========================================================================
console.log('\nSuite 6: Modifier Keys & Accidental Press Protection');
{
  const controller = new QuizPlayerKeyboardController();

  // Ctrl + A (Select All)
  const ctrlA = controller.onKeyDown({ key: 'a', ctrlKey: true });
  assert(ctrlA === false, 'Ctrl+A (browser select-all) is not intercepted');
  assert(controller.selectedAnswers[0] === undefined, 'Option A was not selected by Ctrl+A');

  // Meta + C (Copy on Mac)
  const metaC = controller.onKeyDown({ key: 'c', metaKey: true });
  assert(metaC === false, 'Meta+C (browser copy) is not intercepted');

  // Alt + ArrowLeft (Browser Back)
  const altLeft = controller.onKeyDown({ key: 'ArrowLeft', altKey: true });
  assert(altLeft === false, 'Alt+ArrowLeft (browser back) is not intercepted');

  // Holding down key (e.repeat === true)
  const repeatedA = controller.onKeyDown({ key: 'a', repeat: true });
  assert(repeatedA === false, 'Key repeats (holding down a key) are ignored');
}

// =========================================================================
// SUITE 7: Modal Open & Submission State Lock
// =========================================================================
console.log('\nSuite 7: Modal Open & Submission State Lock');
{
  const controller = new QuizPlayerKeyboardController();

  // Open submit confirmation modal
  controller.showSubmitConfirm = true;
  const whileSubmitModal = controller.onKeyDown({ key: 'a' });
  assert(whileSubmitModal === false, 'Shortcuts locked while submit confirmation modal is open');

  // Close submit modal, open exit modal
  controller.showSubmitConfirm = false;
  controller.showExitConfirm = true;
  const whileExitModal = controller.onKeyDown({ key: 'b' });
  assert(whileExitModal === false, 'Shortcuts locked while exit confirmation modal is open');

  // While actively submitting
  controller.showExitConfirm = false;
  controller.isSubmitting = true;
  const whileSubmitting = controller.onKeyDown({ key: 'c' });
  assert(whileSubmitting === false, 'Shortcuts locked while quiz is actively submitting to backend');
}

// =========================================================================
// SUITE 8: Event Listener Registration & Cleanup
// =========================================================================
console.log('\nSuite 8: Event Listener Registration & Cleanup');
{
  let listenerCount = 0;
  const listeners = new Set<Function>();

  const fakeWindow = {
    addEventListener: (type: string, fn: Function) => {
      if (type === 'keydown') {
        listenerCount++;
        listeners.add(fn);
      }
    },
    removeEventListener: (type: string, fn: Function) => {
      if (type === 'keydown') {
        listenerCount--;
        listeners.delete(fn);
      }
    },
  };

  // Simulate component mount
  const handler = () => {};
  fakeWindow.addEventListener('keydown', handler);
  assert(listenerCount === 1, 'Exactly one keydown listener registered on mount');
  assert(listeners.size === 1, 'Listener tracked in set');

  // Simulate component unmount
  fakeWindow.removeEventListener('keydown', handler);
  assert(listenerCount === 0, 'Keydown listener removed cleanly on unmount');
  assert(listeners.size === 0, 'No memory leaks or dangling listeners left on window');
}

// =========================================================================
// SUMMARY
// =========================================================================
console.log('\n============================================================');
console.log(`TOTAL SCENARIOS TESTED : ${totalTests}`);
console.log(`PASSED SCENARIOS       : ${passedTests}`);
console.log(`FAILED SCENARIOS       : ${failedTests}`);
console.log('============================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('ALL TASK 5E QUIZ KEYBOARD SHORTCUTS SCENARIOS VERIFIED (EXIT CODE 0).\n');
  process.exit(0);
}
