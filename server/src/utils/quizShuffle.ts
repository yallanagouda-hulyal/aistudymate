/**
 * AI StudyMate — Quiz Shuffling Engine (Server Utility)
 * Supports question and answer-option shuffling for quiz retakes while preserving:
 * - Original question IDs
 * - Verified source page citations
 * - Explanations and difficulty ratings
 * - Authoritative backend scoring mappings
 * - Immutability of original stored quiz and previous attempts
 */

export interface ShuffledQuestionItem {
  questionId: string;
  questionText: string;
  options: string[];
  correctOptionIndex?: number;
  explanation?: string;
  sourcePageNumber: number;
  difficulty: 'easy' | 'medium' | 'hard';
  originalQuestionIndex: number;
  optionOriginalIndices: number[]; // optionOriginalIndices[displayedOptIdx] = originalOptIdx
}

export interface ShuffledQuizResult {
  questions: ShuffledQuestionItem[];
  isShuffled: boolean;
}

export interface MappedAnswerSubmission {
  questionIndex: number; // Canonical original index
  questionId: string;
  selectedOptionIndex: number; // Canonical original option index
}

/**
 * Deterministic Pseudo-Random Number Generator (Mulberry32) for reproducible tests
 */
export function createDeterministicRng(seed: number = 42): () => number {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Modern Fisher-Yates array shuffle using injected or standard random generator.
 * Returns both the shuffled array and the index mapping: indices[newIdx] = oldIdx.
 */
export function shuffleArray<T>(
  array: readonly T[],
  rng: () => number = Math.random
): {
  shuffled: T[];
  indices: number[]; // indices[newIdx] = oldIdx
} {
  const n = array.length;
  const indices = Array.from({ length: n }, (_, i) => i);

  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = indices[i];
    indices[i] = indices[j];
    indices[j] = temp;
  }

  const shuffled = indices.map((oldIdx) => array[oldIdx]);
  return { shuffled, indices };
}

/**
 * Shuffles options for an individual question while safely remapping correctOptionIndex
 * if present, without mutating the original question.
 */
export function shuffleQuestionOptions<
  T extends {
    questionId: string;
    questionText: string;
    options: string[];
    correctOptionIndex?: number;
    explanation?: string;
    sourcePageNumber: number;
    difficulty: 'easy' | 'medium' | 'hard';
  }
>(
  question: T,
  originalQuestionIndex: number,
  rng: () => number = Math.random
): ShuffledQuestionItem {
  const { shuffled: shuffledOptions, indices: optionOriginalIndices } = shuffleArray(
    question.options,
    rng
  );

  // If correctOptionIndex is present (e.g. after submission or in tests),
  // find where that original index moved in the shuffled options array.
  let remappedCorrectOptionIndex: number | undefined = undefined;
  if (typeof question.correctOptionIndex === 'number') {
    remappedCorrectOptionIndex = optionOriginalIndices.indexOf(question.correctOptionIndex);
  }

  return {
    ...question,
    options: shuffledOptions,
    correctOptionIndex: remappedCorrectOptionIndex,
    explanation: question.explanation,
    sourcePageNumber: question.sourcePageNumber,
    difficulty: question.difficulty,
    originalQuestionIndex,
    optionOriginalIndices,
  };
}

/**
 * Shuffles questions and/or answer-options for a quiz retake session.
 * Guarantees that the input array and objects are never mutated.
 */
export function shuffleQuizForRetake<
  T extends {
    questionId: string;
    questionText: string;
    options: string[];
    correctOptionIndex?: number;
    explanation?: string;
    sourcePageNumber: number;
    difficulty: 'easy' | 'medium' | 'hard';
  }
>(
  questions: readonly T[],
  options: {
    shuffleQuestions?: boolean;
    shuffleOptions?: boolean;
    rng?: () => number;
  } = {}
): ShuffledQuizResult {
  const {
    shuffleQuestions = true,
    shuffleOptions = true,
    rng = Math.random,
  } = options;

  if (!questions || questions.length === 0) {
    return { questions: [], isShuffled: false };
  }

  // 1. Determine question order
  let questionOrderIndices: number[];
  if (shuffleQuestions && questions.length > 1) {
    const res = shuffleArray(questions, rng);
    questionOrderIndices = res.indices;
  } else {
    questionOrderIndices = Array.from({ length: questions.length }, (_, i) => i);
  }

  // 2. Build shuffled questions with option permutations
  const shuffledQuestions: ShuffledQuestionItem[] = questionOrderIndices.map((origQIdx) => {
    const origQuestion = questions[origQIdx];
    if (shuffleOptions && origQuestion.options && origQuestion.options.length > 1) {
      return shuffleQuestionOptions(origQuestion, origQIdx, rng);
    } else {
      return {
        ...origQuestion,
        options: [...origQuestion.options],
        originalQuestionIndex: origQIdx,
        optionOriginalIndices: Array.from({ length: origQuestion.options.length }, (_, i) => i),
      };
    }
  });

  return {
    questions: shuffledQuestions,
    isShuffled: shuffleQuestions || shuffleOptions,
  };
}

/**
 * Maps student displayed answers back to authoritative canonical question and option identities.
 * selectedAnswers is a record of [displayedQuestionIndex]: displayedOptionIndex.
 */
export function mapSubmissionAnswers(
  selectedAnswers: Record<number, number>,
  shuffledQuestions: ShuffledQuestionItem[]
): MappedAnswerSubmission[] {
  return Object.entries(selectedAnswers).map(([dispIdxStr, dispOptIdx]) => {
    const dispIdx = parseInt(dispIdxStr, 10);
    const q = shuffledQuestions[dispIdx];

    if (!q) {
      return {
        questionIndex: dispIdx,
        questionId: '',
        selectedOptionIndex: dispOptIdx,
      };
    }

    const origQIdx = q.originalQuestionIndex !== undefined ? q.originalQuestionIndex : dispIdx;
    const origOptIdx =
      q.optionOriginalIndices && q.optionOriginalIndices[dispOptIdx] !== undefined
        ? q.optionOriginalIndices[dispOptIdx]
        : dispOptIdx;

    return {
      questionIndex: origQIdx,
      questionId: q.questionId,
      selectedOptionIndex: origOptIdx,
    };
  });
}
