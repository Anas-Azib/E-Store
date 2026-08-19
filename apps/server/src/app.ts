import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { apiRouter } from './routes';
import { errorHandler, notFoundHandler } from './middleware/error';
import { logger } from './utils/logger';

export function createApp(): express.Express {
  const app = express();

  // Behind Render's proxy, trust the forwarded client IP for rate limiting.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    cors({
      origin(origin, callback) {
        // Non-browser callers (curl, health checks) send no Origin header.
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (env.allowedOrigins.includes(normalized)) return callback(null, true);
        if (!env.isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)) {
          return callback(null, true);
        }
        logger.warn('blocked cross-origin request', { origin });
        return callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: false,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86_400,
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  app.use((req, res, next) => {
    const startedAt = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - startedAt;
      const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'debug';
      logger[level](`${req.method} ${req.originalUrl} ${res.statusCode}`, { ms: duration });
    });
    next();
  });

  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      data: { name: 'techPlus API', version: env.version, docs: '/api/health' },
    });
  });

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
