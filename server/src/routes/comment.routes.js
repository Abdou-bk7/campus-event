import { Router } from 'express';
import { deleteComment } from '../controllers/me.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { idParams } from '../validators/schemas.js';

const router = Router();
router.delete('/:id', requireAuth, validate({ params: idParams }), deleteComment);
export default router;
