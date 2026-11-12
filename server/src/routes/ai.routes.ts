import { Router } from 'express';
import { AIController } from '../controllers/ai.controller.js';
import { authenticateStudent } from '../middlewares/auth.middleware.js';

const router = Router();

// All AI routes require student authentication
router.use(authenticateStudent);

// Notes Endpoints
router.post('/notes/generate', AIController.generateNotes);
router.get('/notes', AIController.listNotes);
router.get('/notes/:id', AIController.getNoteById);
router.patch('/notes/:id', AIController.updateNote);
router.delete('/notes/:id', AIController.deleteNote);

// Summaries Endpoints
router.post('/summaries/generate', AIController.generateSummaries);
router.get('/summaries', AIController.listSummaries);
router.get('/summaries/:id', AIController.getSummaryById);
router.delete('/summaries/:id', AIController.deleteSummary);

// Job Polling Endpoint
router.get('/jobs/:jobId', AIController.getJobStatus);

export default router;
