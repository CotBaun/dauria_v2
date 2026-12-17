import { NextFunction, Request, Response } from 'express';
import { SESSION_COOKIE_NAME, verifySession } from '../auth/session.js';

export interface AuthenticatedRequest extends Request {
  adminUser?: { username: string };
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = verifySession(token);
  if (!session) {
    res.status(401).json({ error: 'Требуется авторизация администратора.' });
    return;
  }

  req.adminUser = session;
  next();
}
