# AI StudyMate — AI Quality Evaluation & Benchmark Report (Task 1F)

- **Benchmark Version:** `1.0.0-task-1f`
- **Generated At:** `2026-11-16T17:43:20.035Z`
- **Execution Mode:** `deterministic_offline_mock`
- **Configured Provider / Model:** `gemini` / `gemini-3.5-flash-lite`

> **Statistical & Methodological Notice:** This benchmark evaluates **4 curated multi-page documents (11 pages, 12 generation tasks, 20 MCQ items)** plus **4 adversarial validation probes**. Because the sample size is compact ($N = 4$ documents) to keep benchmarking fast and API costs controlled, scores should be interpreted as repeatable engineering regression benchmarks rather than large-population statistical guarantees.

---

## 1. Distinction of Evaluation Layers

| Evaluation Layer | What It Measures | Ground Truth Source |
| :--- | :--- | :--- |
| **1. Deterministic Structural & Citation Validation** | JSON syntax, Zod schema bounds, 4-option distinctness, `correctOptionIndex` bounds ($0..3$), question count compliance, and page citation subset checks | Exact TypeScript/Zod validators & supplied `validPageNumbers` |
| **2. Automated Lexical & Grounding Evaluation** | Token overlap with source pages, numeric entity grounding, sentence/takeaway deduplication, compression ratio, and information density per 100 words | Extracted source page text (`DocumentPage` chunks) |
| **3. Author-Curated Reference Evaluation** | Coverage of expected key concepts, definitions, formulas, verified facts, and reference quiz answers | Curated reference items in `server/src/evaluation/dataset.ts` (`verified_author_curated`) |
| **4. Operational & Cost Telemetry** | Wall-clock latency (avg, median P50, P95), token counts, and estimated USD cost | `perf_hooks` timer & `AIProviderService.calculateCost` ($0.15/1M input, $0.60/1M output) |

---

## 2. Evaluation Dataset Manifest

| Document ID | Subject | Complexity | Pages | Words | Content Hash | Reference Status | PDF Parser Check |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| `eval-doc-polity-fr-01` | Indian Polity | simple | 2 | 322 | `19d2e6c9b192fd57` | `verified_author_curated` | PASS |
| `eval-doc-physics-mech-02` | General Science (Physics) | difficult | 3 | 492 | `e618c6e3f93d880c` | `verified_author_curated` | PASS |
| `eval-doc-history-freedom-03` | Modern Indian History | moderate | 4 | 467 | `e4acaaf60d509b55` | `verified_author_curated` | PASS |
| `eval-doc-economy-rbi-04` | Indian Economy | moderate | 2 | 368 | `4c51f462f477695d` | `verified_author_curated` | PASS |

---

## 3. Feature-Wise Quality Scores

### 3.1 AI Notes Maker Quality (Average Overall: **96/100**)
- **Source Grounding Score:** 100%
- **Key Concept Coverage (vs. Reference Set):** 100%
- **Definition Accuracy:** 100%
- **Formula Coverage:** 100%
- **Citation Accuracy:** 100%
- **Duplicate-Free Score:** 58.75%
- **Unsupported Claim Rate:** 0% *(lower is better)*
- **Content Completeness:** 100%
- **Readability Score:** 100%

### 3.2 AI Summarizer Quality (Average Overall: **99.5/100**)
- **Important Fact Preservation:** 100%
- **Core Concept Coverage:** 100%
- **Citation Accuracy:** 100%
- **Non-Repetition Score:** 97%
- **Conciseness & Information Density Score:** 92.5%
- **Readability Score:** 100%
- **Unsupported Claim Rate:** 0% *(lower is better)*

### 3.3 AI Quiz Generator Quality (Average Overall: **98.25/100**)
- **Verified Answer Accuracy (vs. Reference & Source Pages):** 95%
- **Explanation Consistency Score:** 100%
- **Source Grounding Score:** 100%
- **Citation Accuracy:** 95%
- **Distractor Quality Score:** 100%
- **Question Clarity Score:** 100%
- **Topic & Page Coverage Score:** 100%
- **Question Count Compliance:** 100%
- **Duplicate Question Rate:** 0% *(lower is better)*

---

## 4. Per-Document Score Breakdown

| Document ID | Subject | Notes Score | Summary Score | Quiz Score | Quiz Answer Accuracy | Citation Accuracy |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `eval-doc-polity-fr-01` | Indian Polity | 100/100 | 100/100 | 100/100 | 100% | 100% |
| `eval-doc-physics-mech-02` | General Science (Physics) | 91/100 | 98/100 | 100/100 | 100% | 100% |
| `eval-doc-history-freedom-03` | Modern Indian History | 97/100 | 100/100 | 100/100 | 100% | 100% |
| `eval-doc-economy-rbi-04` | Indian Economy | 96/100 | 100/100 | 93/100 | 80% | 100% |

---

## 5. Adversarial Validation & Rejection Probes

| Probe Description | Category | Result | Recorded Rejection Message |
| :--- | :--- | :--- | :--- |
| Reject fabricated page citation (Page 99 on 2-page Polity doc) | `citation_grounding` | REJECTED (PASS) | AI output contains unsupported or fabricated page reference(s) [99] outside the supplied s |
| Reject quiz question with explanation contradicting correctOptionIndex | `answer_explanation_consistency` | REJECTED (PASS) | AI quiz validation failed: required 5 valid questions, but only 0 passed quality checks. D |
| Reject summary on insufficient source text (< 8 words) | `insufficient_source_content` | REJECTED (PASS) | Insufficient source content to generate accurate summary. The selected pages contain only  |
| Reject repetitive filler note content | `repetition_guard` | REJECTED (PASS) | Invalid note structure: generated note content contains excessive repetition. |

---

## 6. Operational Telemetry, Latency & Estimated Cost

> **Cost Telemetry Disclaimer:** Costs reported below are **estimated costs** computed from token counts using configured unit rates ($0.15 per 1M input tokens, $0.60 per 1M output tokens), not live cloud billing invoices.

- **Generations Attempted:** 12 (12 succeeded, 0 failed — **100% success rate**)
- **Validation Rejections Caught (Adversarial Probes):** 4
- **Latency (ms):** Min `0.38 ms`, Avg `1.63 ms`, Median (P50) `0.78 ms`, P95 `11.14 ms`, Max `11.14 ms`
- **Token Usage:** `9782` input + `6758` output = `16540` total tokens
- **Total Estimated Benchmark Cost:** `$0.005523 USD` (Avg `$0.000460 USD` per generation)

| Feature | Generations | Avg Latency (ms) | Total Tokens | Total Estimated Cost (USD) | Avg Cost / Generation (USD) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **AI Notes** | 4 | 0.95 ms | 7197 | $0.002845 | $0.000711 |
| **AI Summary** | 4 | 0.69 ms | 4189 | $0.001095 | $0.000274 |
| **AI Quiz** | 4 | 3.26 ms | 5154 | $0.001583 | $0.000396 |

---

## 7. Baseline Comparison & Regression Status

- **Baseline Available:** `true`
- **Deltas vs. Baseline:** Notes: `+0`, Summary: `+0`, Quiz: `+0`
- **Regressions Detected:** None (0 regressions)
