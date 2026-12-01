import mongoose from 'mongoose';
import { DocumentModel, DocumentPage } from '../models/Document.js';

export interface RetrievedPageChunk {
  pageNumber: number;
  text: string;
  score: number;
  wordCount: number;
}

export interface RetrieveOptions {
  documentId: string | mongoose.Types.ObjectId;
  studentId: string | mongoose.Types.ObjectId;
  query: string;
  topK?: number;
  minScoreThreshold?: number;
}

// Common English stop words to filter out from query term matching
const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'aren\'t', 'as',
  'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'can', 'cannot',
  'could', 'couldn\'t', 'did', 'didn\'t', 'do', 'does', 'doesn\'t', 'doing', 'don\'t', 'down', 'during',
  'each', 'few', 'for', 'from', 'further', 'had', 'hadn\'t', 'has', 'hasn\'t', 'have', 'haven\'t', 'having',
  'he', 'he\'d', 'he\'ll', 'he\'s', 'her', 'here', 'here\'s', 'hers', 'herself', 'him', 'himself', 'his', 'how',
  'how\'s', 'i', 'i\'d', 'i\'ll', 'i\'m', 'i\'ve', 'if', 'in', 'into', 'is', 'isn\'t', 'it', 'it\'s', 'its',
  'itself', 'let\'s', 'me', 'more', 'most', 'mustn\'t', 'my', 'myself', 'no', 'nor', 'not', 'of', 'off', 'on',
  'once', 'only', 'or', 'other', 'ought', 'our', 'ours', 'ourselves', 'out', 'over', 'own', 'same', 'shan\'t',
  'she', 'she\'d', 'she\'ll', 'she\'s', 'should', 'shouldn\'t', 'so', 'some', 'such', 'than', 'that', 'that\'s',
  'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'there\'s', 'these', 'they', 'they\'d',
  'they\'ll', 'they\'re', 'they\'ve', 'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very',
  'was', 'wasn\'t', 'we', 'we\'d', 'we\'ll', 'we\'re', 'we\'ve', 'were', 'weren\'t', 'what', 'what\'s', 'when',
  'when\'s', 'where', 'where\'s', 'which', 'while', 'who', 'who\'s', 'whom', 'why', 'why\'s', 'with', 'won\'t',
  'would', 'wouldn\'t', 'you', 'you\'d', 'you\'ll', 'you\'re', 'you\'ve', 'your', 'yours', 'yourself', 'yourselves'
]);

export class TutorRagService {
  /**
   * Tokenize text into lowercased alphanumeric terms, filtering short tokens
   */
  public static tokenize(text: string): string[] {
    if (!text || typeof text !== 'string') return [];
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s_-]/g, ' ')
      .split(/\s+/)
      .filter((term) => term.length >= 2);
  }

  /**
   * Extract meaningful keywords from a student question (filtering stop words)
   */
  public static extractKeywords(query: string): string[] {
    const rawTokens = this.tokenize(query);
    const keywords = rawTokens.filter((token) => !STOP_WORDS.has(token));
    // If all tokens were filtered (e.g. "what is it?"), fall back to raw tokens
    return keywords.length > 0 ? keywords : rawTokens;
  }

  /**
   * Calculate BM25 relevance score for a page given query terms, document frequencies,
   * average page word count, and exact phrase matches.
   */
  public static calculateBM25Score(params: {
    queryTerms: string[];
    rawQuery: string;
    pageText: string;
    pageWords: string[];
    termDocFrequencies: Map<string, number>;
    totalPages: number;
    avgPageLength: number;
    k1?: number;
    b?: number;
  }): number {
    const {
      queryTerms,
      rawQuery,
      pageText,
      pageWords,
      termDocFrequencies,
      totalPages,
      avgPageLength,
      k1 = 1.2,
      b = 0.75,
    } = params;

    if (queryTerms.length === 0 || pageWords.length === 0) {
      return 0;
    }

    const docLength = pageWords.length;
    const termCounts = new Map<string, number>();
    for (const w of pageWords) {
      termCounts.set(w, (termCounts.get(w) || 0) + 1);
    }

    let bm25Score = 0;
    let matchedTermsCount = 0;

    for (const term of queryTerms) {
      const tf = termCounts.get(term) || 0;
      if (tf > 0) {
        matchedTermsCount++;
        const df = termDocFrequencies.get(term) || 1;
        // Standard BM25 Robertson-Spärck Jones IDF formula
        const idf = Math.log(1 + (totalPages - df + 0.5) / (df + 0.5));
        const numerator = tf * (k1 + 1);
        const denominator = tf + k1 * (1 - b + b * (docLength / Math.max(1, avgPageLength)));
        bm25Score += idf * (numerator / denominator);
      }
    }

    if (matchedTermsCount === 0) {
      return 0;
    }

    // Exact multi-word phrase matching bonus
    const normalizedQuery = rawQuery.toLowerCase().trim();
    const cleanLowerText = pageText.toLowerCase();
    if (normalizedQuery.length >= 6 && cleanLowerText.includes(normalizedQuery)) {
      bm25Score *= 1.5; // 50% boost for exact phrase inclusion
    }

    // Bigram match boost for consecutive query keywords
    for (let i = 0; i < queryTerms.length - 1; i++) {
      const bigram = `${queryTerms[i]} ${queryTerms[i + 1]}`;
      if (cleanLowerText.includes(bigram)) {
        bm25Score += 1.0;
      }
    }

    return parseFloat(bm25Score.toFixed(4));
  }

  /**
   * Retrieve the top 3-5 most relevant pages from a document for a student question
   */
  public static async retrieveRelevantPages(options: RetrieveOptions): Promise<RetrievedPageChunk[]> {
    const {
      documentId,
      studentId,
      query,
      topK = 5,
      minScoreThreshold = 0.1,
    } = options;

    if (!documentId || !studentId || !query || query.trim().length === 0) {
      return [];
    }

    // 1. Verify document ownership and non-deleting status
    const document = await DocumentModel.findOne({
      _id: documentId,
      studentId,
      isDeleting: { $ne: true },
    }).select('_id pageCount originalFileName');

    if (!document) {
      const err: any = new Error('Document not found or access unauthorized.');
      err.statusCode = 404;
      throw err;
    }

    // 2. Fetch all canonical DocumentPage records for this document
    const pages = await DocumentPage.find({
      documentId: document._id,
    })
      .select('pageNumber cleanedText wordCount')
      .sort({ pageNumber: 1 });

    if (!pages || pages.length === 0) {
      return [];
    }

    // 3. Extract query keywords
    const queryTerms = this.extractKeywords(query);
    if (queryTerms.length === 0) {
      return [];
    }

    // 4. Precompute corpus statistics
    const totalPages = pages.length;
    const tokenizedPages = pages.map((p) => {
      const words = this.tokenize(p.cleanedText);
      return {
        pageNumber: p.pageNumber,
        text: p.cleanedText,
        words,
        wordCount: words.length,
      };
    });

    const totalWords = tokenizedPages.reduce((acc, p) => acc + p.wordCount, 0);
    const avgPageLength = totalWords / Math.max(1, totalPages);

    // Compute document frequency (DF) for each query term
    const termDocFrequencies = new Map<string, number>();
    for (const term of queryTerms) {
      let df = 0;
      for (const p of tokenizedPages) {
        if (p.words.includes(term)) {
          df++;
        }
      }
      termDocFrequencies.set(term, df);
    }

    // 5. Score every page using BM25 lexical ranking
    const scoredPages: RetrievedPageChunk[] = [];
    for (const p of tokenizedPages) {
      const score = this.calculateBM25Score({
        queryTerms,
        rawQuery: query,
        pageText: p.text,
        pageWords: p.words,
        termDocFrequencies,
        totalPages,
        avgPageLength,
      });

      if (score >= minScoreThreshold) {
        scoredPages.push({
          pageNumber: p.pageNumber,
          text: p.text,
          score,
          wordCount: p.wordCount,
        });
      }
    }

    // 6. Sort by descending relevance score, then page number for deterministic ranking
    scoredPages.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.pageNumber - b.pageNumber;
    });

    // 7. Select top K pages (default 5, at least 3 if available and scored)
    const effectiveLimit = Math.max(1, Math.min(topK, 5));
    return scoredPages.slice(0, effectiveLimit);
  }
}
