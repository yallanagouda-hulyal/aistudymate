import { Router } from 'express';
import { StudentController } from '../controllers/student.controller.js';
import { authenticateStudent } from '../middlewares/auth.middleware.js';

const router = Router();

// All student routes require authentication
router.use(authenticateStudent);

router.get('/dashboard', StudentController.getDashboardOverview);
router.get('/profile', StudentController.getProfile);
router.patch('/profile', StudentController.updateProfile);

export default router;
