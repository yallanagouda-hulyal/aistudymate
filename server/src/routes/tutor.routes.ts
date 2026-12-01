import { Router } from 'express';
import { TutorController } from '../controllers/tutor.controller.js';
import { authenticateStudent } from '../middlewares/auth.middleware.js';
import { tutorMessageRateLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

// All AI Tutor routes require authenticated student
router.use(authenticateStudent);

// Conversation management
router.post('/conversations', TutorController.createConversation);
router.get('/conversations', TutorController.listConversations);
router.get('/conversations/:id', TutorController.getConversation);
router.delete('/conversations/:id', TutorController.deleteConversation);

// Message handling with dedicated conversational rate limiting
router.post('/conversations/:id/messages', tutorMessageRateLimiter, TutorController.sendMessage);

export default router;
