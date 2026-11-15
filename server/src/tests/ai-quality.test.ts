import { Server } from 'http';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Quiz } from '../models/Quiz.js';
import { AIProviderService } from '../services/aiProvider.service.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { buildValidPdf } from './pdf-builder.js';
import { generateToken, AUTH_COOKIE_NAME } from '../utils/token.js';
import { env } from '../config/env.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function recordResult(scenario: string, passed: boolean, details?: string) {
  results.push({ scenario, passed, details });
}

const sampleStudyPages = [
  {
    pageNumber: 1,
    text: 'Fundamental Rights in the Constitution of India are enshrined in Part III (Articles 12 to 35). Article 14 guarantees equality before the law and equal protection of the laws within the territory of India.',
  },
  {
    pageNumber: 2,
    text: 'Article 21 protects life and personal liberty. Article 32 provides the right to constitutional remedies, empowering the Supreme Court to issue writs including Habeas Corpus, Mandamus, Prohibition, Certiorari, and Quo-Warranto.',
  },
];

async function runAIQualityTests() {
  console.log('🧪 Starting Task 1E AI Generation Quality, Accuracy & Output Validation Tests...\n');

  env.AI_MOCK_MODE = true;
  await connectDatabase();

  const app = createApp();
  const TEST_PORT = 5098;
  const server: Server = app.listen(TEST_PORT);
  const baseUrl = `http://127.0.0.1:${TEST_PORT}/api`;

  await Student.deleteMany({ email: /ai_qual_test_.*@example\.com/ });

  try {
    const studentA = await Student.create({
      name: 'Quality Student A',
      email: `ai_qual_test_a_${Date.now()}@example.com`,
      password: 'hashed_password_placeholder',
      onboardingCompleted: true,
      targetExams: ['ssc'],
      dailyStudyGoal: 60,
    });
    const tokenA = generateToken(studentA._id.toString());
    const cookieA = `${AUTH_COOKIE_NAME}=${tokenA}`;

    const studentB = await Student.create({
      name: 'Quality Student B',
      email: `ai_qual_test_b_${Date.now()}@example.com`,
      password: 'hashed_password_placeholder',
      onboardingCompleted: true,
      targetExams: ['upsc'],
      dailyStudyGoal: 60,
    });
    const tokenB = generateToken(studentB._id.toString());
    const cookieB = `${AUTH_COOKIE_NAME}=${tokenB}`;

    const pdfBuffer = buildValidPdf(
      2,
      'Indian Polity and Constitutional Framework for Competitive Examinations. Part III Fundamental Rights Articles 12 to 35, Equality before Law Article 14, Protection of Life and Personal Liberty Article 21, and Constitutional Remedies Article 32.'
    );
    const docA = await DocumentProcessingService.processAndStoreDocument({
      studentId: studentA._id.toString(),
      originalFileName: 'Polity_Quality_Study_Guide.pdf',
      buffer: pdfBuffer,
    });

    // =========================================================================
    // Scenario 1: Valid structured AI response (Notes, Summary, and Quiz)
    // =========================================================================
    {
      const validNoteRes = await AIProviderService.generateNotes({
        documentTitle: 'Polity_Quality_Study_Guide.pdf',
        pages: sampleStudyPages,
        noteType: 'detailed',
        targetExam: 'ssc',
      });

      const validSummaryRes = await AIProviderService.generateSummary({
        documentTitle: 'Polity_Quality_Study_Guide.pdf',
        pages: sampleStudyPages,
        summaryType: 'short',
        targetExam: 'ssc',
      });

      const validQuizRes = await AIProviderService.generateQuiz({
        documentTitle: 'Polity_Quality_Study_Guide.pdf',
        pages: sampleStudyPages,
        numQuestions: 5,
        difficulty: 'medium',
        targetExam: 'ssc',
      });

      const passed =
        validNoteRes.output.title.length >= 3 &&
        validNoteRes.output.content.length >= 40 &&
        validNoteRes.output.pageReferences.every((p) => p === 1 || p === 2) &&
        validSummaryRes.output.keyTakeaways.length >= 1 &&
        validSummaryRes.output.pageReferences.every((p) => p === 1 || p === 2) &&
        validQuizRes.output.questions.length === 5 &&
        validQuizRes.output.questions.every(
          (q) =>
            q.options.length === 4 &&
            q.correctOptionIndex >= 0 &&
            q.correctOptionIndex <= 3 &&
            (q.sourcePageNumber === 1 || q.sourcePageNumber === 2)
        );

      recordResult(
        '1. Valid structured AI response passes schema, quality, and citation checks',
        passed,
        `Note refs=[${validNoteRes.output.pageReferences}], Summary takeaways=${validSummaryRes.output.keyTakeaways.length}, Quiz questions=${validQuizRes.output.questions.length}`
      );
    }

    // =========================================================================
    // Scenario 2: Malformed JSON rejection
    // =========================================================================
    {
      let rejectedTruncated = false;
      let rejectedEmpty = false;
      let rejectedArrayRoot = false;

      try {
        AIProviderService.parseJsonSafely('{"title": "Incomplete JSON", "content": "Unclosed string');
      } catch (err: any) {
        rejectedTruncated = err.message.includes('Malformed AI JSON response');
      }

      try {
        AIProviderService.parseJsonSafely('   ');
      } catch (err: any) {
        rejectedEmpty = err.message.includes('Malformed AI JSON response');
      }

      try {
        AIProviderService.parseJsonSafely('[{"title": "Array instead of object"}]');
      } catch (err: any) {
        rejectedArrayRoot = err.message.includes('root payload must be a JSON object');
      }

      const passed = rejectedTruncated && rejectedEmpty && rejectedArrayRoot;
      recordResult(
        '2. Malformed JSON responses (truncated, empty, non-object root) are strictly rejected',
        passed,
        `truncated=${rejectedTruncated}, empty=${rejectedEmpty}, arrayRoot=${rejectedArrayRoot}`
      );
    }

    // =========================================================================
    // Scenario 3: Missing required fields rejection
    // =========================================================================
    {
      let noteMissingContentRejected = false;
      let summaryMissingTakeawaysRejected = false;
      let quizMissingQuestionsRejected = false;

      try {
        AIProviderService.validateAndSanitizeNoteOutput(
          { title: 'Valid Title Only' }, // missing content
          [1, 2]
        );
      } catch {
        noteMissingContentRejected = true;
      }

      try {
        AIProviderService.validateAndSanitizeSummaryOutput(
          {
            title: 'Summary Without Takeaways',
            content:
              'This is a long enough summary paragraph describing constitutional articles and rights in detail.',
            keyTakeaways: [], // empty takeaways array violates min(1)
          },
          [1, 2]
        );
      } catch {
        summaryMissingTakeawaysRejected = true;
      }

      try {
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Quiz Missing Questions' }, // missing questions array
          [1, 2],
          5
        );
      } catch {
        quizMissingQuestionsRejected = true;
      }

      const passed =
        noteMissingContentRejected &&
        summaryMissingTakeawaysRejected &&
        quizMissingQuestionsRejected;

      recordResult(
        '3. Missing required fields in Note, Summary, or Quiz payloads are rejected',
        passed,
        `noteMissingContent=${noteMissingContentRejected}, summaryMissingTakeaways=${summaryMissingTakeawaysRejected}, quizMissingQuestions=${quizMissingQuestionsRejected}`
      );
    }

    // =========================================================================
    // Scenario 4: Invalid note structure rejection
    // =========================================================================
    {
      let tooShortRejected = false;
      let repetitiveNoteRejected = false;

      try {
        AIProviderService.validateAndSanitizeNoteOutput(
          {
            title: 'Short Note',
            content: 'Too short.',
            keyPoints: [],
            pageReferences: [1],
          },
          [1, 2]
        );
      } catch {
        tooShortRejected = true;
      }

      try {
        const repeatedSentence =
          'Article 14 guarantees equality before the law within the territory of India.';
        AIProviderService.validateAndSanitizeNoteOutput(
          {
            title: 'Repetitive Note',
            content: `${repeatedSentence} ${repeatedSentence} ${repeatedSentence} ${repeatedSentence} ${repeatedSentence}`,
            keyPoints: ['Article 14 guarantees equality'],
            pageReferences: [1],
          },
          [1, 2]
        );
      } catch (err: any) {
        repetitiveNoteRejected = err.message.includes('excessive repetition');
      }

      const passed = tooShortRejected && repetitiveNoteRejected;
      recordResult(
        '4. Invalid note structure (too brief or excessively repetitive content) is rejected',
        passed,
        `tooShortRejected=${tooShortRejected}, repetitiveNoteRejected=${repetitiveNoteRejected}`
      );
    }

    // =========================================================================
    // Scenario 5: Unsupported or fabricated page references rejection
    // =========================================================================
    {
      let noteFabricatedPageRejected = false;
      let summaryFabricatedPageRejected = false;
      let quizFabricatedPageRejected = false;

      try {
        AIProviderService.validateAndSanitizeNoteOutput(
          {
            title: 'Fundamental Rights Notes',
            content:
              '## Fundamental Rights\n\nArticle 14 guarantees equality before the law and Article 21 protects life and personal liberty across India.',
            keyPoints: ['Article 14 equality before law'],
            pageReferences: [1, 99], // page 99 does not exist in [1, 2]
          },
          [1, 2]
        );
      } catch (err: any) {
        noteFabricatedPageRejected = err.message.includes('unsupported or fabricated page reference');
      }

      try {
        AIProviderService.validateAndSanitizeSummaryOutput(
          {
            title: 'Fundamental Rights Summary',
            content:
              'Part III of the Constitution guarantees Fundamental Rights from Articles 12 to 35 with judicial remedies under Article 32.',
            keyTakeaways: ['Fundamental Rights are enforceable by courts under Article 32.'],
            pageReferences: [5], // page 5 does not exist in [1, 2]
          },
          [1, 2]
        );
      } catch (err: any) {
        summaryFabricatedPageRejected = err.message.includes('unsupported or fabricated page reference');
      }

      try {
        const badPageQuestions = Array.from({ length: 5 }, (_, idx) => ({
          questionText: `According to the text, what does Constitutional provision ${idx + 1} establish?`,
          options: [
            `Provision ${idx + 1} establishes equality before law.`,
            `Provision ${idx + 1} abolishes parliament.`,
            `Provision ${idx + 1} suspends all elections.`,
            `Provision ${idx + 1} repeals state legislatures.`,
          ],
          correctOptionIndex: 0,
          explanation: `Based on the text, provision ${idx + 1} establishes equality before law.`,
          sourcePageNumber: 42, // fabricated page 42 not in [1, 2]
          difficulty: 'medium',
        }));

        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Fabricated Page Quiz', questions: badPageQuestions },
          [1, 2],
          5
        );
      } catch (err: any) {
        quizFabricatedPageRejected = err.message.includes('unsupported or fabricated sourcePageNumber');
      }

      const passed =
        noteFabricatedPageRejected &&
        summaryFabricatedPageRejected &&
        quizFabricatedPageRejected;

      recordResult(
        '5. Unsupported or fabricated page references outside supplied pages are rejected',
        passed,
        `note=${noteFabricatedPageRejected}, summary=${summaryFabricatedPageRejected}, quiz=${quizFabricatedPageRejected}`
      );
    }

    // =========================================================================
    // Scenario 6: Summary with insufficient source content rejected safely
    // =========================================================================
    {
      let directCallRejected = false;
      let isPermanentFlag = false;

      try {
        await AIProviderService.generateSummary({
          documentTitle: 'Sparse_Doc.pdf',
          pages: [{ pageNumber: 1, text: 'Page 1 header only' }], // only 4 words / 18 chars
          summaryType: 'short',
        });
      } catch (err: any) {
        directCallRejected = err.message.includes('Insufficient source content');
        isPermanentFlag = err.isPermanent === true;
      }

      // Also verify job processor marks insufficient content as a permanent failure without retrying
      const sparseDoc = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Sparse_Page_Doc.pdf',
        storedFileName: `doc_sparse_${Date.now()}.pdf`,
        storagePath: 'dummy/path/sparse.pdf',
        fileSize: 512,
        pageCount: 1,
        extractedText: 'Title Only', // insufficient content
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_sparse_${Date.now()}`,
      });

      const sparseJob = await AIJob.create({
        studentId: studentA._id,
        documentId: sparseDoc._id,
        jobType: 'summary',
        configuration: { summaryType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      const processedJob = await AIJobProcessorService.processJob(sparseJob._id.toString());
      await DocumentModel.deleteOne({ _id: sparseDoc._id });

      const jobFailedPermanently =
        processedJob?.status === 'failed' &&
        processedJob?.attempts === 1 &&
        processedJob?.lastErrorCategory === 'permanent' &&
        !!processedJob?.errorMessage?.includes('Insufficient source content');

      const passed = directCallRejected && isPermanentFlag && jobFailedPermanently;
      recordResult(
        '6. Summary with insufficient source content fails permanently without fabricating output',
        passed,
        `directRejected=${directCallRejected}, jobStatus=${processedJob?.status}, attempts=${processedJob?.attempts}, category=${processedJob?.lastErrorCategory}`
      );
    }

    // =========================================================================
    // Scenario 7: Quiz with fewer or more than four options rejected
    // =========================================================================
    {
      let threeOptionsRejected = false;
      let fiveOptionsRejected = false;

      const makeQuestionsWithOptionCount = (optCount: number) =>
        Array.from({ length: 5 }, (_, idx) => ({
          questionText: `Which article addresses fundamental right number ${idx + 1} in Part III?`,
          options: Array.from({ length: optCount }, (__, oIdx) => `Option ${oIdx + 1} for Q${idx + 1}`),
          correctOptionIndex: 0,
          explanation: `Option 1 is explicitly supported by Page 1 of the study document.`,
          sourcePageNumber: 1,
          difficulty: 'medium',
        }));

      try {
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: '3-Option Quiz', questions: makeQuestionsWithOptionCount(3) },
          [1, 2],
          5
        );
      } catch (err: any) {
        threeOptionsRejected = err.message.includes('must have exactly 4 options');
      }

      try {
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: '5-Option Quiz', questions: makeQuestionsWithOptionCount(5) },
          [1, 2],
          5
        );
      } catch (err: any) {
        fiveOptionsRejected = err.message.includes('must have exactly 4 options');
      }

      const passed = threeOptionsRejected && fiveOptionsRejected;
      recordResult(
        '7. Quiz questions with fewer (3) or more (5) than 4 options are rejected',
        passed,
        `threeOptionsRejected=${threeOptionsRejected}, fiveOptionsRejected=${fiveOptionsRejected}`
      );
    }

    // =========================================================================
    // Scenario 8: Invalid correct answer index rejected
    // =========================================================================
    {
      let negativeIndexRejected = false;
      let outOfBoundsIndexRejected = false;

      const makeQuestionsWithCorrectIdx = (correctIdx: number) =>
        Array.from({ length: 5 }, (_, idx) => ({
          questionText: `What is the constitutional significance of Article ${14 + idx}?`,
          options: [
            `Guarantees right ${idx + 1}A`,
            `Guarantees right ${idx + 1}B`,
            `Guarantees right ${idx + 1}C`,
            `Guarantees right ${idx + 1}D`,
          ],
          correctOptionIndex: correctIdx,
          explanation: `Supported by constitutional text on Page 1.`,
          sourcePageNumber: 1,
          difficulty: 'medium',
        }));

      try {
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Negative Index Quiz', questions: makeQuestionsWithCorrectIdx(-1) },
          [1, 2],
          5
        );
      } catch (err: any) {
        negativeIndexRejected = err.message.includes('correctOptionIndex must be an integer between 0 and 3');
      }

      try {
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Index 4 Quiz', questions: makeQuestionsWithCorrectIdx(4) },
          [1, 2],
          5
        );
      } catch (err: any) {
        outOfBoundsIndexRejected = err.message.includes('correctOptionIndex must be an integer between 0 and 3');
      }

      const passed = negativeIndexRejected && outOfBoundsIndexRejected;
      recordResult(
        '8. Quiz questions with invalid correctOptionIndex (-1 or 4) are rejected',
        passed,
        `negativeIndexRejected=${negativeIndexRejected}, outOfBoundsIndexRejected=${outOfBoundsIndexRejected}`
      );
    }

    // =========================================================================
    // Scenario 9: Ambiguous or duplicate quiz questions / options rejected
    // =========================================================================
    {
      let duplicateQuestionsRejected = false;
      let duplicateOptionsRejected = false;
      let ambiguousMetaOptionRejected = false;

      // 5 identical questions -> deduplicated to 1 -> fails requestedCount=5
      try {
        const dupQuestions = Array.from({ length: 5 }, () => ({
          questionText: 'Which Article of the Indian Constitution guarantees Equality before the Law?',
          options: ['Article 14', 'Article 19', 'Article 21', 'Article 32'],
          correctOptionIndex: 0,
          explanation: 'Article 14 guarantees equality before the law on Page 1.',
          sourcePageNumber: 1,
          difficulty: 'easy',
        }));
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Duplicate Stem Quiz', questions: dupQuestions },
          [1, 2],
          5
        );
      } catch (err: any) {
        duplicateQuestionsRejected = err.message.includes('duplicate question stem');
      }

      // Duplicate options within a question
      try {
        const dupOptionQuestions = Array.from({ length: 5 }, (_, idx) => ({
          questionText: `Which writ is issued by the Supreme Court in scenario ${idx + 1}?`,
          options: ['Habeas Corpus', 'Habeas Corpus', 'Mandamus', 'Certiorari'], // duplicate option
          correctOptionIndex: 0,
          explanation: 'Habeas Corpus is listed under Article 32 writs on Page 2.',
          sourcePageNumber: 2,
          difficulty: 'medium',
        }));
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Duplicate Options Quiz', questions: dupOptionQuestions },
          [1, 2],
          5
        );
      } catch (err: any) {
        duplicateOptionsRejected = err.message.includes('all 4 options must be distinct');
      }

      // Ambiguous "All of the above" / "Both A and B" option
      try {
        const ambiguousQuestions = Array.from({ length: 5 }, (_, idx) => ({
          questionText: `Which fundamental right applies to citizens in case ${idx + 1}?`,
          options: ['Right to Equality', 'Right to Freedom', 'Both A and B', 'All of the above'],
          correctOptionIndex: 3,
          explanation: 'Discussed on Page 1 of the document.',
          sourcePageNumber: 1,
          difficulty: 'medium',
        }));
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Ambiguous Options Quiz', questions: ambiguousQuestions },
          [1, 2],
          5
        );
      } catch (err: any) {
        ambiguousMetaOptionRejected = err.message.includes('ambiguous meta-option');
      }

      const passed =
        duplicateQuestionsRejected && duplicateOptionsRejected && ambiguousMetaOptionRejected;

      recordResult(
        '9. Duplicate question stems, duplicate options, and ambiguous meta-options are rejected',
        passed,
        `dupStems=${duplicateQuestionsRejected}, dupOptions=${duplicateOptionsRejected}, ambiguousMeta=${ambiguousMetaOptionRejected}`
      );
    }

    // =========================================================================
    // Scenario 10: Explanation inconsistent with the correct answer rejected
    // =========================================================================
    {
      let letterMismatchRejected = false;
      let distractorTextMismatchRejected = false;

      // Explanation says "The correct answer is Option C" while correctOptionIndex is 0 (Option A)
      try {
        const letterMismatchQuestions = Array.from({ length: 5 }, (_, idx) => ({
          questionText: `Which article empowers the Supreme Court to issue writs (item ${idx + 1})?`,
          options: ['Article 14', 'Article 19', 'Article 32', 'Article 51'],
          correctOptionIndex: 0, // points to Option A (Article 14)
          explanation: 'The correct answer is Option C because Article 32 provides constitutional remedies.',
          sourcePageNumber: 2,
          difficulty: 'medium',
        }));
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Inconsistent Letter Quiz', questions: letterMismatchQuestions },
          [1, 2],
          5
        );
      } catch (err: any) {
        letterMismatchRejected = err.message.includes('contradicts correctOptionIndex');
      }

      // Explanation says '"Article 32" is the correct answer' while correctOptionIndex is 0 ("Article 14")
      try {
        const textMismatchQuestions = Array.from({ length: 5 }, (_, idx) => ({
          questionText: `Which constitutional provision guarantees the right to constitutional remedies (${idx + 1})?`,
          options: ['Article 14', 'Article 19', 'Article 32', 'Article 51'],
          correctOptionIndex: 0, // points to Article 14
          explanation: '"Article 32" is the correct answer according to Page 2 of the text.',
          sourcePageNumber: 2,
          difficulty: 'medium',
        }));
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Inconsistent Text Quiz', questions: textMismatchQuestions },
          [1, 2],
          5
        );
      } catch (err: any) {
        distractorTextMismatchRejected = err.message.includes('claims distractor option');
      }

      const passed = letterMismatchRejected && distractorTextMismatchRejected;
      recordResult(
        '10. Quiz explanations contradicting the selected correctOptionIndex are rejected',
        passed,
        `letterMismatchRejected=${letterMismatchRejected}, distractorTextMismatchRejected=${distractorTextMismatchRejected}`
      );
    }

    // =========================================================================
    // Scenario 11: Invalid question count rejected
    // =========================================================================
    {
      let invalidRequestedCountRejected = false;
      let insufficientGeneratedCountRejected = false;

      // Requesting 7 questions (unsupported count)
      try {
        await AIProviderService.generateQuiz({
          documentTitle: 'Polity.pdf',
          pages: sampleStudyPages,
          numQuestions: 7 as any,
          difficulty: 'medium',
        });
      } catch (err: any) {
        invalidRequestedCountRejected = err.message.includes('Invalid question count');
      }

      // Requesting 10 questions when AI only returns 4 valid questions
      try {
        const only4Questions = Array.from({ length: 4 }, (_, idx) => ({
          questionText: `Valid question stem number ${idx + 1} from constitutional text?`,
          options: [`Choice A${idx}`, `Choice B${idx}`, `Choice C${idx}`, `Choice D${idx}`],
          correctOptionIndex: 0,
          explanation: `Choice A${idx} is verified on Page 1 of the document.`,
          sourcePageNumber: 1,
          difficulty: 'medium',
        }));
        AIProviderService.validateAndSanitizeQuizQuestions(
          { title: 'Incomplete Count Quiz', questions: only4Questions },
          [1, 2],
          10
        );
      } catch (err: any) {
        insufficientGeneratedCountRejected = err.message.includes('required 10 valid questions, but only 4 passed');
      }

      const passed = invalidRequestedCountRejected && insufficientGeneratedCountRejected;
      recordResult(
        '11. Invalid requested question count (7) or under-generated quiz count (4/10) is rejected',
        passed,
        `invalidRequestedCount=${invalidRequestedCountRejected}, underGeneratedCount=${insufficientGeneratedCountRejected}`
      );
    }

    // =========================================================================
    // Scenario 12 & 13: Gemini timeout / malformed response & job retry behavior
    // =========================================================================
    {
      const job = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'detailed' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      const origGenerateNotes = AIProviderService.generateNotes;
      let invocationCount = 0;

      AIProviderService.generateNotes = async (params) => {
        invocationCount++;
        if (invocationCount === 1) {
          // Simulate malformed LLM JSON output on attempt 1
          throw new Error('Malformed AI JSON response: Unexpected end of JSON input');
        }
        if (invocationCount === 2) {
          // Simulate Gemini 503 timeout/unavailable on attempt 2
          const timeoutErr: any = new Error('503 UNAVAILABLE: Gemini upstream request timed out');
          timeoutErr.status = 503;
          throw timeoutErr;
        }
        return origGenerateNotes.call(AIProviderService, params);
      };

      try {
        // Attempt 1: Malformed response -> no corrupt Note saved, job returns to pending for retry
        const afterAttempt1 = await AIJobProcessorService.processJob(job._id.toString());
        const noteCountAfter1 = await Note.countDocuments({ sourceJobId: job._id });

        // Attempt 2: Gemini timeout -> no corrupt Note saved, job returns to pending for retry
        const afterAttempt2 = await AIJobProcessorService.processJob(job._id.toString());
        const noteCountAfter2 = await Note.countDocuments({ sourceJobId: job._id });

        // Attempt 3: Valid response -> Note saved and job completed
        const afterAttempt3 = await AIJobProcessorService.processJob(job._id.toString());
        const noteCountAfter3 = await Note.countDocuments({ sourceJobId: job._id });

        const scenario12Passed =
          afterAttempt1?.status === 'pending' &&
          afterAttempt1?.lastErrorCategory === 'retryable' &&
          noteCountAfter1 === 0 &&
          afterAttempt2?.status === 'pending' &&
          afterAttempt2?.lastErrorCategory === 'retryable' &&
          noteCountAfter2 === 0;

        const scenario13Passed =
          afterAttempt3?.status === 'completed' &&
          afterAttempt3?.attempts === 3 &&
          noteCountAfter3 === 1 &&
          !!afterAttempt3?.resultId;

        recordResult(
          '12. Gemini timeout or malformed response never saves corrupt data and transitions safely',
          scenario12Passed,
          `Attempt 1 (malformed) notesSaved=${noteCountAfter1}, Attempt 2 (timeout) notesSaved=${noteCountAfter2}`
        );

        recordResult(
          '13. Existing job retry behavior recovers from transient/malformed failures and completes on valid retry',
          scenario13Passed,
          `Final status=${afterAttempt3?.status} on attempt ${afterAttempt3?.attempts}/3, notesSaved=${noteCountAfter3}`
        );
      } finally {
        AIProviderService.generateNotes = origGenerateNotes;
      }
    }

    // =========================================================================
    // Scenario 14: Existing ownership and daily quota protections preserved
    // =========================================================================
    {
      // 1. Cross-student ownership check: Student B cannot generate quiz from Student A's document
      const crossOwnerRes = await fetch(`${baseUrl}/ai/quizzes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieB,
        },
        body: JSON.stringify({
          documentId: docA._id.toString(),
          numQuestions: 5,
          difficulty: 'medium',
        }),
      });

      // 2. Daily quota check for Student A
      const oldLimit = env.DAILY_AI_JOB_LIMIT;
      const usedToday = await AIJobProcessorService.getDailyUsageCount(studentA._id.toString());
      (env as any).DAILY_AI_JOB_LIMIT = usedToday;

      let quotaStatus = 0;
      try {
        const quotaRes = await fetch(`${baseUrl}/ai/notes/generate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieA,
          },
          body: JSON.stringify({
            documentId: docA._id.toString(),
            noteType: 'short',
          }),
        });
        quotaStatus = quotaRes.status;
      } finally {
        (env as any).DAILY_AI_JOB_LIMIT = oldLimit;
      }

      const passed = crossOwnerRes.status === 404 && quotaStatus === 429;
      recordResult(
        '14. Existing document ownership isolation (404) and daily AI quota limits (429) remain intact',
        passed,
        `crossStudentStatus=${crossOwnerRes.status}, quotaExceededStatus=${quotaStatus}`
      );
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await DocumentProcessingService.deleteDocument(docAIdSafely(results), '').catch(() => {});
    const testStudents = await Student.find({ email: /ai_qual_test_.*@example\.com/ });
    const studentIds = testStudents.map((s) => s._id);
    const docs = await DocumentModel.find({ studentId: { $in: studentIds } });
    for (const d of docs) {
      await DocumentProcessingService.deleteDocument(d._id.toString(), d.studentId.toString());
    }
    await AIJob.deleteMany({ studentId: { $in: studentIds } });
    await Note.deleteMany({ studentId: { $in: studentIds } });
    await Summary.deleteMany({ studentId: { $in: studentIds } });
    await Quiz.deleteMany({ studentId: { $in: studentIds } });
    await Student.deleteMany({ _id: { $in: studentIds } });
    await disconnectDatabase();
  }

  console.log('\n======================================================');
  console.log('   TASK 1E AI GENERATION QUALITY & VALIDATION REPORT  ');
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

function docAIdSafely(_results: TestResult[]): string {
  return '';
}

runAIQualityTests().catch((err) => {
  console.error('Fatal AI quality test error:', err);
  process.exit(1);
});
