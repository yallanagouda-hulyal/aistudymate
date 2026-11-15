import fs from 'fs/promises';
import path from 'path';
import {
  EVALUATION_DATASET,
  buildMultiPagePdfFromPages,
  computeDatasetDocumentHash,
} from '../evaluation/dataset.js';
import {
  evaluateNoteQuality,
  evaluateSummaryQuality,
  evaluateQuizQuality,
  computePercentile,
} from '../evaluation/metrics.js';
import { AIBenchmarkRunner } from '../evaluation/runner.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function recordResult(scenario: string, passed: boolean, details?: string) {
  results.push({ scenario, passed, details });
}

async function runBenchmarkEvaluationSuite() {
  console.log('🧪 Starting Task 1F Real-World AI Quality Evaluation & Benchmarking Suite...\n');

  const updateBaseline = process.argv.includes('--update-baseline');
  const useLiveProvider = process.argv.includes('--live');

  // -------------------------------------------------------------------------
  // Scenario 1: Evaluation dataset provenance, diversity, and verification tags
  // -------------------------------------------------------------------------
  {
    const subjects = new Set(EVALUATION_DATASET.map((d) => d.subject));
    const complexities = new Set(EVALUATION_DATASET.map((d) => d.complexity));
    const pageCounts = new Set(EVALUATION_DATASET.map((d) => d.pages.length));
    const allHaveProvenanceAndStatus = EVALUATION_DATASET.every(
      (d) =>
        d.documentId.length > 5 &&
        d.provenance.length > 10 &&
        d.license === 'Public Domain / Open Educational Fixture' &&
        (d.verificationStatus === 'verified_author_curated' ||
          d.verificationStatus === 'unverified') &&
        d.referenceGroundTruth.expectedKeyConcepts.length >= 4 &&
        d.referenceGroundTruth.verifiedFacts.length >= 3 &&
        d.referenceGroundTruth.referenceQuizItems.length >= 3
    );

    const passed =
      EVALUATION_DATASET.length === 4 &&
      subjects.size === 4 &&
      complexities.size === 3 &&
      pageCounts.size === 3 &&
      allHaveProvenanceAndStatus;

    recordResult(
      '1. Evaluation dataset covers 4 subjects, 3 complexities (simple/moderate/difficult), and 2-4 page lengths with provenance',
      passed,
      `Documents=${EVALUATION_DATASET.length}, Subjects=[${Array.from(subjects).join(', ')}], Pages=[${Array.from(pageCounts).join(', ')}]`
    );
  }

  // -------------------------------------------------------------------------
  // Scenario 2: Execute full benchmark runner & generate baseline/latest artifacts
  // -------------------------------------------------------------------------
  const artifact = await AIBenchmarkRunner.runFullBenchmark({
    useLiveProvider,
    updateBaseline,
    saveArtifacts: true,
  });

  {
    const allPdfsValid = artifact.datasetManifest.every((m) => m.pdfValidationPassed === true);
    const allHashesPresent = artifact.datasetManifest.every((m) => m.contentHash.length === 16);

    recordResult(
      '2. Multi-page PDF builder produces valid text-selectable PDFs verified by DocumentProcessingService',
      allPdfsValid && allHashesPresent,
      `Validated ${artifact.datasetManifest.length}/${EVALUATION_DATASET.length} multi-page PDF buffers (${artifact.sampleSize.totalPagesEvaluated} total pages)`
    );
  }

  // -------------------------------------------------------------------------
  // Scenario 3: Notes quality evaluation on grounded vs. degraded/hallucinated notes
  // -------------------------------------------------------------------------
  {
    const notesAgg = artifact.featureAggregates.notes;
    const highQualityBenchmarkNotes =
      notesAgg.avgOverallScore >= 85 &&
      notesAgg.avgSourceGroundingScore >= 85 &&
      notesAgg.avgKeyConceptCoverageScore >= 80 &&
      notesAgg.avgDefinitionAccuracyScore >= 80 &&
      notesAgg.avgCitationAccuracyScore >= 95 &&
      notesAgg.avgUnsupportedClaimRate === 0;

    // Verify evaluator penalizes ungrounded/hallucinated notes containing forbidden false claims
    const polityFixture = EVALUATION_DATASET[0];
    const degradedNoteScorecard = evaluateNoteQuality(
      {
        title: 'Flawed Polity Notes',
        content:
          '## Flawed Notes\n\nArticle 21 can be suspended during a National Emergency. Unrelated astronomy facts from 1999.',
        keyPoints: [
          'Article 21 can be suspended during a National Emergency in 1999.',
          'Completely unrelated claim with fabricated number 98765.',
        ],
        definitions: [],
        formulas: [],
        pageReferences: [99], // invalid page citation
      },
      polityFixture
    );

    const evaluatorCatchesDegradedNote =
      degradedNoteScorecard.overallScore < 40 &&
      degradedNoteScorecard.citationAccuracyScore === 0 &&
      degradedNoteScorecard.unsupportedClaimRate > 0 &&
      degradedNoteScorecard.details.unsupportedClaimsDetected.length >= 2;

    const passed = highQualityBenchmarkNotes && evaluatorCatchesDegradedNote;
    recordResult(
      '3. Notes evaluator scores grounded notes highly and penalizes unsupported claims, missing concepts, and bad citations',
      passed,
      `Grounded Notes Avg=${notesAgg.avgOverallScore}/100 (Grounding=${notesAgg.avgSourceGroundingScore}%, ConceptCov=${notesAgg.avgKeyConceptCoverageScore}%), Degraded Note Score=${degradedNoteScorecard.overallScore}/100`
    );
  }

  // -------------------------------------------------------------------------
  // Scenario 4: Summary quality evaluation (fact preservation, conciseness & density)
  // -------------------------------------------------------------------------
  {
    const sumAgg = artifact.featureAggregates.summary;
    const highQualityBenchmarkSummaries =
      sumAgg.avgOverallScore >= 85 &&
      sumAgg.avgImportantFactPreservationScore >= 80 &&
      sumAgg.avgKeyConceptCoverageScore >= 80 &&
      sumAgg.avgCitationAccuracyScore >= 95 &&
      sumAgg.avgNonRepetitionScore >= 90 &&
      sumAgg.avgUnsupportedClaimRate === 0;

    // Verify that a bloated/repetitive summary without source facts gets penalized (proving length alone is not rewarded)
    const physicsFixture = EVALUATION_DATASET[1];
    const bloatedFillerSentences = Array.from(
      { length: 25 },
      (_, idx) =>
        `This is a long generic filler paragraph number ${idx + 1} that talks broadly about studying science without preserving any actual formulas or definitions.`
    ).join(' ');

    const bloatedSummaryScorecard = evaluateSummaryQuality(
      {
        title: 'Bloated Filler Summary',
        content: bloatedFillerSentences,
        keyTakeaways: [
          'Generic filler takeaway with ungrounded number 8888.',
          'Generic filler takeaway with ungrounded number 8888.',
        ],
        pageReferences: [1],
      },
      physicsFixture
    );

    const penalizesBloatedFiller =
      bloatedSummaryScorecard.importantFactPreservationScore === 0 &&
      bloatedSummaryScorecard.concisenessScore <= 50 &&
      bloatedSummaryScorecard.overallScore < 40;

    const passed = highQualityBenchmarkSummaries && penalizesBloatedFiller;
    recordResult(
      '4. Summary evaluator measures fact preservation & information density rather than raw length alone',
      passed,
      `Grounded Summary Avg=${sumAgg.avgOverallScore}/100 (FactPreservation=${sumAgg.avgImportantFactPreservationScore}%, Conciseness=${sumAgg.avgConcisenessScore}%), Bloated Filler Score=${bloatedSummaryScorecard.overallScore}/100`
    );
  }

  // -------------------------------------------------------------------------
  // Scenario 5: Quiz quality evaluation against independent reference & source ground truth
  // -------------------------------------------------------------------------
  {
    const quizAgg = artifact.featureAggregates.quiz;
    const highQualityBenchmarkQuizzes =
      quizAgg.avgOverallScore >= 85 &&
      quizAgg.avgReferenceAnswerAccuracyScore >= 90 &&
      quizAgg.avgExplanationConsistencyScore >= 95 &&
      quizAgg.avgCitationAccuracyScore >= 90 &&
      quizAgg.avgDistractorQualityScore === 100 &&
      quizAgg.avgQuestionCountComplianceScore === 100 &&
      quizAgg.avgDuplicateQuestionRate === 0;

    // Verify that a quiz where the LLM marks the wrong answer (contradicting reference ground truth) is penalized
    const polityFixture = EVALUATION_DATASET[0];
    const wrongAnswerQuizScorecard = evaluateQuizQuality(
      {
        title: 'Flawed Polity Quiz',
        questions: [
          {
            questionText: 'Which Article of the Indian Constitution abolishes Untouchability?',
            options: ['Article 14', 'Article 15', 'Article 17', 'Article 18'],
            correctOptionIndex: 0, // WRONG: marks Article 14 instead of reference answer Article 17
            explanation: 'Article 14 guarantees equality before the law.',
            sourcePageNumber: 1,
            difficulty: 'easy',
          },
          {
            questionText: 'Which Article was called the heart and soul of the Constitution by Dr. B.R. Ambedkar for constitutional remedies?',
            options: ['Article 19', 'Article 21', 'Article 32', 'Article 12'],
            correctOptionIndex: 0, // WRONG: marks Article 19 instead of reference answer Article 32
            explanation: 'Article 19 guarantees six freedoms.',
            sourcePageNumber: 2,
            difficulty: 'easy',
          },
        ],
      },
      polityFixture,
      5 // requested 5, only provided 2
    );

    const catchesWrongReferenceAnswers =
      wrongAnswerQuizScorecard.referenceAnswerAccuracyScore === 0 &&
      wrongAnswerQuizScorecard.questionCountComplianceScore === 0 &&
      wrongAnswerQuizScorecard.overallScore < 65;

    const passed = highQualityBenchmarkQuizzes && catchesWrongReferenceAnswers;
    recordResult(
      '5. Quiz evaluator verifies correct answers against independent reference ground truth and catches wrong answers',
      passed,
      `Grounded Quiz Avg=${quizAgg.avgOverallScore}/100 (AnswerAcc=${quizAgg.avgReferenceAnswerAccuracyScore}%, ExpConsistency=${quizAgg.avgExplanationConsistencyScore}%), Wrong-Answer Quiz Acc=${wrongAnswerQuizScorecard.referenceAnswerAccuracyScore}%`
    );
  }

  // -------------------------------------------------------------------------
  // Scenario 6: Operational metrics (latency percentiles, token counts, estimated cost breakdown)
  // -------------------------------------------------------------------------
  {
    const op = artifact.operationalMetrics;
    const p50Check = computePercentile([10, 20, 30, 40, 100], 50) === 30;
    const p95Check = computePercentile([10, 20, 30, 40, 100], 95) === 100;

    const hasValidTelemetry =
      op.totalGenerationsAttempted === 12 &&
      op.successfulGenerations === 12 &&
      op.successRatePercent === 100 &&
      op.tokenUsage.totalTokens > 0 &&
      op.costUsd.costMeasurementType === 'estimated_from_configured_token_rates' &&
      op.costUsd.totalEstimatedCostUsd > 0 &&
      Object.keys(op.costUsd.byDocument).length === 4 &&
      op.costUsd.byFeature.notes.count === 4 &&
      op.costUsd.byFeature.summary.count === 4 &&
      op.costUsd.byFeature.quiz.count === 4 &&
      op.validationRejectionCount === 4;

    const passed = p50Check && p95Check && hasValidTelemetry;
    recordResult(
      '6. Operational telemetry accurately records latency (avg/P50/P95), token usage, and estimated USD cost per feature & document',
      passed,
      `Generations=${op.successfulGenerations}/12, TotalTokens=${op.tokenUsage.totalTokens}, EstCost=$${op.costUsd.totalEstimatedCostUsd.toFixed(6)} (${op.costUsd.costMeasurementType})`
    );
  }

  // -------------------------------------------------------------------------
  // Scenario 7: Benchmark report and baseline comparison artifacts persisted & isolated from student DB
  // -------------------------------------------------------------------------
  {
    const resultsDir = AIBenchmarkRunner.getResultsDirectory();
    const baselineFile = path.join(resultsDir, 'baseline-benchmark.json');
    const latestFile = path.join(resultsDir, 'latest-benchmark.json');
    const reportMdFile = path.join(resultsDir, 'BENCHMARK_REPORT.md');

    // Run a second pass to verify baseline comparison works when baseline-benchmark.json already exists
    const secondRun = await AIBenchmarkRunner.runFullBenchmark({
      useLiveProvider: false,
      updateBaseline: false,
      saveArtifacts: true,
    });

    const filesExist = await Promise.all([
      fs.stat(baselineFile),
      fs.stat(latestFile),
      fs.stat(reportMdFile),
    ])
      .then((stats) => stats.every((s) => s.size > 200))
      .catch(() => false);

    const comparisonWorked =
      secondRun.regressionComparison.baselineAvailable === true &&
      secondRun.regressionComparison.regressionsDetected.length === 0 &&
      secondRun.regressionComparison.deltas !== null;

    const passed = filesExist && comparisonWorked;
    recordResult(
      '7. Benchmark persists baseline JSON, latest JSON, and Markdown report and detects 0 regressions across runs',
      passed,
      `baselineAvailable=${secondRun.regressionComparison.baselineAvailable}, regressions=${secondRun.regressionComparison.regressionsDetected.length}, deltas=${JSON.stringify(secondRun.regressionComparison.deltas)}`
    );
  }

  // -------------------------------------------------------------------------
  // Summary Output
  // -------------------------------------------------------------------------
  console.log('\n======================================================');
  console.log('   TASK 1F AI QUALITY EVALUATION & BENCHMARK REPORT   ');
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
  console.log('------------------------------------------------------');
  console.log(
    `Feature Scores (N=${artifact.sampleSize.documentsEvaluated} docs, ${artifact.sampleSize.totalPagesEvaluated} pages, ${artifact.sampleSize.totalQuizQuestionsEvaluated} quiz MCQs):`
  );
  console.log(
    `  • AI Notes Maker  : ${artifact.featureAggregates.notes.avgOverallScore}/100 (Grounding: ${artifact.featureAggregates.notes.avgSourceGroundingScore}%, Concept Coverage: ${artifact.featureAggregates.notes.avgKeyConceptCoverageScore}%, Citations: ${artifact.featureAggregates.notes.avgCitationAccuracyScore}%)`
  );
  console.log(
    `  • AI Summarizer   : ${artifact.featureAggregates.summary.avgOverallScore}/100 (Fact Preservation: ${artifact.featureAggregates.summary.avgImportantFactPreservationScore}%, Concept Coverage: ${artifact.featureAggregates.summary.avgKeyConceptCoverageScore}%, Conciseness: ${artifact.featureAggregates.summary.avgConcisenessScore}%)`
  );
  console.log(
    `  • AI Quiz Gen     : ${artifact.featureAggregates.quiz.avgOverallScore}/100 (Verified Answer Acc: ${artifact.featureAggregates.quiz.avgReferenceAnswerAccuracyScore}%, Explanation Consistency: ${artifact.featureAggregates.quiz.avgExplanationConsistencyScore}%, Citations: ${artifact.featureAggregates.quiz.avgCitationAccuracyScore}%)`
  );
  console.log(
    `  • Operational Cost: $${artifact.operationalMetrics.costUsd.totalEstimatedCostUsd.toFixed(6)} USD estimated (${artifact.operationalMetrics.tokenUsage.totalTokens} tokens, P50 latency: ${artifact.operationalMetrics.latencyMs.medianP50} ms)`
  );
  console.log('======================================================');
  console.log(`Total: ${passedCount}/${results.length} benchmark verification scenarios passed.`);
  console.log('======================================================\n');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runBenchmarkEvaluationSuite().catch((err) => {
  console.error('Fatal AI benchmark evaluation error:', err);
  process.exit(1);
});
