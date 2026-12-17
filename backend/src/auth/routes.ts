import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config/env.js';
import { AuthenticatedRequest, requireAuth } from '../middleware/requireAuth.js';
import { verifyPassword } from './password.js';
import { createSession, revokeSession, SESSION_COOKIE_NAME, verifySession } from './session.js';

const loginSchema = z.object({
  username: z.string().min(1, 'Укажите логин'),
  password: z.string().min(1, 'Укажите пароль'),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Слишком много попыток входа. Попробуйте через 15 минут.' },
});

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createAuthRouter(): Router {
  const router = Router();

  router.post('/login', loginLimiter, (req, res, next) => {
    try {
      const { username, password } = loginSchema.parse(req.body);

      if (!config.adminPasswordHash) {
        res.status(503).json({
          error: 'ADMIN_PASSWORD_HASH не настроен на сервере.',
        });
        return;
      }

      const usernameMatches = timingSafeEqualString(username.trim(), config.adminUsername);
      const passwordMatches = verifyPassword(password, config.adminPasswordHash);

      if (!usernameMatches || !passwordMatches) {
        res.status(401).json({ error: 'Неверный логин или пароль.' });
        return;
      }

      const { rawToken, expiresAt } = createSession(config.adminUsername);
      res.cookie(SESSION_COOKIE_NAME, rawToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.cookieSecure,
        path: '/',
        expires: expiresAt,
      });

      res.json({ authenticated: true, username: config.adminUsername });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    revokeSession(token);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.cookieSecure,
      path: '/',
    });
    res.json({ ok: true });
  });

  router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      authenticated: true,
      username: req.adminUser?.username || config.adminUsername,
    });
  });

  router.get('/status', (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = verifySession(token);
    if (!session) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, username: session.username });
  });

  return router;
}
