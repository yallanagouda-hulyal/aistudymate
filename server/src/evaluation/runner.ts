import fs from 'fs/promises';
import path from 'path';
import { performance } from 'perf_hooks';
import { AIProviderService } from '../services/aiProvider.service.js';
import { DocumentProcessingService } from '../services/document.service.js';
import { env } from '../config/env.js';
import {
  EVALUATION_DATASET,
  BenchmarkDocumentFixture,
  buildMultiPagePdfFromPages,
  computeDatasetDocumentHash,
} from './dataset.js';
import {
  evaluateNoteQuality,
  evaluateSummaryQuality,
  evaluateQuizQuality,
  computePercentile,
  NoteQualityScorecard,
  SummaryQualityScorecard,
  QuizQualityScorecard,
  LatencyAndCostSummary,
} from './metrics.js';

export interface BenchmarkRunArtifact {
  benchmarkVersion: string;
  generatedAt: string;
  executionMode: 'deterministic_offline_mock' | 'live_gemini_api';
  aiProvider: string;
  aiModel: string;
  sampleSize: {
    documentsEvaluated: number;
    totalPagesEvaluated: number;
    notesGenerated: number;
    summariesGenerated: number;
    quizzesGenerated: number;
    totalQuizQuestionsEvaluated: number;
    negativeAdversarialProbes: number;
  };
  datasetManifest: Array<{
    documentId: string;
    title: string;
    subject: string;
    complexity: string;
    pageCount: number;
    wordCount: number;
    contentHash: string;
    verificationStatus: string;
    pdfValidationPassed: boolean;
  }>;
  featureAggregates: {
    notes: {
      avgOverallScore: number;
      avgSourceGroundingScore: number;
      avgKeyConceptCoverageScore: number;
      avgDefinitionAccuracyScore: number;
      avgFormulaCoverageScore: number;
      avgCitationAccuracyScore: number;
      avgDuplicateFreeScore: number;
      avgUnsupportedClaimRate: number;
      avgContentCompletenessScore: number;
      avgReadabilityScore: number;
    };
    summary: {
      avgOverallScore: number;
      avgImportantFactPreservationScore: number;
      avgKeyConceptCoverageScore: number;
      avgCitationAccuracyScore: number;
      avgNonRepetitionScore: number;
      avgConcisenessScore: number;
      avgReadabilityScore: number;
      avgUnsupportedClaimRate: number;
    };
    quiz: {
      avgOverallScore: number;
      avgReferenceAnswerAccuracyScore: number;
      avgExplanationConsistencyScore: number;
      avgSourceGroundingScore: number;
      avgCitationAccuracyScore: number;
      avgDistractorQualityScore: number;
      avgQuestionClarityScore: number;
      avgTopicCoverageScore: number;
      avgDuplicateQuestionRate: number;
      avgQuestionCountComplianceScore: number;
    };
  };
  perDocumentResults: Array<{
    documentId: string;
    title: string;
    subject: string;
    notesScorecard: NoteQualityScorecard;
    summaryScorecard: SummaryQualityScorecard;
    quizScorecard: QuizQualityScorecard;
  }>;
  operationalMetrics: LatencyAndCostSummary;
  adversarialValidationProbes: Array<{
    probeName: string;
    category: string;
    rejectedAsExpected: boolean;
    errorMessage: string;
  }>;
  regressionComparison: {
    baselineAvailable: boolean;
    regressionsDetected: string[];
    deltas: {
      notesOverallDelta: number;
      summaryOverallDelta: number;
      quizOverallDelta: number;
    } | null;
  };
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
}

export class AIBenchmarkRunner {
  public static getResultsDirectory(): string {
    return path.resolve(process.cwd(), 'src', 'evaluation', 'results');
  }

  public static async runFullBenchmark(options: {
    useLiveProvider?: boolean;
    updateBaseline?: boolean;
    saveArtifacts?: boolean;
  } = {}): Promise<BenchmarkRunArtifact> {
    const previousMockMode = env.AI_MOCK_MODE;
    const useLive = options.useLiveProvider === true && AIProviderService.isConfigured();
    env.AI_MOCK_MODE = !useLive;

    const executionMode: 'deterministic_offline_mock' | 'live_gemini_api' = useLive
      ? 'live_gemini_api'
      : 'deterministic_offline_mock';

    try {
      const datasetManifest: BenchmarkRunArtifact['datasetManifest'] = [];
      const perDocumentResults: BenchmarkRunArtifact['perDocumentResults'] = [];
      const latenciesMs: number[] = [];

      let totalInputTokens = 0;
      let totalOutputTokens = 0;
      let totalTokens = 0;
      let totalEstimatedCostUsd = 0;
      let successfulGenerations = 0;
      let failedGenerations = 0;

      const byFeatureStats: LatencyAndCostSummary['costUsd']['byFeature'] = {
        notes: { count: 0, avgLatencyMs: 0, totalTokens: 0, totalEstimatedCostUsd: 0, avgEstimatedCostUsd: 0 },
        summary: { count: 0, avgLatencyMs: 0, totalTokens: 0, totalEstimatedCostUsd: 0, avgEstimatedCostUsd: 0 },
        quiz: { count: 0, avgLatencyMs: 0, totalTokens: 0, totalEstimatedCostUsd: 0, avgEstimatedCostUsd: 0 },
      };
      const featureLatencies: Record<'notes' | 'summary' | 'quiz', number[]> = {
        notes: [],
        summary: [],
        quiz: [],
      };
      const byDocumentStats: LatencyAndCostSummary['costUsd']['byDocument'] = {};

      // 1. Evaluate each benchmark document across Notes, Summary, and Quiz
      for (const fixture of EVALUATION_DATASET) {
        // Build and validate actual multi-page PDF buffer through DocumentProcessingService
        const pdfBuffer = buildMultiPagePdfFromPages(fixture.pages);
        const pdfValidation = await DocumentProcessingService.validatePdfBuffer(pdfBuffer);

        const wordCount = fixture.pages
          .map((p) => p.text.split(/\s+/).filter(Boolean).length)
          .reduce((a, b) => a + b, 0);

        datasetManifest.push({
          documentId: fixture.documentId,
          title: fixture.title,
          subject: fixture.subject,
          complexity: fixture.complexity,
          pageCount: fixture.pages.length,
          wordCount,
          contentHash: computeDatasetDocumentHash(fixture),
          verificationStatus: fixture.verificationStatus,
          pdfValidationPassed: pdfValidation.isValid && pdfValidation.pageCount === fixture.pages.length,
        });

        byDocumentStats[fixture.documentId] = {
          documentTitle: fixture.title,
          totalTokens: 0,
          totalEstimatedCostUsd: 0,
        };

        // --- A. Notes Generation & Evaluation ---
        const tNotesStart = performance.now();
        const notesRes = await AIProviderService.generateNotes({
          documentTitle: fixture.title,
          pages: fixture.pages,
          noteType: 'detailed',
          targetExam: fixture.targetExam,
        });
        const notesLatencyMs = Number((performance.now() - tNotesStart).toFixed(2));
        latenciesMs.push(notesLatencyMs);
        featureLatencies.notes.push(notesLatencyMs);
        successfulGenerations++;

        totalInputTokens += notesRes.usage.inputTokens;
        totalOutputTokens += notesRes.usage.outputTokens;
        totalTokens += notesRes.usage.totalTokens;
        totalEstimatedCostUsd += notesRes.usage.estimatedCost;

        byFeatureStats.notes.count++;
        byFeatureStats.notes.totalTokens += notesRes.usage.totalTokens;
        byFeatureStats.notes.totalEstimatedCostUsd = Number(
          (byFeatureStats.notes.totalEstimatedCostUsd + notesRes.usage.estimatedCost).toFixed(6)
        );
        byDocumentStats[fixture.documentId].totalTokens += notesRes.usage.totalTokens;
        byDocumentStats[fixture.documentId].totalEstimatedCostUsd = Number(
          (byDocumentStats[fixture.documentId].totalEstimatedCostUsd + notesRes.usage.estimatedCost).toFixed(6)
        );

        const notesScorecard = evaluateNoteQuality(notesRes.output, fixture);

        // --- B. Summary Generation & Evaluation ---
        const tSumStart = performance.now();
        const summaryRes = await AIProviderService.generateSummary({
          documentTitle: fixture.title,
          pages: fixture.pages,
          summaryType: 'detailed',
          targetExam: fixture.targetExam,
        });
        const sumLatencyMs = Number((performance.now() - tSumStart).toFixed(2));
        latenciesMs.push(sumLatencyMs);
        featureLatencies.summary.push(sumLatencyMs);
        successfulGenerations++;

        totalInputTokens += summaryRes.usage.inputTokens;
        totalOutputTokens += summaryRes.usage.outputTokens;
        totalTokens += summaryRes.usage.totalTokens;
        totalEstimatedCostUsd += summaryRes.usage.estimatedCost;

        byFeatureStats.summary.count++;
        byFeatureStats.summary.totalTokens += summaryRes.usage.totalTokens;
        byFeatureStats.summary.totalEstimatedCostUsd = Number(
          (byFeatureStats.summary.totalEstimatedCostUsd + summaryRes.usage.estimatedCost).toFixed(6)
        );
        byDocumentStats[fixture.documentId].totalTokens += summaryRes.usage.totalTokens;
        byDocumentStats[fixture.documentId].totalEstimatedCostUsd = Number(
          (byDocumentStats[fixture.documentId].totalEstimatedCostUsd + summaryRes.usage.estimatedCost).toFixed(6)
        );

        const summaryScorecard = evaluateSummaryQuality(summaryRes.output, fixture);

        // --- C. Quiz Generation & Evaluation (5 questions per document = 20 questions total) ---
        const requestedQuizCount = 5;
        const tQuizStart = performance.now();
        const quizRes = await AIProviderService.generateQuiz({
          documentTitle: fixture.title,
          pages: fixture.pages,
          numQuestions: requestedQuizCount,
          difficulty: 'mixed',
          targetExam: fixture.targetExam,
        });
        const quizLatencyMs = Number((performance.now() - tQuizStart).toFixed(2));
        latenciesMs.push(quizLatencyMs);
        featureLatencies.quiz.push(quizLatencyMs);
        successfulGenerations++;

        totalInputTokens += quizRes.usage.inputTokens;
        totalOutputTokens += quizRes.usage.outputTokens;
        totalTokens += quizRes.usage.totalTokens;
        totalEstimatedCostUsd += quizRes.usage.estimatedCost;

        byFeatureStats.quiz.count++;
        byFeatureStats.quiz.totalTokens += quizRes.usage.totalTokens;
        byFeatureStats.quiz.totalEstimatedCostUsd = Number(
          (byFeatureStats.quiz.totalEstimatedCostUsd + quizRes.usage.estimatedCost).toFixed(6)
        );
        byDocumentStats[fixture.documentId].totalTokens += quizRes.usage.totalTokens;
        byDocumentStats[fixture.documentId].totalEstimatedCostUsd = Number(
          (byDocumentStats[fixture.documentId].totalEstimatedCostUsd + quizRes.usage.estimatedCost).toFixed(6)
        );

        const quizScorecard = evaluateQuizQuality(quizRes.output, fixture, requestedQuizCount);

        perDocumentResults.push({
          documentId: fixture.documentId,
          title: fixture.title,
          subject: fixture.subject,
          notesScorecard,
          summaryScorecard,
          quizScorecard,
        });
      }

      // Compute per-feature average latency and cost
      for (const feat of ['notes', 'summary', 'quiz'] as const) {
        const count = Math.max(1, byFeatureStats[feat].count);
        byFeatureStats[feat].avgLatencyMs = avg(featureLatencies[feat]);
        byFeatureStats[feat].avgEstimatedCostUsd = Number(
          (byFeatureStats[feat].totalEstimatedCostUsd / count).toFixed(6)
        );
      }

      // 2. Run negative adversarial validation probes to measure validation rejection tracking
      const adversarialValidationProbes: BenchmarkRunArtifact['adversarialValidationProbes'] = [];
      let validationRejectionCount = 0;

      const runProbe = (probeName: string, category: string, fn: () => void) => {
        try {
          fn();
          adversarialValidationProbes.push({
            probeName,
            category,
            rejectedAsExpected: false,
            errorMessage: 'Did not throw expected validation error',
          });
        } catch (err: any) {
          validationRejectionCount++;
          adversarialValidationProbes.push({
            probeName,
            category,
            rejectedAsExpected: true,
            errorMessage: err?.message || String(err),
          });
        }
      };

      runProbe(
        'Reject fabricated page citation (Page 99 on 2-page Polity doc)',
        'citation_grounding',
        () => {
          AIProviderService.validateAndSanitizeNoteOutput(
            {
              title: 'Polity Notes',
              content:
                '## Fundamental Rights\n\nArticle 14 guarantees equality before the law and Article 21 protects life and personal liberty.',
              keyPoints: ['Article 14 equality before the law'],
              pageReferences: [1, 99],
            },
            [1, 2]
          );
        }
      );

      runProbe(
        'Reject quiz question with explanation contradicting correctOptionIndex',
        'answer_explanation_consistency',
        () => {
          const questions = Array.from({ length: 5 }, (_, idx) => ({
            questionText: `Which article addresses constitutional right number ${idx + 1}?`,
            options: ['Article 14', 'Article 19', 'Article 21', 'Article 32'],
            correctOptionIndex: 0,
            explanation: 'The correct answer is Option D (Article 32) because it provides writs.',
            sourcePageNumber: 1,
            difficulty: 'medium',
          }));
          AIProviderService.validateAndSanitizeQuizQuestions(
            { title: 'Contradictory Quiz', questions },
            [1, 2],
            5
          );
        }
      );

      runProbe(
        'Reject summary on insufficient source text (< 8 words)',
        'insufficient_source_content',
        () => {
          AIProviderService.validateSourcePagesSufficiency(
            [{ pageNumber: 1, text: 'Header only' }],
            'summary'
          );
        }
      );

      runProbe(
        'Reject repetitive filler note content',
        'repetition_guard',
        () => {
          const repeated = 'Article 14 guarantees equality before the law across India.';
          AIProviderService.validateAndSanitizeNoteOutput(
            {
              title: 'Repetitive Note',
              content: `${repeated} ${repeated} ${repeated} ${repeated} ${repeated}`,
              keyPoints: ['Article 14 equality'],
              pageReferences: [1],
            },
            [1, 2]
          );
        }
      );

      // 3. Aggregate feature-wise quality scores
      const notesCards = perDocumentResults.map((r) => r.notesScorecard);
      const sumCards = perDocumentResults.map((r) => r.summaryScorecard);
      const quizCards = perDocumentResults.map((r) => r.quizScorecard);

      const featureAggregates: BenchmarkRunArtifact['featureAggregates'] = {
        notes: {
          avgOverallScore: avg(notesCards.map((c) => c.overallScore)),
          avgSourceGroundingScore: avg(notesCards.map((c) => c.sourceGroundingScore)),
          avgKeyConceptCoverageScore: avg(notesCards.map((c) => c.keyConceptCoverageScore)),
          avgDefinitionAccuracyScore: avg(notesCards.map((c) => c.definitionAccuracyScore)),
          avgFormulaCoverageScore: avg(notesCards.map((c) => c.formulaCoverageScore)),
          avgCitationAccuracyScore: avg(notesCards.map((c) => c.citationAccuracyScore)),
          avgDuplicateFreeScore: avg(notesCards.map((c) => c.duplicateFreeScore)),
          avgUnsupportedClaimRate: avg(notesCards.map((c) => c.unsupportedClaimRate)),
          avgContentCompletenessScore: avg(notesCards.map((c) => c.contentCompletenessScore)),
          avgReadabilityScore: avg(notesCards.map((c) => c.readabilityScore)),
        },
        summary: {
          avgOverallScore: avg(sumCards.map((c) => c.overallScore)),
          avgImportantFactPreservationScore: avg(
            sumCards.map((c) => c.importantFactPreservationScore)
          ),
          avgKeyConceptCoverageScore: avg(sumCards.map((c) => c.keyConceptCoverageScore)),
          avgCitationAccuracyScore: avg(sumCards.map((c) => c.citationAccuracyScore)),
          avgNonRepetitionScore: avg(sumCards.map((c) => c.nonRepetitionScore)),
          avgConcisenessScore: avg(sumCards.map((c) => c.concisenessScore)),
          avgReadabilityScore: avg(sumCards.map((c) => c.readabilityScore)),
          avgUnsupportedClaimRate: avg(sumCards.map((c) => c.unsupportedClaimRate)),
        },
        quiz: {
          avgOverallScore: avg(quizCards.map((c) => c.overallScore)),
          avgReferenceAnswerAccuracyScore: avg(
            quizCards.map((c) => c.referenceAnswerAccuracyScore)
          ),
          avgExplanationConsistencyScore: avg(quizCards.map((c) => c.explanationConsistencyScore)),
          avgSourceGroundingScore: avg(quizCards.map((c) => c.sourceGroundingScore)),
          avgCitationAccuracyScore: avg(quizCards.map((c) => c.citationAccuracyScore)),
          avgDistractorQualityScore: avg(quizCards.map((c) => c.distractorQualityScore)),
          avgQuestionClarityScore: avg(quizCards.map((c) => c.questionClarityScore)),
          avgTopicCoverageScore: avg(quizCards.map((c) => c.topicCoverageScore)),
          avgDuplicateQuestionRate: avg(quizCards.map((c) => c.duplicateQuestionRate)),
          avgQuestionCountComplianceScore: avg(
            quizCards.map((c) => c.questionCountComplianceScore)
          ),
        },
      };

      const totalGenerationsAttempted = successfulGenerations + failedGenerations;
      const operationalMetrics: LatencyAndCostSummary = {
        totalGenerationsAttempted,
        successfulGenerations,
        failedGenerations,
        successRatePercent:
          totalGenerationsAttempted > 0
            ? Number(((successfulGenerations / totalGenerationsAttempted) * 100).toFixed(2))
            : 0,
        failureRatePercent:
          totalGenerationsAttempted > 0
            ? Number(((failedGenerations / totalGenerationsAttempted) * 100).toFixed(2))
            : 0,
        retryCount: 0,
        validationRejectionCount,
        latencyMs: {
          min: latenciesMs.length > 0 ? Math.min(...latenciesMs) : 0,
          avg: avg(latenciesMs),
          medianP50: computePercentile(latenciesMs, 50),
          p95: computePercentile(latenciesMs, 95),
          max: latenciesMs.length > 0 ? Math.max(...latenciesMs) : 0,
        },
        tokenUsage: {
          totalInputTokens,
          totalOutputTokens,
          totalTokens,
          avgInputTokensPerGeneration: Math.round(
            totalInputTokens / Math.max(1, successfulGenerations)
          ),
          avgOutputTokensPerGeneration: Math.round(
            totalOutputTokens / Math.max(1, successfulGenerations)
          ),
        },
        costUsd: {
          costMeasurementType: 'estimated_from_configured_token_rates',
          configuredRatesUsdPer1MTokens: {
            input: 0.15,
            output: 0.6,
          },
          totalEstimatedCostUsd: Number(totalEstimatedCostUsd.toFixed(6)),
          avgEstimatedCostPerGenerationUsd: Number(
            (totalEstimatedCostUsd / Math.max(1, successfulGenerations)).toFixed(6)
          ),
          byFeature: byFeatureStats,
          byDocument: byDocumentStats,
        },
      };

      // 4. Compare against stored baseline if present
      const resultsDir = this.getResultsDirectory();
      const baselinePath = path.join(resultsDir, 'baseline-benchmark.json');
      const latestPath = path.join(resultsDir, 'latest-benchmark.json');
      const reportMdPath = path.join(resultsDir, 'BENCHMARK_REPORT.md');

      let regressionComparison: BenchmarkRunArtifact['regressionComparison'] = {
        baselineAvailable: false,
        regressionsDetected: [],
        deltas: null,
      };

      try {
        const baselineRaw = await fs.readFile(baselinePath, 'utf-8');
        const baseline: BenchmarkRunArtifact = JSON.parse(baselineRaw);
        const notesDelta = Number(
          (
            featureAggregates.notes.avgOverallScore -
            baseline.featureAggregates.notes.avgOverallScore
          ).toFixed(2)
        );
        const summaryDelta = Number(
          (
            featureAggregates.summary.avgOverallScore -
            baseline.featureAggregates.summary.avgOverallScore
          ).toFixed(2)
        );
        const quizDelta = Number(
          (
            featureAggregates.quiz.avgOverallScore -
            baseline.featureAggregates.quiz.avgOverallScore
          ).toFixed(2)
        );

        const regressionsDetected: string[] = [];
        const maxAllowedDrop = 5.0; // flag any >5.0 point quality drop from baseline

        if (notesDelta < -maxAllowedDrop) {
          regressionsDetected.push(
            `Notes overall quality dropped by ${Math.abs(notesDelta)} points (baseline: ${baseline.featureAggregates.notes.avgOverallScore}, current: ${featureAggregates.notes.avgOverallScore})`
          );
        }
        if (summaryDelta < -maxAllowedDrop) {
          regressionsDetected.push(
            `Summary overall quality dropped by ${Math.abs(summaryDelta)} points (baseline: ${baseline.featureAggregates.summary.avgOverallScore}, current: ${featureAggregates.summary.avgOverallScore})`
          );
        }
        if (quizDelta < -maxAllowedDrop) {
          regressionsDetected.push(
            `Quiz overall quality dropped by ${Math.abs(quizDelta)} points (baseline: ${baseline.featureAggregates.quiz.avgOverallScore}, current: ${featureAggregates.quiz.avgOverallScore})`
          );
        }
        if (featureAggregates.notes.avgCitationAccuracyScore < 95) {
          regressionsDetected.push(
            `Notes citation accuracy fell below 95% (${featureAggregates.notes.avgCitationAccuracyScore}%)`
          );
        }
        if (featureAggregates.quiz.avgQuestionCountComplianceScore < 100) {
          regressionsDetected.push(
            `Quiz question count compliance fell below 100% (${featureAggregates.quiz.avgQuestionCountComplianceScore}%)`
          );
        }

        regressionComparison = {
          baselineAvailable: true,
          regressionsDetected,
          deltas: {
            notesOverallDelta: notesDelta,
            summaryOverallDelta: summaryDelta,
            quizOverallDelta: quizDelta,
          },
        };
      } catch {
        // Baseline does not exist yet; will be initialized if saveArtifacts / updateBaseline is enabled
      }

      const artifact: BenchmarkRunArtifact = {
        benchmarkVersion: '1.0.0-task-1f',
        generatedAt: new Date().toISOString(),
        executionMode,
        aiProvider: env.AI_PROVIDER,
        aiModel: env.AI_MODEL,
        sampleSize: {
          documentsEvaluated: EVALUATION_DATASET.length,
          totalPagesEvaluated: EVALUATION_DATASET.reduce((acc, d) => acc + d.pages.length, 0),
          notesGenerated: byFeatureStats.notes.count,
          summariesGenerated: byFeatureStats.summary.count,
          quizzesGenerated: byFeatureStats.quiz.count,
          totalQuizQuestionsEvaluated: perDocumentResults.reduce(
            (acc, r) => acc + r.quizScorecard.details.actualCount,
            0
          ),
          negativeAdversarialProbes: adversarialValidationProbes.length,
        },
        datasetManifest,
        featureAggregates,
        perDocumentResults,
        operationalMetrics,
        adversarialValidationProbes,
        regressionComparison,
      };

      if (options.saveArtifacts !== false) {
        await fs.mkdir(resultsDir, { recursive: true });
        await fs.writeFile(latestPath, JSON.stringify(artifact, null, 2), 'utf-8');

        // Create baseline if missing or if --update-baseline was requested
        let shouldWriteBaseline = options.updateBaseline === true;
        if (!shouldWriteBaseline) {
          try {
            await fs.access(baselinePath);
          } catch {
            shouldWriteBaseline = true;
          }
        }
        if (shouldWriteBaseline) {
          await fs.writeFile(baselinePath, JSON.stringify(artifact, null, 2), 'utf-8');
        }

        const markdownReport = this.formatMarkdownReport(artifact);
        await fs.writeFile(reportMdPath, markdownReport, 'utf-8');
      }

      return artifact;
    } finally {
      env.AI_MOCK_MODE = previousMockMode;
    }
  }

  /**
   * Generate a comprehensive human-readable Markdown evaluation report distinguishing:
   * 1. Deterministic test results
   * 2. Automated semantic/lexical evaluation
   * 3. Human-reviewed reference evaluation
   * 4. Operational & cost telemetry
   */
  public static formatMarkdownReport(artifact: BenchmarkRunArtifact): string {
    const { sampleSize, featureAggregates, operationalMetrics, regressionComparison } = artifact;

    const docRows = artifact.perDocumentResults
      .map(
        (r) =>
          `| \`${r.documentId}\` | ${r.subject} | ${r.notesScorecard.overallScore}/100 | ${r.summaryScorecard.overallScore}/100 | ${r.quizScorecard.overallScore}/100 | ${r.quizScorecard.referenceAnswerAccuracyScore}% | ${r.notesScorecard.citationAccuracyScore}% |`
      )
      .join('\n');

    const manifestRows = artifact.datasetManifest
      .map(
        (m) =>
          `| \`${m.documentId}\` | ${m.subject} | ${m.complexity} | ${m.pageCount} | ${m.wordCount} | \`${m.contentHash}\` | \`${m.verificationStatus}\` | ${m.pdfValidationPassed ? 'PASS' : 'FAIL'} |`
      )
      .join('\n');

    const probeRows = artifact.adversarialValidationProbes
      .map(
        (p) =>
          `| ${p.probeName} | \`${p.category}\` | ${p.rejectedAsExpected ? 'REJECTED (PASS)' : 'FAILED'} | ${p.errorMessage.slice(0, 90)} |`
      )
      .join('\n');

    return `# AI StudyMate — AI Quality Evaluation & Benchmark Report (Task 1F)

- **Benchmark Version:** \`${artifact.benchmarkVersion}\`
- **Generated At:** \`${artifact.generatedAt}\`
- **Execution Mode:** \`${artifact.executionMode}\`
- **Configured Provider / Model:** \`${artifact.aiProvider}\` / \`${artifact.aiModel}\`

> **Statistical & Methodological Notice:** This benchmark evaluates **${sampleSize.documentsEvaluated} curated multi-page documents (${sampleSize.totalPagesEvaluated} pages, ${sampleSize.notesGenerated + sampleSize.summariesGenerated + sampleSize.quizzesGenerated} generation tasks, ${sampleSize.totalQuizQuestionsEvaluated} MCQ items)** plus **${sampleSize.negativeAdversarialProbes} adversarial validation probes**. Because the sample size is compact ($N = 4$ documents) to keep benchmarking fast and API costs controlled, scores should be interpreted as repeatable engineering regression benchmarks rather than large-population statistical guarantees.

---

## 1. Distinction of Evaluation Layers

| Evaluation Layer | What It Measures | Ground Truth Source |
| :--- | :--- | :--- |
| **1. Deterministic Structural & Citation Validation** | JSON syntax, Zod schema bounds, 4-option distinctness, \`correctOptionIndex\` bounds ($0..3$), question count compliance, and page citation subset checks | Exact TypeScript/Zod validators & supplied \`validPageNumbers\` |
| **2. Automated Lexical & Grounding Evaluation** | Token overlap with source pages, numeric entity grounding, sentence/takeaway deduplication, compression ratio, and information density per 100 words | Extracted source page text (\`DocumentPage\` chunks) |
| **3. Author-Curated Reference Evaluation** | Coverage of expected key concepts, definitions, formulas, verified facts, and reference quiz answers | Curated reference items in \`server/src/evaluation/dataset.ts\` (\`verified_author_curated\`) |
| **4. Operational & Cost Telemetry** | Wall-clock latency (avg, median P50, P95), token counts, and estimated USD cost | \`perf_hooks\` timer & \`AIProviderService.calculateCost\` (\$0.15/1M input, \$0.60/1M output) |

---

## 2. Evaluation Dataset Manifest

| Document ID | Subject | Complexity | Pages | Words | Content Hash | Reference Status | PDF Parser Check |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :---: |
${manifestRows}

---

## 3. Feature-Wise Quality Scores

### 3.1 AI Notes Maker Quality (Average Overall: **${featureAggregates.notes.avgOverallScore}/100**)
- **Source Grounding Score:** ${featureAggregates.notes.avgSourceGroundingScore}%
- **Key Concept Coverage (vs. Reference Set):** ${featureAggregates.notes.avgKeyConceptCoverageScore}%
- **Definition Accuracy:** ${featureAggregates.notes.avgDefinitionAccuracyScore}%
- **Formula Coverage:** ${featureAggregates.notes.avgFormulaCoverageScore}%
- **Citation Accuracy:** ${featureAggregates.notes.avgCitationAccuracyScore}%
- **Duplicate-Free Score:** ${featureAggregates.notes.avgDuplicateFreeScore}%
- **Unsupported Claim Rate:** ${featureAggregates.notes.avgUnsupportedClaimRate}% *(lower is better)*
- **Content Completeness:** ${featureAggregates.notes.avgContentCompletenessScore}%
- **Readability Score:** ${featureAggregates.notes.avgReadabilityScore}%

### 3.2 AI Summarizer Quality (Average Overall: **${featureAggregates.summary.avgOverallScore}/100**)
- **Important Fact Preservation:** ${featureAggregates.summary.avgImportantFactPreservationScore}%
- **Core Concept Coverage:** ${featureAggregates.summary.avgKeyConceptCoverageScore}%
- **Citation Accuracy:** ${featureAggregates.summary.avgCitationAccuracyScore}%
- **Non-Repetition Score:** ${featureAggregates.summary.avgNonRepetitionScore}%
- **Conciseness & Information Density Score:** ${featureAggregates.summary.avgConcisenessScore}%
- **Readability Score:** ${featureAggregates.summary.avgReadabilityScore}%
- **Unsupported Claim Rate:** ${featureAggregates.summary.avgUnsupportedClaimRate}% *(lower is better)*

### 3.3 AI Quiz Generator Quality (Average Overall: **${featureAggregates.quiz.avgOverallScore}/100**)
- **Verified Answer Accuracy (vs. Reference & Source Pages):** ${featureAggregates.quiz.avgReferenceAnswerAccuracyScore}%
- **Explanation Consistency Score:** ${featureAggregates.quiz.avgExplanationConsistencyScore}%
- **Source Grounding Score:** ${featureAggregates.quiz.avgSourceGroundingScore}%
- **Citation Accuracy:** ${featureAggregates.quiz.avgCitationAccuracyScore}%
- **Distractor Quality Score:** ${featureAggregates.quiz.avgDistractorQualityScore}%
- **Question Clarity Score:** ${featureAggregates.quiz.avgQuestionClarityScore}%
- **Topic & Page Coverage Score:** ${featureAggregates.quiz.avgTopicCoverageScore}%
- **Question Count Compliance:** ${featureAggregates.quiz.avgQuestionCountComplianceScore}%
- **Duplicate Question Rate:** ${featureAggregates.quiz.avgDuplicateQuestionRate}% *(lower is better)*

---

## 4. Per-Document Score Breakdown

| Document ID | Subject | Notes Score | Summary Score | Quiz Score | Quiz Answer Accuracy | Citation Accuracy |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
${docRows}

---

## 5. Adversarial Validation & Rejection Probes

| Probe Description | Category | Result | Recorded Rejection Message |
| :--- | :--- | :--- | :--- |
${probeRows}

---

## 6. Operational Telemetry, Latency & Estimated Cost

> **Cost Telemetry Disclaimer:** Costs reported below are **estimated costs** computed from token counts using configured unit rates (\$0.15 per 1M input tokens, \$0.60 per 1M output tokens), not live cloud billing invoices.

- **Generations Attempted:** ${operationalMetrics.totalGenerationsAttempted} (${operationalMetrics.successfulGenerations} succeeded, ${operationalMetrics.failedGenerations} failed — **${operationalMetrics.successRatePercent}% success rate**)
- **Validation Rejections Caught (Adversarial Probes):** ${operationalMetrics.validationRejectionCount}
- **Latency (ms):** Min \`${operationalMetrics.latencyMs.min} ms\`, Avg \`${operationalMetrics.latencyMs.avg} ms\`, Median (P50) \`${operationalMetrics.latencyMs.medianP50} ms\`, P95 \`${operationalMetrics.latencyMs.p95} ms\`, Max \`${operationalMetrics.latencyMs.max} ms\`
- **Token Usage:** \`${operationalMetrics.tokenUsage.totalInputTokens}\` input + \`${operationalMetrics.tokenUsage.totalOutputTokens}\` output = \`${operationalMetrics.tokenUsage.totalTokens}\` total tokens
- **Total Estimated Benchmark Cost:** \`$${operationalMetrics.costUsd.totalEstimatedCostUsd.toFixed(6)} USD\` (Avg \`$${operationalMetrics.costUsd.avgEstimatedCostPerGenerationUsd.toFixed(6)} USD\` per generation)

| Feature | Generations | Avg Latency (ms) | Total Tokens | Total Estimated Cost (USD) | Avg Cost / Generation (USD) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **AI Notes** | ${operationalMetrics.costUsd.byFeature.notes.count} | ${operationalMetrics.costUsd.byFeature.notes.avgLatencyMs} ms | ${operationalMetrics.costUsd.byFeature.notes.totalTokens} | $${operationalMetrics.costUsd.byFeature.notes.totalEstimatedCostUsd.toFixed(6)} | $${operationalMetrics.costUsd.byFeature.notes.avgEstimatedCostUsd.toFixed(6)} |
| **AI Summary** | ${operationalMetrics.costUsd.byFeature.summary.count} | ${operationalMetrics.costUsd.byFeature.summary.avgLatencyMs} ms | ${operationalMetrics.costUsd.byFeature.summary.totalTokens} | $${operationalMetrics.costUsd.byFeature.summary.totalEstimatedCostUsd.toFixed(6)} | $${operationalMetrics.costUsd.byFeature.summary.avgEstimatedCostUsd.toFixed(6)} |
| **AI Quiz** | ${operationalMetrics.costUsd.byFeature.quiz.count} | ${operationalMetrics.costUsd.byFeature.quiz.avgLatencyMs} ms | ${operationalMetrics.costUsd.byFeature.quiz.totalTokens} | $${operationalMetrics.costUsd.byFeature.quiz.totalEstimatedCostUsd.toFixed(6)} | $${operationalMetrics.costUsd.byFeature.quiz.avgEstimatedCostUsd.toFixed(6)} |

---

## 7. Baseline Comparison & Regression Status

- **Baseline Available:** \`${regressionComparison.baselineAvailable}\`
- **Deltas vs. Baseline:** ${
      regressionComparison.deltas
        ? `Notes: \`${regressionComparison.deltas.notesOverallDelta >= 0 ? '+' : ''}${regressionComparison.deltas.notesOverallDelta}\`, Summary: \`${regressionComparison.deltas.summaryOverallDelta >= 0 ? '+' : ''}${regressionComparison.deltas.summaryOverallDelta}\`, Quiz: \`${regressionComparison.deltas.quizOverallDelta >= 0 ? '+' : ''}${regressionComparison.deltas.quizOverallDelta}\``
        : 'Initial baseline established in this run'
    }
- **Regressions Detected:** ${
      regressionComparison.regressionsDetected.length === 0
        ? 'None (0 regressions)'
        : regressionComparison.regressionsDetected.join('; ')
    }
`;
  }
}
