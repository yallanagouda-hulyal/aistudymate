import { Server } from 'http';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { AIJob } from '../models/AIJob.js';
import { Flashcard, IFlashcard } from '../models/NoteAndSummary.js';
import { FlashcardReviewLog } from '../models/FlashcardReviewLog.js';
import { DocumentModel } from '../models/Document.js';
import { AIProviderService } from '../services/aiProvider.service.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { SpacedRepetitionService } from '../services/spacedRepetition.service.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { buildValidPdf } from './pdf-builder.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

async function runFlashcardTests(): Promise<void> {
  console.log('🧪 Starting Feature 4: AI Flashcards & SM-2 Engine Backend Tests...\n');

  env.AI_MOCK_MODE = true;

  await connectDatabase();
  const app = createApp();

  const TEST_PORT = 5124;
  const server: Server = app.listen(TEST_PORT);
  const authUrl = `http://127.0.0.1:${TEST_PORT}/api/auth`;
  const aiUrl = `http://127.0.0.1:${TEST_PORT}/api/ai`;

  // Track created resources for clean teardown
  const createdStudentIds: mongoose.Types.ObjectId[] = [];
  const createdDocIds: mongoose.Types.ObjectId[] = [];
  const createdJobIds: mongoose.Types.ObjectId[] = [];
  const createdCardIds: mongoose.Types.ObjectId[] = [];
  const createdLogIds: mongoose.Types.ObjectId[] = [];

  try {
    // -------------------------------------------------------------
    // SETUP: Register Student A & Student B, Upload Study Document
    // -------------------------------------------------------------
    const emailA = `flashcard_student_a_${Date.now()}@example.com`;
    const passwordA = 'Task4BPass!123';
    let cookieA = '';
    let studentAId = '';

    const resA = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ramesh Gowda',
        email: emailA,
        password: passwordA,
        preferredLanguage: 'English',
      }),
    });
    const cookieHeaderA = resA.headers.get('set-cookie');
    if (cookieHeaderA) cookieA = cookieHeaderA.split(';')[0];
    const dataA: any = await resA.json();
    studentAId = dataA.data.student._id;
    createdStudentIds.push(new mongoose.Types.ObjectId(studentAId));

    // Register Student B (for isolation tests)
    const emailB = `flashcard_student_b_${Date.now()}@example.com`;
    const passwordB = 'Task4BPass!123';
    let cookieB = '';
    let studentBId = '';

    const resB = await fetch(`${authUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ananya Sharma',
        email: emailB,
        password: passwordB,
        preferredLanguage: 'English',
      }),
    });
    const cookieHeaderB = resB.headers.get('set-cookie');
    if (cookieHeaderB) cookieB = cookieHeaderB.split(';')[0];
    const dataB: any = await resB.json();
    studentBId = dataB.data.student._id;
    createdStudentIds.push(new mongoose.Types.ObjectId(studentBId));

    // Create a 3-page verified study document for Student A
    const pdfBuffer = buildValidPdf(
      3,
      'Indian Polity: Part III Fundamental Rights. Article 14 establishes equality before law. Article 19 guarantees six basic democratic freedoms. Article 21 protects life and personal liberty, which cannot be suspended except by procedure established by law. Article 32 gives the right to constitutional remedies via writs.'
    );

    const docUploadResult = await DocumentProcessingService.processAndStoreDocument({
      studentId: studentAId,
      originalFileName: 'Indian_Polity_Fundamental_Rights.pdf',
      buffer: pdfBuffer,
    });
    const docAId = docUploadResult._id.toString();
    createdDocIds.push(new mongoose.Types.ObjectId(docAId));

    // -------------------------------------------------------------
    // SCENARIO 1: Flashcard model canonical BSON & default fields
    // -------------------------------------------------------------
    {
      const card = await Flashcard.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        deckName: 'Polity: Fundamental Rights',
        frontQuestion: 'What does Article 21 guarantee?',
        backAnswer: 'Protection of life and personal liberty.',
        explanation: 'Fundamental right under Part III.',
        difficulty: 'medium',
        language: 'en',
        pageReferences: [2],
      });
      createdCardIds.push(card._id as mongoose.Types.ObjectId);

      const rawCard = await Flashcard.collection.findOne({ _id: card._id });
      const passesCanonical =
        rawCard !== null &&
        String(rawCard.studentId) === studentAId &&
        rawCard.userId === undefined &&
        String(card.userId) === studentAId &&
        card.state === 'new' &&
        card.intervalDays === 1 &&
        card.easeFactor === 2.5 &&
        card.repetition === 0 &&
        card.reviewCount === 0 &&
        card.lapses === 0 &&
        card.isBookmarked === false;

      results.push({
        scenario: '1. Flashcard model enforces canonical studentId in BSON, userId virtual alias, and SM-2 defaults',
        passed: passesCanonical,
        details: `studentId=${rawCard?.studentId}, state=${card.state}, interval=${card.intervalDays}, EF=${card.easeFactor}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 2: SM-2 Initial Card Scheduling for all 4 ratings
    // -------------------------------------------------------------
    {
      const now = new Date('2026-01-01T12:00:00.000Z');

      // Rating 1: Again
      const againSched = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'again',
        repetition: 0,
        intervalDays: 1,
        easeFactor: 2.5,
        lapses: 0,
        state: 'new',
        reviewedAt: now,
      });

      // Rating 2: Hard
      const hardSched = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'hard',
        repetition: 0,
        intervalDays: 1,
        easeFactor: 2.5,
        lapses: 0,
        state: 'new',
        reviewedAt: now,
      });

      // Rating 3: Good
      const goodSched = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'good',
        repetition: 0,
        intervalDays: 1,
        easeFactor: 2.5,
        lapses: 0,
        state: 'new',
        reviewedAt: now,
      });

      // Rating 4: Easy
      const easySched = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'easy',
        repetition: 0,
        intervalDays: 1,
        easeFactor: 2.5,
        lapses: 0,
        state: 'new',
        reviewedAt: now,
      });

      const againValid =
        againSched.repetition === 0 &&
        againSched.intervalDays === 1 &&
        againSched.lapses === 1 &&
        againSched.easeFactor === 2.3 &&
        againSched.state === 'relearning';

      const hardValid =
        hardSched.repetition === 1 &&
        hardSched.intervalDays === 1 &&
        hardSched.easeFactor === 2.35 &&
        hardSched.state === 'learning';

      const goodValid =
        goodSched.repetition === 1 &&
        goodSched.intervalDays === 1 &&
        goodSched.easeFactor === 2.5 &&
        goodSched.state === 'learning';

      const easyValid =
        easySched.repetition === 1 &&
        easySched.intervalDays === 4 &&
        easySched.easeFactor === 2.65 &&
        easySched.state === 'review';

      results.push({
        scenario: '2. SM-2 Scheduling Engine correctly calculates initial review intervals and states for all 4 ratings',
        passed: againValid && hardValid && goodValid && easyValid,
        details: `again(I=${againSched.intervalDays},EF=${againSched.easeFactor}), hard(I=${hardSched.intervalDays},EF=${hardSched.easeFactor}), good(I=${goodSched.intervalDays},EF=${goodSched.easeFactor}), easy(I=${easySched.intervalDays},EF=${easySched.easeFactor})`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 3: SM-2 Graduated Reviews (repetition >= 2)
    // -------------------------------------------------------------
    {
      const now = new Date('2026-01-01T12:00:00.000Z');

      // Card with rep=2, interval=6, EF=2.5
      const hard2 = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'hard',
        repetition: 2,
        intervalDays: 6,
        easeFactor: 2.5,
        reviewedAt: now,
      });

      const good2 = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'good',
        repetition: 2,
        intervalDays: 6,
        easeFactor: 2.5,
        reviewedAt: now,
      });

      const easy2 = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'easy',
        repetition: 2,
        intervalDays: 6,
        easeFactor: 2.5,
        reviewedAt: now,
      });

      // Hard: round(6 * 1.2) = 7
      const hardPass = hard2.intervalDays === 7 && hard2.repetition === 3 && hard2.easeFactor === 2.35;
      // Good: round(6 * 2.5) = 15
      const goodPass = good2.intervalDays === 15 && good2.repetition === 3 && good2.easeFactor === 2.5;
      // Easy: round(6 * 2.5 * 1.3) = 20, EF=2.65
      const easyPass = easy2.intervalDays === 20 && easy2.repetition === 3 && easy2.easeFactor === 2.65;

      results.push({
        scenario: '3. SM-2 Graduated Reviews (rep>=2) scales intervals using 1.2x (Hard), EF (Good), and EF*1.3 (Easy)',
        passed: hardPass && goodPass && easyPass,
        details: `hard=${hard2.intervalDays}d, good=${good2.intervalDays}d, easy=${easy2.intervalDays}d`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 4: SM-2 Ease Factor Boundaries (1.3 min, 3.0 max)
    // -------------------------------------------------------------
    {
      // Ease factor clamped at MIN 1.3
      const minEF = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'again',
        repetition: 1,
        intervalDays: 5,
        easeFactor: 1.4,
      });

      // Ease factor clamped at MAX 3.0
      const maxEF = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'easy',
        repetition: 3,
        intervalDays: 20,
        easeFactor: 2.95,
      });

      const minPass = minEF.easeFactor === 1.3;
      const maxPass = maxEF.easeFactor === 3.0;

      results.push({
        scenario: '4. SM-2 Ease Factor respects absolute minimum of 1.3 and maximum cap of 3.0',
        passed: minPass && maxPass,
        details: `minClamped=${minEF.easeFactor}, maxClamped=${maxEF.easeFactor}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 5: UTC Date Handling and Interval Days addition
    // -------------------------------------------------------------
    {
      const baseDate = new Date('2026-06-15T08:30:00.000Z');
      const sched = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating: 'good',
        repetition: 1,
        intervalDays: 1,
        easeFactor: 2.5,
        reviewedAt: baseDate,
      });

      // rep 1 + good -> interval 6 days
      const expectedTime = baseDate.getTime() + 6 * 86400000;
      const actualTime = sched.nextReviewDate.getTime();
      const dateMathExact = expectedTime === actualTime;

      results.push({
        scenario: '5. SpacedRepetitionService calculates nextReviewDate accurately in UTC without timezone drift',
        passed: dateMathExact && sched.intervalDays === 6,
        details: `expected=${new Date(expectedTime).toISOString()}, actual=${sched.nextReviewDate.toISOString()}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 6: AIProviderService.generateFlashcards structured output
    // -------------------------------------------------------------
    {
      const { output, usage } = await AIProviderService.generateFlashcards({
        documentTitle: 'Fundamental Rights Study Guide',
        pages: [
          { pageNumber: 1, text: 'Article 14 guarantees equality before the law and equal protection.' },
          { pageNumber: 2, text: 'Article 19 guarantees six basic freedoms including speech and assembly.' },
          { pageNumber: 3, text: 'Article 21 guarantees protection of life and personal liberty.' },
        ],
        cardCount: 5,
        difficulty: 'medium',
        targetExam: 'UPSC',
      });

      const hasCards = Array.isArray(output.flashcards) && output.flashcards.length >= 3;
      const allCardsHaveFields = output.flashcards.every(
        (c) => c.frontQuestion && c.backAnswer && ['easy', 'medium', 'hard'].includes(c.difficulty)
      );
      const usageTokensValid = usage.totalTokens > 0 && usage.estimatedCost >= 0;

      results.push({
        scenario: '6. AIProviderService.generateFlashcards produces valid structured output with questions, answers, and token usage',
        passed: hasCards && allCardsHaveFields && usageTokensValid,
        details: `cardsCount=${output.flashcards.length}, totalTokens=${usage.totalTokens}, cost=$${usage.estimatedCost}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 7: Output validation rejects malformed & duplicate cards
    // -------------------------------------------------------------
    {
      let dupCaught = false;
      let emptyQCaught = false;

      // Duplicate question stems
      try {
        AIProviderService.validateAndSanitizeFlashcardsOutput(
          {
            deckName: 'Polity',
            flashcards: [
              { frontQuestion: 'What is Article 14?', backAnswer: 'Equality', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'what is article 14? ', backAnswer: 'Equal protection', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'What is Article 19?', backAnswer: 'Freedoms', difficulty: 'easy', pageReferences: [1] },
            ],
          },
          [1]
        );
      } catch (err: any) {
        dupCaught = err.message.includes('duplicate question stem');
      }

      // Empty question
      try {
        AIProviderService.validateAndSanitizeFlashcardsOutput(
          {
            deckName: 'Polity',
            flashcards: [
              { frontQuestion: '   ', backAnswer: 'Answer', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'What is Article 14?', backAnswer: 'Equality', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'What is Article 19?', backAnswer: 'Freedoms', difficulty: 'easy', pageReferences: [1] },
            ],
          },
          [1]
        );
      } catch (err: any) {
        emptyQCaught = true;
      }

      results.push({
        scenario: '7. validateAndSanitizeFlashcardsOutput rejects duplicate question stems and empty questions',
        passed: dupCaught && emptyQCaught,
        details: `dupCaught=${dupCaught}, emptyQCaught=${emptyQCaught}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 8: Strict English-only enforcement
    // -------------------------------------------------------------
    {
      let kannadaDeckRejected = false;
      let kannadaCardRejected = false;

      try {
        AIProviderService.validateAndSanitizeFlashcardsOutput(
          {
            deckName: 'ಸಂವಿಧಾನ ಅಧ್ಯಯನ (Constitution Study)',
            flashcards: [
              { frontQuestion: 'What is Article 14?', backAnswer: 'Equality', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'What is Article 19?', backAnswer: 'Freedoms', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'What is Article 21?', backAnswer: 'Life', difficulty: 'easy', pageReferences: [1] },
            ],
          },
          [1]
        );
      } catch (err: any) {
        kannadaDeckRejected = err.message.includes('non-English script detected in deckName');
      }

      try {
        AIProviderService.validateAndSanitizeFlashcardsOutput(
          {
            deckName: 'English Deck',
            flashcards: [
              { frontQuestion: 'ವಿಧಿಯ 14 ಎಂದರೇನು?', backAnswer: 'ಸಮಾನತೆ', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'What is Article 19?', backAnswer: 'Freedoms', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'What is Article 21?', backAnswer: 'Life', difficulty: 'easy', pageReferences: [1] },
            ],
          },
          [1]
        );
      } catch (err: any) {
        kannadaCardRejected = err.message.includes('non-English script detected');
      }

      results.push({
        scenario: '8. validateAndSanitizeFlashcardsOutput strictly enforces English-only content and rejects non-Latin scripts',
        passed: kannadaDeckRejected && kannadaCardRejected,
        details: `deckRejected=${kannadaDeckRejected}, cardRejected=${kannadaCardRejected}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 9: Citation Grounding & Zero-Fabrication Rule
    // -------------------------------------------------------------
    {
      let fabricatedCaught = false;

      try {
        AIProviderService.validateAndSanitizeFlashcardsOutput(
          {
            deckName: 'Polity Grounding',
            flashcards: [
              { frontQuestion: 'What is Article 14?', backAnswer: 'Equality', difficulty: 'easy', pageReferences: [1] },
              { frontQuestion: 'What is Article 19?', backAnswer: 'Freedoms', difficulty: 'easy', pageReferences: [99] }, // Page 99 out of bounds
              { frontQuestion: 'What is Article 21?', backAnswer: 'Life', difficulty: 'easy', pageReferences: [1] },
            ],
          },
          [1, 2, 3]
        );
      } catch (err: any) {
        fabricatedCaught = err.message.includes('Zero-fabrication citation rule violated');
      }

      results.push({
        scenario: '9. Critical Citation Rule: rejects fabricated page citations outside the document page range',
        passed: fabricatedCaught,
        details: `fabricatedCaught=${fabricatedCaught}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 10: Background Worker Retries & Idempotent Persistence
    // -------------------------------------------------------------
    {
      const retryJob = await AIJob.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        jobType: 'flashcards',
        configuration: {
          deckName: 'Idempotency Test Deck',
          cardCount: 4,
          difficulty: 'mixed',
          pageRange: { allPages: true },
        },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
        estimatedInputTokens: 1000,
        estimatedOutputTokens: 500,
        estimatedCost: 0.001,
      });
      createdJobIds.push(retryJob._id);

      // First worker execution
      const processed1 = await AIJobProcessorService.processJob(retryJob._id.toString());
      const countAfterRun1 = await Flashcard.countDocuments({ sourceJobId: retryJob._id });

      // Simulate a retry by resetting status to pending and clearing claim & resultId
      await AIJob.updateOne(
        { _id: retryJob._id },
        { $set: { status: 'pending', claimedBy: null, claimToken: null, resultId: null } }
      );

      // Second worker execution
      const processed2 = await AIJobProcessorService.processJob(retryJob._id.toString());
      const countAfterRun2 = await Flashcard.countDocuments({ sourceJobId: retryJob._id });

      const passedIdempotency =
        processed1?.status === 'completed' &&
        processed2?.status === 'completed' &&
        countAfterRun1 > 0 &&
        countAfterRun1 === countAfterRun2;

      // Clean up retryJob so subsequent scenarios can submit fresh jobs for docAId
      await Flashcard.deleteMany({ sourceJobId: retryJob._id });
      await AIJob.deleteOne({ _id: retryJob._id });

      results.push({
        scenario: '10. Background worker retries are idempotent and sourceJobId prevents duplicate Flashcard persistence',
        passed: passedIdempotency,
        details: `count1=${countAfterRun1}, count2=${countAfterRun2}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 11: Document Deletion Guard
    // -------------------------------------------------------------
    {
      // Create temporary document to delete during processing
      const tempBuffer = buildValidPdf(1, 'Temporary document to be deleted during generation.');
      const tempDoc = await DocumentProcessingService.processAndStoreDocument({
        studentId: studentAId,
        originalFileName: 'Temp_Doc_To_Delete.pdf',
        buffer: tempBuffer,
      });

      const doomedJob = await AIJob.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: tempDoc._id,
        jobType: 'flashcards',
        configuration: {
          deckName: 'Doomed Deck',
          cardCount: 3,
        },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
        estimatedInputTokens: 500,
        estimatedOutputTokens: 250,
        estimatedCost: 0.0005,
      });
      createdJobIds.push(doomedJob._id);

      // Process with hook deleting document before completion
      const result = await AIJobProcessorService.processJob(doomedJob._id.toString(), {
        onBeforeComplete: async () => {
          await DocumentModel.deleteOne({ _id: tempDoc._id });
        },
      });

      const orphanedCards = await Flashcard.find({ sourceJobId: doomedJob._id });
      const finalJob = await AIJob.findById(doomedJob._id);

      const passedDeletionSafety =
        (result === null || result?.status === 'failed') &&
        finalJob?.status === 'failed' &&
        orphanedCards.length === 0;

      results.push({
        scenario: '11. Document deletion during flashcard generation cancels the job safely and rolls back persisted cards',
        passed: passedDeletionSafety,
        details: `resultStatus=${result?.status}, jobStatus=${finalJob?.status}, orphanedCardsCount=${orphanedCards.length}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 12: Student Ownership Isolation (Returns 404 for Student B)
    // -------------------------------------------------------------
    {
      const privateCard = await Flashcard.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        deckName: 'Student A Private Deck',
        frontQuestion: 'Student A Secret Concept?',
        backAnswer: 'Secret Answer.',
        difficulty: 'easy',
        language: 'en',
      });
      createdCardIds.push(privateCard._id as mongoose.Types.ObjectId);

      // Student B attempts to GET Student A's card
      const getResB = await fetch(`${aiUrl}/flashcards/${privateCard._id}`, {
        headers: { Cookie: cookieB },
      });

      // Student B attempts to DELETE Student A's card
      const delResB = await fetch(`${aiUrl}/flashcards/${privateCard._id}`, {
        method: 'DELETE',
        headers: { Cookie: cookieB },
      });

      // Student A successfully retrieves card
      const getResA = await fetch(`${aiUrl}/flashcards/${privateCard._id}`, {
        headers: { Cookie: cookieA },
      });

      const passedIsolation = getResB.status === 404 && delResB.status === 404 && getResA.status === 200;

      results.push({
        scenario: '12. Student ownership isolation: Student B cannot read or delete Student A Flashcard (returns 404)',
        passed: passedIsolation,
        details: `getB=${getResB.status}, delB=${delResB.status}, getA=${getResA.status}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 13: Full REST API Lifecycle (generate -> list -> decks -> get -> update -> delete)
    // -------------------------------------------------------------
    {
      // 1. Generate
      const genRes = await fetch(`${aiUrl}/flashcards/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          documentId: docAId,
          deckName: 'REST Lifecycle Deck',
          cardCount: 4,
          difficulty: 'mixed',
        }),
      });
      const genData: any = await genRes.json();
      const jobId = genData.data.job._id;
      createdJobIds.push(new mongoose.Types.ObjectId(jobId));

      // Process job via worker (wait until completed)
      let jobRecord = await AIJob.findById(jobId);
      if (jobRecord?.status === 'pending') {
        await AIJobProcessorService.processJob(jobId);
      } else {
        // Wait for in-flight inline worker if running
        for (let i = 0; i < 20; i++) {
          jobRecord = await AIJob.findById(jobId);
          if (jobRecord?.status === 'completed' || jobRecord?.status === 'failed') break;
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }

      // 2. List
      const listRes = await fetch(`${aiUrl}/flashcards?deckName=REST%20Lifecycle%20Deck`, {
        headers: { Cookie: cookieA },
      });
      const listData: any = await listRes.json();
      const cards = listData.data?.flashcards || [];
      const targetCardId = cards[0]?._id;

      // 3. Decks Aggregation
      const decksRes = await fetch(`${aiUrl}/flashcards/decks`, {
        headers: { Cookie: cookieA },
      });
      const decksData: any = await decksRes.json();
      const hasDeck = decksData.data.decks.some((d: any) => d.deckName === 'REST Lifecycle Deck');

      // 4. Get by ID
      const getRes = await fetch(`${aiUrl}/flashcards/${targetCardId}`, {
        headers: { Cookie: cookieA },
      });

      // 5. Update (Bookmark)
      const updateRes = await fetch(`${aiUrl}/flashcards/${targetCardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({ isBookmarked: true }),
      });
      const updateData: any = await updateRes.json();

      // 6. Delete
      const delRes = await fetch(`${aiUrl}/flashcards/${targetCardId}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA },
      });

      const passedLifecycle =
        genRes.status === 202 &&
        listRes.status === 200 &&
        cards.length > 0 &&
        decksRes.status === 200 &&
        hasDeck &&
        getRes.status === 200 &&
        updateRes.status === 200 &&
        updateData.data.flashcard.isBookmarked === true &&
        delRes.status === 200;

      results.push({
        scenario: '13. Full REST API lifecycle (generate -> list -> decks -> get -> update -> delete) succeeds',
        passed: passedLifecycle,
        details: `gen=${genRes.status}, list=${cards.length}cards, hasDeck=${hasDeck}, updateBookmark=${updateData?.data?.flashcard?.isBookmarked}, del=${delRes.status}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 14: Review Submission Idempotency (Same submissionId)
    // -------------------------------------------------------------
    {
      const reviewTestCard = await Flashcard.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        deckName: 'Idempotency Review Deck',
        frontQuestion: 'What is Article 32?',
        backAnswer: 'Right to Constitutional Remedies.',
        difficulty: 'medium',
        language: 'en',
      });
      createdCardIds.push(reviewTestCard._id as mongoose.Types.ObjectId);

      const submissionKey = `sub-review-${Date.now()}`;

      // First review submission
      const reviewRes1 = await fetch(`${aiUrl}/flashcards/${reviewTestCard._id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          submissionId: submissionKey,
          rating: 'good',
          reviewDurationSeconds: 7,
        }),
      });
      const data1: any = await reviewRes1.json();

      // Second review submission with exact same submissionId
      const reviewRes2 = await fetch(`${aiUrl}/flashcards/${reviewTestCard._id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          submissionId: submissionKey,
          rating: 'good',
          reviewDurationSeconds: 7,
        }),
      });
      const data2: any = await reviewRes2.json();

      const totalLogs = await FlashcardReviewLog.countDocuments({
        studentId: studentAId,
        submissionId: submissionKey,
      });

      const passedReviewIdempotency =
        reviewRes1.status === 200 &&
        reviewRes2.status === 200 &&
        data1.data.isDuplicate === false &&
        data2.data.isDuplicate === true &&
        totalLogs === 1;

      results.push({
        scenario: '14. Review submission idempotency: retrying exact same submissionId does not duplicate review logs',
        passed: passedReviewIdempotency,
        details: `res1=${data1.data.isDuplicate}, res2=${data2.data.isDuplicate}, totalLogsInMongo=${totalLogs}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 15: Due-Card Revision Queue Retrieval
    // -------------------------------------------------------------
    {
      // Create one overdue card and one future card
      const overdueCard = await Flashcard.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        deckName: 'Due Queue Deck',
        frontQuestion: 'Overdue Question?',
        backAnswer: 'Overdue Answer.',
        difficulty: 'easy',
        language: 'en',
        nextReviewDate: new Date(Date.now() - 86400000), // Yesterday
      });
      createdCardIds.push(overdueCard._id as mongoose.Types.ObjectId);

      const futureCard = await Flashcard.create({
        studentId: new mongoose.Types.ObjectId(studentAId),
        documentId: new mongoose.Types.ObjectId(docAId),
        deckName: 'Due Queue Deck',
        frontQuestion: 'Future Question?',
        backAnswer: 'Future Answer.',
        difficulty: 'easy',
        language: 'en',
        nextReviewDate: new Date(Date.now() + 86400000 * 7), // 7 days later
      });
      createdCardIds.push(futureCard._id as mongoose.Types.ObjectId);

      const dueRes = await fetch(`${aiUrl}/flashcards/due?deckName=Due%20Queue%20Deck`, {
        headers: { Cookie: cookieA },
      });
      const dueData: any = await dueRes.json();
      const dueCards = dueData.data.dueCards;

      const overduePresent = dueCards.some((c: any) => c._id === overdueCard._id.toString());
      const futureAbsent = !dueCards.some((c: any) => c._id === futureCard._id.toString());

      results.push({
        scenario: '15. Due-card revision queue (/due) retrieves only cards where nextReviewDate <= now',
        passed: dueRes.status === 200 && overduePresent && futureAbsent,
        details: `overdueFound=${overduePresent}, futureExcluded=${futureAbsent}, dueCount=${dueCards.length}`,
      });
    }

    // -------------------------------------------------------------
    // SCENARIO 16: Flashcard Provider Timeout Configuration
    // -------------------------------------------------------------
    {
      const flashcardTimeout = AIProviderService.FLASHCARD_PROVIDER_TIMEOUT_MS;
      const mindMapTimeout = AIProviderService.MINDMAP_PROVIDER_TIMEOUT_MS;
      const globalTimeout = env.AI_PROVIDER_TIMEOUT_MS;

      const isFlashcard120s = flashcardTimeout === 120000;
      const isMindMap180s = mindMapTimeout === 180000;
      const isGlobal60s = globalTimeout === 60000;

      results.push({
        scenario: '16. AIProviderService configures 120-second timeout specific to flashcards without affecting other modules',
        passed: isFlashcard120s && isMindMap180s && isGlobal60s,
        details: `flashcardTimeout=${flashcardTimeout}ms, mindMapTimeout=${mindMapTimeout}ms, globalTimeout=${globalTimeout}ms`,
      });
    }
  } catch (err: unknown) {
    console.error('Test execution failed with unexpected error:', err);
    results.push({
      scenario: 'Test Suite Execution',
      passed: false,
      details: err instanceof Error ? err.message : String(err),
    });
  } finally {
    // Teardown created resources
    if (createdLogIds.length > 0) {
      await FlashcardReviewLog.deleteMany({ _id: { $in: createdLogIds } });
    }
    if (createdCardIds.length > 0) {
      await Flashcard.deleteMany({ _id: { $in: createdCardIds } });
    }
    if (createdJobIds.length > 0) {
      await AIJob.deleteMany({ _id: { $in: createdJobIds } });
    }
    if (createdDocIds.length > 0) {
      await DocumentModel.deleteMany({ _id: { $in: createdDocIds } });
    }
    server.close();
    await disconnectDatabase();
    console.log('MongoDB disconnected cleanly.\n');
  }

  // Print Summary Table
  console.log('======================================================');
  console.log('       FEATURE 4: AI FLASHCARDS TEST RESULTS');
  console.log('======================================================');
  let passCount = 0;
  for (const r of results) {
    const symbol = r.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${symbol} - ${r.scenario}`);
    if (r.details) {
      console.log(`         Details: ${r.details}`);
    }
    if (r.passed) passCount++;
  }
  console.log('======================================================');
  console.log(`Total: ${results.length} | Passed: ${passCount} | Failed: ${results.length - passCount}`);
  console.log('======================================================\n');

  if (passCount !== results.length) {
    process.exit(1);
  }
}

runFlashcardTests();
