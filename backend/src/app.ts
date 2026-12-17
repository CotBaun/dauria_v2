import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import helmet from 'helmet';
import { createAuthRouter } from './auth/routes.js';
import { config } from './config/env.js';
import { getDb } from './db/database.js';
import { errorHandler, noStoreMiddleware } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import { createMusicAdminRouter } from './modules/music/routes.js';
import { createPaintingsAdminRouter } from './modules/paintings/routes.js';
import { createCyclesAdminRouter, createPoemsAdminRouter } from './modules/poems/routes.js';
import { createPublicFeedRouter } from './modules/public-feed/routes.js';
import { createSettingsAdminRouter } from './modules/settings/routes.js';
import { createUploadRouter } from './modules/upload/routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-origin' },
      contentSecurityPolicy: false,
    })
  );

  if (!config.isProd) {
    app.use(
      cors({
        origin: true,
        credentials: true,
      })
    );
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    const db = getDb();
    db.prepare('SELECT 1 AS ok').get();
    res.json({
      status: 'ok',
      db: 'connected',
      timestamp: new Date().toISOString(),
    });
  });

  // Safe static media serving with Range support (audio scrubbing) and nosniff
  app.use(
    '/media',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
    express.static(config.mediaDir, {
      dotfiles: 'deny',
      etag: true,
      lastModified: true,
      acceptRanges: true,
      maxAge: '365d',
      immutable: true,
    })
  );

  // Public read-only API
  app.use('/api/public', createPublicFeedRouter());

  // Admin auth (rate-limited login + status/logout)
  app.use('/api/admin/auth', noStoreMiddleware, createAuthRouter());

  // Protected Admin CRUD & Uploads
  const adminRouter = express.Router();
  adminRouter.use(noStoreMiddleware, requireAuth);
  adminRouter.use('/settings', createSettingsAdminRouter());
  adminRouter.use('/paintings', createPaintingsAdminRouter());
  adminRouter.use('/cycles', createCyclesAdminRouter());
  adminRouter.use('/poems', createPoemsAdminRouter());
  adminRouter.use('/music', createMusicAdminRouter());
  adminRouter.use('/upload', createUploadRouter());

  app.use('/api/admin', adminRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Production / built frontend static serving
  const publicIndexPath = path.join(config.frontendDistDir, 'index.html');
  const adminIndexPath = path.join(config.frontendDistDir, 'admin.html');

  if (fs.existsSync(publicIndexPath)) {
    // Never expose admin.html directly at /admin.html
    app.get('/admin.html', (_req, res) => {
      res.status(404).send('Not Found');
    });

    // Serve hidden admin panel strictly under config.adminPath
    if (fs.existsSync(adminIndexPath)) {
      app.get([config.adminPath, `${config.adminPath}/*`], (_req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        res.sendFile(adminIndexPath);
      });
    }

    // Serve compiled assets and public root files (without auto-serving index.html before our routes)
    app.use(
      express.static(config.frontendDistDir, {
        index: false,
        maxAge: '7d',
      })
    );

    // Public SPA fallback (only for GET requests not matching /api or /media)
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/media/')) {
        next();
        return;
      }
      res.sendFile(publicIndexPath);
    });
  }

  app.use(errorHandler);

  return app;
}
