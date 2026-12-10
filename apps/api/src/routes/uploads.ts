import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { ApiError } from '../middleware/errorHandler.js';

export const uploadsRouter = Router();

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

const uploadValidationSchema = z.object({
  fileName: z.string().min(1).max(180),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
});

uploadsRouter.post('/uploads/validate', requireAuth, (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = uploadValidationSchema.parse(req.body);

    if (!ALLOWED_MIME_TYPES.has(parsed.mimeType)) {
      throw new ApiError(
        400,
        'INVALID_FILE_TYPE',
        'Only PNG, JPEG, and WebP images are permitted.'
      );
    }

    if (parsed.sizeBytes > MAX_UPLOAD_BYTES) {
      throw new ApiError(
        400,
        'FILE_TOO_LARGE',
        'Uploaded files must be 2 MB or smaller.'
      );
    }

    const safeFileName = parsed.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `covers/${req.user!.id}/${Date.now()}-${safeFileName}`;

    res.status(200).json({
      valid: true,
      storagePath,
      maxBytes: MAX_UPLOAD_BYTES,
    });
  } catch (err) {
    next(err);
  }
});
