// Construction de l'application Express (séparée de server.js pour les tests)
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { UPLOAD_DIR } from './middlewares/upload.js';
import authRoutes from './routes/auth.routes.js';
import eventRoutes from './routes/event.routes.js';
import meRoutes from './routes/me.routes.js';
import commentRoutes from './routes/comment.routes.js';
import { notFoundHandler, errorHandler } from './middlewares/error.js';

export function createApp() {
  const app = express();

  app.use(cors({ origin: env.clientUrl })); // CORS limité au frontend
  app.use(express.json({ limit: '100kb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  // nosniff : le navigateur respecte le type déduit de l'extension (.jpg/.png/.webp)
  app.use('/uploads', express.static(UPLOAD_DIR, {
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/me', meRoutes);
  app.use('/api/comments', commentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
