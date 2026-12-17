import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function noStoreMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const first = err.errors[0];
    res.status(400).json({
      error: first ? `${first.path.join('.') || 'field'}: ${first.message}` : 'Некорректные данные.',
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'Файл превышает допустимый размер.' });
      return;
    }
    res.status(400).json({ error: `Ошибка загрузки файла: ${err.message}` });
    return;
  }

  console.error('[portal-backend] unexpected error:', err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
}
