import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';
import { authenticateStudent } from '../middlewares/auth.middleware.js';
import { authRateLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

// Public Auth Endpoints (Rate Limited)
router.post('/register', authRateLimiter, AuthController.register);
router.post('/login', authRateLimiter, AuthController.login);

// Session Endpoints
router.post('/logout', AuthController.logout);

// Protected Student Endpoints
router.get('/me', authenticateStudent, AuthController.getMe);
router.post('/onboarding', authenticateStudent, AuthController.completeOnboarding);

export default router;
