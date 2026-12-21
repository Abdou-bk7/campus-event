import { Router } from 'express';
import * as ctrl from '../controllers/event.controller.js';
import { validate } from '../middlewares/validate.js';
import { requireAuth, optionalAuth } from '../middlewares/auth.js';
import { uploadImage } from '../middlewares/upload.js';
import {
  idParams, listEventsQuery, createEventSchema, updateEventSchema, commentSchema,
} from '../validators/schemas.js';

const router = Router();
const withId = validate({ params: idParams });

// Public
router.get('/', validate({ query: listEventsQuery }), ctrl.list);
router.get('/:id', withId, optionalAuth, ctrl.detail);
router.get('/:id/comments', withId, ctrl.listComments);

// Connecté (les droits organisateur sont vérifiés dans le service -> 403)
router.post('/', requireAuth, validate({ body: createEventSchema }), ctrl.create);
router.put('/:id', requireAuth, validate({ params: idParams, body: updateEventSchema }), ctrl.update);
router.delete('/:id', requireAuth, withId, ctrl.remove);

router.post('/:id/registrations', requireAuth, withId, ctrl.register);
router.delete('/:id/registrations', requireAuth, withId, ctrl.unregister);
router.get('/:id/registrations.csv', requireAuth, withId, ctrl.exportCsv);

router.post('/:id/comments', requireAuth, validate({ params: idParams, body: commentSchema }), ctrl.addComment);

router.post('/:id/favorite', requireAuth, withId, ctrl.addFavorite);
router.delete('/:id/favorite', requireAuth, withId, ctrl.removeFavorite);

router.post('/:id/image', requireAuth, withId, ctrl.canManageEvent, uploadImage, ctrl.uploadImage);

export default router;
