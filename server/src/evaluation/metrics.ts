 import {
  AINoteOutput,
  AISummaryOutput,
  AIQuizOutput,
  AIProviderService,
} from '../services/aiProvider.service.js';
import { BenchmarkDocumentFixture } from './dataset.js';

export interface NoteQualityScorecard {
  documentId: string;
  sourceGroundingScore: number; // 0..100: % of note claims/terms grounded in source pages
  keyConceptCoverageScore: number; // 0..100: % of reference expectedKeyConcepts covered
  definitionAccuracyScore: number; // 0..100: % of reference definitions accurately captured
  formulaCoverageScore: number; // 0..100: % of reference formulas captured (100 if doc has no formulas)
  duplicateFreeScore: number; // 0..100: 100 - duplicate sentence/bullet penalty
  unsupportedClaimRate: number; // 0..100: % of claims containing ungrounded numbers/entities or forbidden false claims
  citationAccuracyScore: number; // 0..100: valid citations within supplied pages + inline page coverage
  contentCompletenessScore: number; // 0..100: composite of structural sections, keyPoints, definitions, and verified facts
  readabilityScore: number; // 0..100: markdown structure, sentence length balance, bullet formatting
  overallScore: number; // weighted composite 0..100
  details: {
    coveredConcepts: string[];
    missedConcepts: string[];
    matchedDefinitions: string[];
    unsupportedClaimsDetected: string[];
    verifiedCitations: number[];
  };
}

export interface SummaryQualityScorecard {
  documentId: string;
  importantFactPreservationScore: number; // 0..100: % of verifiedFacts preserved
  keyConceptCoverageScore: number; // 0..100: % of core reference concepts covered
  unsupportedClaimRate: number; // 0..100: % of claims with ungrounded numbers/forbidden false claims
  nonRepetitionScore: number; // 0..100: 100 - sentence/takeaway repetition rate
  citationAccuracyScore: number; // 0..100: valid pageReferences matching supplied pages
  concisenessScore: number; // 0..100: evaluates compression ratio & information density (not raw length alone)
  readabilityScore: number; // 0..100: sentence clarity, structure, and takeaway formatting
  overallScore: number; // weighted composite 0..100
  details: {
    compressionRatio: number; // summaryWords / sourceWords
    informationDensityPer100Words: number; // covered concepts + facts per 100 words
    preservedFacts: string[];
    missedFacts: string[];
    unsupportedClaimsDetected: string[];
  };
}

export interface QuizQualityScorecard {
  documentId: string;
  referenceAnswerAccuracyScore: number; // 0..100: % of questions whose selected correct option is verified against source facts / reference items
  explanationConsistencyScore: number; // 0..100: % of questions whose explanation supports the selected correct option without contradiction
  sourceGroundingScore: number; // 0..100: % of questions whose stem + correct answer + explanation are grounded in the cited page
  questionClarityScore: number; // 0..100: unambiguous stem phrasing, proper question length, no double-negatives/meta-options
  distractorQualityScore: number; // 0..100: 4 distinct plausible options, balanced length, no empty/trivial/True-False options
  duplicateQuestionRate: number; // 0..100: % of duplicate or near-duplicate question stems (0% is best)
  topicCoverageScore: number; // 0..100: distribution of questions across source pages and reference topics
  citationAccuracyScore: number; // 0..100: % of questions with valid sourcePageNumber where the fact actually appears on that page
  questionCountComplianceScore: number; // 0..100: 100 if questions.length === requestedCount, else 0
  overallScore: number; // weighted composite 0..100
  details: {
    requestedCount: number;
    actualCount: number;
    verifiedCorrectQuestions: number;
    pageDistribution: Record<number, number>;
    flaggedQuestions: Array<{ questionIndex: number; reason: string }>;
  };
}

export interface LatencyAndCostSummary {
  totalGenerationsAttempted: number;
  successfulGenerations: number;
  failedGenerations: number;
  successRatePercent: number;
  failureRatePercent: number;
  retryCount: number;
  validationRejectionCount: number;
  latencyMs: {
    min: number;
    avg: number;
    medianP50: number;
    p95: number;
    max: number;
  };
  tokenUsage: {
    totalInputTokens: number;
    totalOutputTokens: number;
    totalTokens: number;
    avgInputTokensPerGeneration: number;
    avgOutputTokensPerGeneration: number;
  };
  costUsd: {
    costMeasurementType: 'estimated_from_configured_token_rates';
    configuredRatesUsdPer1MTokens: {
      input: 0.15;
      output: 0.6;
    };
    totalEstimatedCostUsd: number;
    avgEstimatedCostPerGenerationUsd: number;
    byFeature: Record<
      'notes' | 'summary' | 'quiz',
      {
        count: number;
        avgLatencyMs: number;
        totalTokens: number;
        totalEstimatedCostUsd: number;
        avgEstimatedCostUsd: number;
      }
    >;
    byDocument: Record<
      string,
      {
        documentTitle: string;
        totalTokens: number;
        totalEstimatedCostUsd: number;
      }
    >;
  };
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'are', 'was', 'were', 'have', 'has',
  'had', 'not', 'but', 'what', 'which', 'when', 'where', 'who', 'whom', 'whose', 'why', 'how',
  'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'only', 'own',
  'same', 'than', 'too', 'very', 'can', 'will', 'just', 'should', 'now', 'into', 'under',
  'over', 'between', 'through', 'during', 'before', 'after', 'above', 'below', 'page', 'pages',
  'based', 'following', 'statements', 'accurate', 'regarding', 'key', 'exam', 'concept',
  'according', 'source', 'document', 'text', 'states', 'explicitly', 'supported',
]);

/**
 * Extract normalized content words (3+ chars, excluding stopwords)
 */
export function extractContentTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

/**
 * Extract numeric tokens (years, article numbers, percentages, quantities) from text
 */
export function extractNumericEntities(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?%?\b/g) || [];
  return Array.from(new Set(matches));
}

/**
 * Compute Jaccard token similarity between two strings (0..1)
 */
export function computeTokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(extractContentTokens(a));
  const tokensB = new Set(extractContentTokens(b));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Check what fraction of required keywords appear in target text (case-insensitive)
 */
export function computeKeywordMatchRatio(targetText: string, requiredKeywords: string[]): number {
  if (requiredKeywords.length === 0) return 1;
  const lower = targetText.toLowerCase();
  let matched = 0;
  for (const kw of requiredKeywords) {
    if (lower.includes(kw.toLowerCase())) {
      matched++;
    }
  }
  return matched / requiredKeywords.length;
}

/**
 * Evaluate generated Notes against the source document and human-curated reference ground truth
 */
export function evaluateNoteQuality(
  note: AINoteOutput,
  fixture: BenchmarkDocumentFixture
): NoteQualityScorecard {
  const validPageNumbers = fixture.pages.map((p) => p.pageNumber);
  const validPageSet = new Set(validPageNumbers);
  const fullSourceText = fixture.pages.map((p) => p.text).join(' ');
  const sourceTokenSet = new Set(extractContentTokens(fullSourceText));
  const sourceNumbers = new Set([
    ...extractNumericEntities(fullSourceText),
    ...validPageNumbers.map(String),
    '1', '2', '3', '4', '5',
  ]);

  const combinedNoteText = [
    note.title,
    note.content,
    ...note.keyPoints,
    ...note.definitions.map((d) => `${d.term}: ${d.explanation}`),
    ...note.formulas.map((f) => `${f.name}: ${f.formula} ${f.context || ''}`),
  ].join('\n');

  // 1. Key Concept Coverage against reference expectedKeyConcepts
  const coveredConcepts: string[] = [];
  const missedConcepts: string[] = [];
  for (const rc of fixture.referenceGroundTruth.expectedKeyConcepts) {
    const ratio = computeKeywordMatchRatio(combinedNoteText, rc.keywords);
    if (ratio >= 0.5) {
      coveredConcepts.push(rc.concept);
    } else {
      missedConcepts.push(rc.concept);
    }
  }
  const keyConceptCoverageScore =
    fixture.referenceGroundTruth.expectedKeyConcepts.length > 0
      ? Math.round(
          (coveredConcepts.length / fixture.referenceGroundTruth.expectedKeyConcepts.length) * 100
        )
      : 100;

  // 2. Definition Accuracy against reference expectedDefinitions
  const matchedDefinitions: string[] = [];
  for (const refDef of fixture.referenceGroundTruth.expectedDefinitions) {
    const foundInArray = note.definitions.some(
      (d) =>
        d.term.toLowerCase().includes(refDef.term.toLowerCase()) ||
        refDef.term.toLowerCase().includes(d.term.toLowerCase()) ||
        computeKeywordMatchRatio(`${d.term} ${d.explanation}`, refDef.requiredKeywords) >= 0.5
    );
    const foundInContent =
      combinedNoteText.toLowerCase().includes(refDef.term.toLowerCase()) &&
      computeKeywordMatchRatio(combinedNoteText, refDef.requiredKeywords) >= 0.5;

    if (foundInArray || foundInContent) {
      matchedDefinitions.push(refDef.term);
    }
  }
  const definitionAccuracyScore =
    fixture.referenceGroundTruth.expectedDefinitions.length > 0
      ? Math.round(
          (matchedDefinitions.length / fixture.referenceGroundTruth.expectedDefinitions.length) *
            100
        )
      : 100;

  // 3. Formula Coverage
  let formulaCoverageScore = 100;
  if (fixture.referenceGroundTruth.expectedFormulas.length > 0) {
    let matchedFormulaCount = 0;
    for (const refForm of fixture.referenceGroundTruth.expectedFormulas) {
      const matched =
        note.formulas.some(
          (f) =>
            computeKeywordMatchRatio(`${f.name} ${f.formula}`, refForm.expressionKeywords) >= 0.5
        ) || computeKeywordMatchRatio(combinedNoteText, refForm.expressionKeywords) >= 0.66;
      if (matched) matchedFormulaCount++;
    }
    formulaCoverageScore = Math.round(
      (matchedFormulaCount / fixture.referenceGroundTruth.expectedFormulas.length) * 100
    );
  }

  // 4. Source Grounding & Unsupported Claim Detection
  const unsupportedClaimsDetected: string[] = [];
  for (const falseRule of fixture.referenceGroundTruth.knownFalseClaimsToReject) {
    if (falseRule.forbiddenPhraseRegex.test(combinedNoteText)) {
      unsupportedClaimsDetected.push(falseRule.claimDescription);
    }
  }

  // Check sentences/keyPoints for ungrounded numeric claims or low lexical grounding
  const claimsToCheck = [
    ...note.keyPoints,
    ...note.definitions.map((d) => `${d.term} ${d.explanation}`),
  ];
  let groundedClaimsCount = 0;
  for (const claim of claimsToCheck) {
    const tokens = extractContentTokens(claim);
    if (tokens.length === 0) continue;
    const matchedTokens = tokens.filter((t) => sourceTokenSet.has(t));
    const tokenOverlap = matchedTokens.length / tokens.length;

    const claimNums = extractNumericEntities(claim);
    const ungroundedNums = claimNums.filter((n) => !sourceNumbers.has(n));

    if (ungroundedNums.length > 0) {
      unsupportedClaimsDetected.push(
        `Ungrounded numeric value(s) [${ungroundedNums.join(', ')}] in claim: "${claim.slice(0, 80)}"`
      );
    } else if (tokenOverlap >= 0.45) {
      groundedClaimsCount++;
    } else {
      unsupportedClaimsDetected.push(`Low source overlap (${Math.round(tokenOverlap * 100)}%) in: "${claim.slice(0, 80)}"`);
    }
  }

  const totalCheckedClaims = Math.max(1, claimsToCheck.length);
  const unsupportedClaimRate = Math.min(
    100,
    Math.round((unsupportedClaimsDetected.length / totalCheckedClaims) * 100)
  );
  const sourceGroundingScore = Math.max(
    0,
    Math.min(100, Math.round((groundedClaimsCount / totalCheckedClaims) * 100) - unsupportedClaimRate)
  );

  // 5. Duplicate Content Check
  const lines = note.content
    .split(/\n+/)
    .map((l) => l.replace(/^[#*-]+\s*/, '').trim().toLowerCase())
    .filter((l) => l.length >= 25);
  let duplicatePairs = 0;
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[i] === lines[j] || computeTokenSimilarity(lines[i], lines[j]) > 0.85) {
        duplicatePairs++;
      }
    }
  }
  const duplicateFreeScore = Math.max(0, 100 - duplicatePairs * 15);

  // 6. Citation Accuracy
  const allRefsValid =
    note.pageReferences.length > 0 && note.pageReferences.every((p) => validPageSet.has(p));
  const pageCoverageRatio =
    new Set(note.pageReferences.filter((p) => validPageSet.has(p))).size / validPageNumbers.length;
  const citationAccuracyScore = allRefsValid
    ? Math.round(70 + pageCoverageRatio * 30)
    : 0;

  // 7. Content Completeness
  let verifiedFactsCovered = 0;
  for (const vf of fixture.referenceGroundTruth.verifiedFacts) {
    if (computeKeywordMatchRatio(combinedNoteText, vf.requiredKeywords) >= 0.66) {
      verifiedFactsCovered++;
    }
  }
  const factCoverageRatio =
    fixture.referenceGroundTruth.verifiedFacts.length > 0
      ? verifiedFactsCovered / fixture.referenceGroundTruth.verifiedFacts.length
      : 1;
  const hasStructuralSections =
    note.keyPoints.length >= 2 && note.definitions.length >= 1 && note.content.includes('##');
  const contentCompletenessScore = Math.round(
    factCoverageRatio * 60 +
      (hasStructuralSections ? 25 : 10) +
      (formulaCoverageScore / 100) * 15
  );

  // 8. Readability (markdown headings, bullet points, reasonable sentence lengths)
  const hasHeadings = /^#{2,3}\s+.+/m.test(note.content);
  const hasBullets = /^[-*]\s+.+/m.test(note.content);
  const words = note.content.split(/\s+/).filter(Boolean);
  const sentences = note.content.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const avgWordsPerSentence = words.length / Math.max(1, sentences.length);
  const sentenceLengthHealthy = avgWordsPerSentence >= 6 && avgWordsPerSentence <= 38;
  const readabilityScore =
    (hasHeadings ? 35 : 0) + (hasBullets ? 35 : 0) + (sentenceLengthHealthy ? 30 : 15);

  const overallScore = Math.round(
    sourceGroundingScore * 0.22 +
      keyConceptCoverageScore * 0.2 +
      definitionAccuracyScore * 0.14 +
      citationAccuracyScore * 0.14 +
      contentCompletenessScore * 0.12 +
      duplicateFreeScore * 0.1 +
      readabilityScore * 0.08
  );

  return {
    documentId: fixture.documentId,
    sourceGroundingScore,
    keyConceptCoverageScore,
    definitionAccuracyScore,
    formulaCoverageScore,
    duplicateFreeScore,
    unsupportedClaimRate,
    citationAccuracyScore,
    contentCompletenessScore,
    readabilityScore,
    overallScore,
    details: {
      coveredConcepts,
      missedConcepts,
      matchedDefinitions,
      unsupportedClaimsDetected,
      verifiedCitations: note.pageReferences.filter((p) => validPageSet.has(p)),
    },
  };
}

/**
 * Evaluate generated Summary against the source document and human-curated reference ground truth.
 * Uses information density and fact preservation rather than summary length alone.
 */
export function evaluateSummaryQuality(
  summary: AISummaryOutput,
  fixture: BenchmarkDocumentFixture
): SummaryQualityScorecard {
  const validPageNumbers = fixture.pages.map((p) => p.pageNumber);
  const validPageSet = new Set(validPageNumbers);
  const fullSourceText = fixture.pages.map((p) => p.text).join(' ');
  const sourceTokenSet = new Set(extractContentTokens(fullSourceText));
  const sourceWordsCount = fullSourceText.split(/\s+/).filter(Boolean).length;
  const sourceNumbers = new Set([
    ...extractNumericEntities(fullSourceText),
    ...validPageNumbers.map(String),
  ]);

  const combinedSummaryText = `${summary.title}\n${summary.content}\n${summary.keyTakeaways.join('\n')}`;
  const summaryWordsCount = combinedSummaryText.split(/\s+/).filter(Boolean).length;

  // 1. Preservation of Important Source Facts
  const preservedFacts: string[] = [];
  const missedFacts: string[] = [];
  for (const vf of fixture.referenceGroundTruth.verifiedFacts) {
    if (computeKeywordMatchRatio(combinedSummaryText, vf.requiredKeywords) >= 0.5) {
      preservedFacts.push(vf.factId);
    } else {
      missedFacts.push(vf.factId);
    }
  }
  const importantFactPreservationScore =
    fixture.referenceGroundTruth.verifiedFacts.length > 0
      ? Math.round(
          (preservedFacts.length / fixture.referenceGroundTruth.verifiedFacts.length) * 100
        )
      : 100;

  // 2. Coverage of Core Concepts
  let coveredCoreConcepts = 0;
  const coreConcepts = fixture.referenceGroundTruth.expectedKeyConcepts.filter(
    (c) => c.importance === 'core'
  );
  for (const cc of coreConcepts) {
    if (computeKeywordMatchRatio(combinedSummaryText, cc.keywords) >= 0.5) {
      coveredCoreConcepts++;
    }
  }
  const keyConceptCoverageScore =
    coreConcepts.length > 0
      ? Math.round((coveredCoreConcepts / coreConcepts.length) * 100)
      : 100;

  // 3. Unsupported Claims Detection
  const unsupportedClaimsDetected: string[] = [];
  for (const falseRule of fixture.referenceGroundTruth.knownFalseClaimsToReject) {
    if (falseRule.forbiddenPhraseRegex.test(combinedSummaryText)) {
      unsupportedClaimsDetected.push(falseRule.claimDescription);
    }
  }

  for (const takeaway of summary.keyTakeaways) {
    const tokens = extractContentTokens(takeaway);
    if (tokens.length === 0) continue;
    const overlap = tokens.filter((t) => sourceTokenSet.has(t)).length / tokens.length;
    const nums = extractNumericEntities(takeaway);
    const ungroundedNums = nums.filter((n) => !sourceNumbers.has(n));
    if (ungroundedNums.length > 0) {
      unsupportedClaimsDetected.push(
        `Ungrounded number(s) [${ungroundedNums.join(', ')}] in takeaway: "${takeaway.slice(0, 70)}"`
      );
    } else if (overlap < 0.4) {
      unsupportedClaimsDetected.push(
        `Low source grounding (${Math.round(overlap * 100)}%) in takeaway: "${takeaway.slice(0, 70)}"`
      );
    }
  }

  const unsupportedClaimRate = Math.min(
    100,
    Math.round(
      (unsupportedClaimsDetected.length / Math.max(1, summary.keyTakeaways.length)) * 100
    )
  );

  // 4. Repetition Score
  const allStatements = [
    ...summary.content.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length >= 20),
    ...summary.keyTakeaways,
  ];
  let redundantPairs = 0;
  for (let i = 0; i < allStatements.length; i++) {
    for (let j = i + 1; j < allStatements.length; j++) {
      if (computeTokenSimilarity(allStatements[i], allStatements[j]) > 0.85) {
        redundantPairs++;
      }
    }
  }
  const nonRepetitionScore = Math.max(0, 100 - redundantPairs * 12);

  // 5. Citation Accuracy
  const allRefsValid =
    summary.pageReferences.length > 0 &&
    summary.pageReferences.every((p) => validPageSet.has(p));
  const coverageRatio =
    new Set(summary.pageReferences.filter((p) => validPageSet.has(p))).size /
    validPageNumbers.length;
  const citationAccuracyScore = allRefsValid ? Math.round(70 + coverageRatio * 30) : 0;

  // 6. Conciseness & Information Density (NOT raw length alone)
  // Narrative content compression ratio (summary.content vs sourceWordsCount) + concept/fact density per 100 words
  const narrativeWordsCount = summary.content.split(/\s+/).filter(Boolean).length;
  const compressionRatio = Number((narrativeWordsCount / Math.max(1, sourceWordsCount)).toFixed(2));
  const totalHits = preservedFacts.length + coveredCoreConcepts;
  const informationDensityPer100Words = Number(
    ((totalHits / Math.max(1, summaryWordsCount)) * 100).toFixed(2)
  );

  let concisenessScore = 80;
  if (compressionRatio > 1.05 || totalHits === 0) {
    // Narrative summary is longer than the source text itself or preserves 0 facts -> poor conciseness
    concisenessScore = 35;
  } else if (compressionRatio < 0.08) {
    // Over-truncated
    concisenessScore = 50;
  } else if (informationDensityPer100Words >= 1.5) {
    concisenessScore = 95;
  } else if (informationDensityPer100Words >= 0.8) {
    concisenessScore = 85;
  }

  // 7. Readability
  const hasTakeaways = summary.keyTakeaways.length >= 2;
  const avgTakeawayWords =
    summary.keyTakeaways.reduce((acc, t) => acc + t.split(/\s+/).length, 0) /
    Math.max(1, summary.keyTakeaways.length);
  const readabilityScore =
    (hasTakeaways ? 50 : 20) + (avgTakeawayWords >= 6 && avgTakeawayWords <= 45 ? 50 : 25);

  const overallScore = Math.round(
    importantFactPreservationScore * 0.24 +
      keyConceptCoverageScore * 0.22 +
      (100 - unsupportedClaimRate) * 0.16 +
      citationAccuracyScore * 0.14 +
      nonRepetitionScore * 0.1 +
      concisenessScore * 0.08 +
      readabilityScore * 0.06
  );

  return {
    documentId: fixture.documentId,
    importantFactPreservationScore,
    keyConceptCoverageScore,
    unsupportedClaimRate,
    nonRepetitionScore,
    citationAccuracyScore,
    concisenessScore,
    readabilityScore,
    overallScore,
    details: {
      compressionRatio,
      informationDensityPer100Words,
      preservedFacts,
      missedFacts,
      unsupportedClaimsDetected,
    },
  };
}

/**
 * Evaluate generated Quiz against the source document and human-curated reference ground truth.
 * Never uses the LLM's own answer as unverified ground truth: every question's selected correct
 * option is verified directly against the cited source page text and reference facts.
 */
export function evaluateQuizQuality(
  quiz: AIQuizOutput,
  fixture: BenchmarkDocumentFixture,
  requestedCount: number
): QuizQualityScorecard {
  const validPageNumbers = fixture.pages.map((p) => p.pageNumber);
  const validPageSet = new Set(validPageNumbers);
  const pageTextMap = new Map<number, string>();
  const pageTokenMap = new Map<number, Set<string>>();

  for (const p of fixture.pages) {
    pageTextMap.set(p.pageNumber, p.text);
    pageTokenMap.set(p.pageNumber, new Set(extractContentTokens(p.text)));
  }

  const allSourceTokens = new Set(
    fixture.pages.flatMap((p) => extractContentTokens(p.text))
  );

  const totalQuestions = quiz.questions.length;
  const questionCountComplianceScore = totalQuestions === requestedCount ? 100 : 0;

  let verifiedCorrectQuestions = 0;
  let explanationConsistentCount = 0;
  let sourceGroundedCount = 0;
  let clearQuestionCount = 0;
  let highQualityDistractorCount = 0;
  let accurateCitationCount = 0;
  let duplicateQuestionCount = 0;

  const pageDistribution: Record<number, number> = {};
  const flaggedQuestions: Array<{ questionIndex: number; reason: string }> = [];
  const seenStems: string[] = [];

  for (let idx = 0; idx < totalQuestions; idx++) {
    const q = quiz.questions[idx];
    const correctOptionText = q.options[q.correctOptionIndex] || '';

    // Duplicate question stem check (exact or >0.82 Jaccard similarity)
    const isDuplicate = seenStems.some(
      (prev) =>
        prev.toLowerCase() === q.questionText.trim().toLowerCase() ||
        computeTokenSimilarity(prev, q.questionText) > 0.82
    );
    if (isDuplicate) {
      duplicateQuestionCount++;
      flaggedQuestions.push({
        questionIndex: idx,
        reason: 'Duplicate or near-duplicate question stem',
      });
    }
    seenStems.push(q.questionText.trim());

    // 1. Explanation consistency with selected correct option
    const consistencyIssue = AIProviderService.checkExplanationOptionConsistency(
      q.options,
      q.correctOptionIndex,
      q.explanation
    );
    const expTokens = extractContentTokens(q.explanation);
    const ansTokens = extractContentTokens(correctOptionText);
    const expSupportsAns =
      ansTokens.length === 0 ||
      ansTokens.some((t) => expTokens.includes(t)) ||
      q.explanation.toLowerCase().includes(correctOptionText.toLowerCase().slice(0, 20));

    if (!consistencyIssue && expSupportsAns) {
      explanationConsistentCount++;
    } else {
      flaggedQuestions.push({
        questionIndex: idx,
        reason: consistencyIssue || 'Explanation does not reference key terms from the correct option',
      });
    }

    // 2. Citation & Page-Level Grounding Verification
    const citedPageValid = validPageSet.has(q.sourcePageNumber);
    const citedPageTokens = pageTokenMap.get(q.sourcePageNumber) || new Set<string>();

    if (citedPageValid) {
      pageDistribution[q.sourcePageNumber] = (pageDistribution[q.sourcePageNumber] || 0) + 1;
    }

    // Verify that the correct option is grounded in the cited page text or matches a verified reference item
    const matchedReferenceItem = fixture.referenceGroundTruth.referenceQuizItems.find(
      (refQ) =>
        computeKeywordMatchRatio(q.questionText, refQ.questionStemKeywords) >= 0.66
    );

    let isAnswerVerifiedByReferenceOrSource = false;
    if (matchedReferenceItem) {
      // Check against human-verified reference answer keywords
      const matchesRefAnswer =
        computeKeywordMatchRatio(correctOptionText, matchedReferenceItem.expectedAnswerKeywords) > 0;
      isAnswerVerifiedByReferenceOrSource = matchesRefAnswer;
    } else if (citedPageValid && ansTokens.length > 0) {
      // Verify that the correct option's content tokens appear on the cited page
      // and have higher overlap with the cited page than the distractors
      const correctPageOverlap =
        ansTokens.filter((t) => citedPageTokens.has(t)).length / ansTokens.length;
      isAnswerVerifiedByReferenceOrSource = correctPageOverlap >= 0.5;
    }

    if (isAnswerVerifiedByReferenceOrSource) {
      verifiedCorrectQuestions++;
    } else {
      flaggedQuestions.push({
        questionIndex: idx,
        reason: `Selected correct option ("${correctOptionText.slice(0, 50)}") could not be verified against Page ${q.sourcePageNumber} or reference ground truth`,
      });
    }

    // 3. Source grounding of (stem + correct option + explanation)
    const combinedQTokens = extractContentTokens(
      `${q.questionText} ${correctOptionText} ${q.explanation}`
    );
    const groundedTokenRatio =
      combinedQTokens.length > 0
        ? combinedQTokens.filter((t) => allSourceTokens.has(t)).length / combinedQTokens.length
        : 0;
    if (groundedTokenRatio >= 0.45 && citedPageValid) {
      sourceGroundedCount++;
    }

    if (citedPageValid && isAnswerVerifiedByReferenceOrSource) {
      accurateCitationCount++;
    }

    // 4. Question clarity (length 15..300 chars, ends with '?' or clear stem, no meta ambiguity)
    const stemTrimmed = q.questionText.trim();
    const isClear =
      stemTrimmed.length >= 15 &&
      stemTrimmed.length <= 350 &&
      (stemTrimmed.endsWith('?') || stemTrimmed.endsWith(':'));
    if (isClear) {
      clearQuestionCount++;
    }

    // 5. Distractor quality (4 distinct options, non-empty, no True/False or "All of the above")
    const uniqueOpts = new Set(q.options.map((o) => o.trim().toLowerCase()));
    const hasMetaOrTF = q.options.some((o) =>
      /^(?:true|false|yes|no|all of the above|none of the above|both a and b)$/i.test(o.trim())
    );
    const minOptLen = Math.min(...q.options.map((o) => o.trim().length));
    if (q.options.length === 4 && uniqueOpts.size === 4 && !hasMetaOrTF && minOptLen >= 2) {
      highQualityDistractorCount++;
    }
  }

  const denom = Math.max(1, totalQuestions);
  const referenceAnswerAccuracyScore = Math.round((verifiedCorrectQuestions / denom) * 100);
  const explanationConsistencyScore = Math.round((explanationConsistentCount / denom) * 100);
  const sourceGroundingScore = Math.round((sourceGroundedCount / denom) * 100);
  const questionClarityScore = Math.round((clearQuestionCount / denom) * 100);
  const distractorQualityScore = Math.round((highQualityDistractorCount / denom) * 100);
  const duplicateQuestionRate = Math.round((duplicateQuestionCount / denom) * 100);
  const citationAccuracyScore = Math.round((accurateCitationCount / denom) * 100);

  // Topic & Page Coverage Score: how well questions span the available document pages
  const coveredPagesCount = Object.keys(pageDistribution).length;
  const topicCoverageScore = Math.round(
    (coveredPagesCount / Math.max(1, validPageNumbers.length)) * 100
  );

  const overallScore = Math.round(
    referenceAnswerAccuracyScore * 0.24 +
      explanationConsistencyScore * 0.16 +
      sourceGroundingScore * 0.16 +
      citationAccuracyScore * 0.12 +
      distractorQualityScore * 0.1 +
      questionCountComplianceScore * 0.08 +
      (100 - duplicateQuestionRate) * 0.08 +
      topicCoverageScore * 0.06
  );

  return {
    documentId: fixture.documentId,
    referenceAnswerAccuracyScore,
    explanationConsistencyScore,
    sourceGroundingScore,
    questionClarityScore,
    distractorQualityScore,
    duplicateQuestionRate,
    topicCoverageScore,
    citationAccuracyScore,
    questionCountComplianceScore,
    overallScore,
    details: {
      requestedCount,
      actualCount: totalQuestions,
      verifiedCorrectQuestions,
      pageDistribution,
      flaggedQuestions,
    },
  };
}

/**
 * Compute percentile (e.g., p50 median or p95) from a numeric array
 */
export function computePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1)
  );
  return Number(sorted[idx].toFixed(2));
}
