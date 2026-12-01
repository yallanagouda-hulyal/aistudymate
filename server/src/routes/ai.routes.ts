import { Router } from 'express';
import { AIController } from '../controllers/ai.controller.js';
import tutorRoutes from './tutor.routes.js';
import { authenticateStudent } from '../middlewares/auth.middleware.js';
import { aiGenerationRateLimiter, jobPollRateLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

// All AI routes require student authentication
router.use(authenticateStudent);

// Notes Endpoints
router.post('/notes/generate', aiGenerationRateLimiter, AIController.generateNotes);
router.get('/notes', AIController.listNotes);
router.get('/notes/:id', AIController.getNoteById);
router.patch('/notes/:id', AIController.updateNote);
router.delete('/notes/:id', AIController.deleteNote);

// Summaries Endpoints
router.post('/summaries/generate', aiGenerationRateLimiter, AIController.generateSummaries);
router.get('/summaries', AIController.listSummaries);
router.get('/summaries/:id', AIController.getSummaryById);
router.delete('/summaries/:id', AIController.deleteSummary);

// Quizzes Endpoints
router.post('/quizzes/generate', aiGenerationRateLimiter, AIController.generateQuiz);
router.get('/quizzes', AIController.listQuizzes);
router.get('/quizzes/:id', AIController.getQuizById);
router.post('/quizzes/:id/start', AIController.startQuizAttempt);
router.get('/quizzes/:id/active-attempt', AIController.getActiveAttempt);
router.patch('/quizzes/:id/attempts/:attemptId/progress', AIController.saveAttemptProgress);
router.post('/quizzes/:id/submit', AIController.submitQuizAttempt);
router.get('/quizzes/:id/attempts', AIController.listQuizAttempts);
router.delete('/quizzes/:id', AIController.deleteQuiz);

// Mind Maps Endpoints
router.post('/mindmaps/generate', aiGenerationRateLimiter, AIController.generateMindMap);
router.get('/mindmaps', AIController.listMindMaps);
router.get('/mindmaps/:id', AIController.getMindMapById);
router.delete('/mindmaps/:id', AIController.deleteMindMap);

// Flashcards & Spaced Repetition Endpoints
router.post('/flashcards/generate', aiGenerationRateLimiter, AIController.generateFlashcards);
router.get('/flashcards', AIController.listFlashcards);
router.get('/flashcards/decks', AIController.listFlashcardDecks);
router.get('/flashcards/due', AIController.getDueFlashcards);
router.delete('/flashcards/decks/:deckName', AIController.deleteFlashcardDeck);
router.get('/flashcards/:id', AIController.getFlashcardById);
router.patch('/flashcards/:id', AIController.updateFlashcard);
router.post('/flashcards/:id/review', AIController.reviewFlashcard);
router.get('/flashcards/:id/history', AIController.getFlashcardReviewHistory);
router.delete('/flashcards/:id', AIController.deleteFlashcard);

// Job Polling Endpoint (Rate limited to 120 polling reqs / min)
router.get('/jobs/:jobId', jobPollRateLimiter, AIController.getJobStatus);

// Feature 7 AI Study Tutor Endpoints
router.use('/tutor', tutorRoutes);

export default router;
