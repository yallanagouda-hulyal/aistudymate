import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { DocumentController } from '../controllers/document.controller.js';
import { authenticateStudent } from '../middlewares/auth.middleware.js';
import { uploadRateLimiter } from '../middlewares/rateLimiter.js';
import { env } from '../config/env.js';

const router = Router();

const MAX_UPLOAD_BYTES = env.MAX_PDF_FILE_SIZE_MB * 1024 * 1024;

// Configure Multer for in-memory processing with exact 20 MB ceiling.
// Note: Busboy emits 'limit' when `fileSize === fileSizeLimit`, so setting
// `fileSize: MAX_UPLOAD_BYTES + 1` allows files up to and including exact
// `20 * 1024 * 1024` bytes while aborting at byte `20 * 1024 * 1024 + 1`.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES + 1,
    files: 1,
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
              message: `PDF file exceeds the maximum allowed size of ${env.MAX_PDF_FILE_SIZE_MB} MB.`,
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
