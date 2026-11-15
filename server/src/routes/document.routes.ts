import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { DocumentController } from '../controllers/document.controller.js';
import { authenticateStudent } from '../middlewares/auth.middleware.js';
import { uploadRateLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

// Configure Multer for in-memory processing
// We set a 10MB limit in multer so files up to 10MB can reach our detailed validation
// (where >5MB files receive a clean user-friendly 400 error)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

// Multer error handling wrapper to provide consistent JSON responses
function handleUploadMiddleware(req: Request, res: Response, next: NextFunction): void {
  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({
            success: false,
            error: {
              message: 'PDF file exceeds the maximum allowed size of 5 MB.',
              statusCode: 400,
            },
          });
          return;
        }
        res.status(400).json({
          success: false,
          error: {
            message: `Upload error: ${err.message}`,
            statusCode: 400,
          },
        });
        return;
      }

      res.status(400).json({
        success: false,
        error: {
          message: err instanceof Error ? err.message : 'File upload failed.',
          statusCode: 400,
        },
      });
      return;
    }
    next();
  });
}

// All document routes require authentication
router.use(authenticateStudent);

// POST /api/documents/upload - Upload a new PDF (Rate limited to 10 uploads / 15 mins)
router.post('/upload', uploadRateLimiter, handleUploadMiddleware, DocumentController.uploadDocument);

// GET /api/documents - List all documents for authenticated student
router.get('/', DocumentController.listDocuments);

// GET /api/documents/:id - Get document details and page breakdown
router.get('/:id', DocumentController.getDocumentById);

// GET /api/documents/:id/file - Download original PDF file
router.get('/:id/file', DocumentController.downloadDocumentFile);

// DELETE /api/documents/:id - Delete document and cleanup disk
router.delete('/:id', DocumentController.deleteDocument);

export default router;
