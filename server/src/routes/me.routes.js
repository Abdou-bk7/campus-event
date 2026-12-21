import { Router } from 'express';
import * as ctrl from '../controllers/me.controller.js';
import { updateProfile } from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { profileSchema } from '../validators/schemas.js';

const router = Router();
router.use(requireAuth); // toutes les routes /api/me/* sont réservées aux connectés

router.get('/registrations', ctrl.myRegistrations);
router.get('/events', ctrl.myEvents);
router.get('/favorites', ctrl.myFavorites);
router.put('/profile', validate({ body: profileSchema }), updateProfile);

export default router;
