import crypto from 'node:crypto';
import fs from 'node:fs';
import { Router, RequestHandler } from 'express';
import multer from 'multer';
import { config } from '../../config/env.js';
import { HttpError } from '../../middleware/errorHandler.js';
import {
  finalizeUploadedFile,
  isAllowedExtensionAndMime,
  MediaBucket,
  MediaKind,
  safeUnlinkTemp,
} from './fileValidation.js';

function createUploader(kind: MediaKind, maxSizeBytes: number) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(config.mediaSubdirs.tmp, { recursive: true });
      cb(null, config.mediaSubdirs.tmp);
    },
    filename: (_req, _file, cb) => {
      cb(null, `tmp-${crypto.randomUUID()}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: maxSizeBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!isAllowedExtensionAndMime(kind, file.originalname, file.mimetype)) {
        cb(
          new HttpError(
            400,
            kind === 'image'
              ? 'Разрешены только изображения JPG, PNG, WEBP.'
              : 'Разрешены только аудиофайлы MP3, OGG, M4A, WAV.'
          )
        );
        return;
      }
      cb(null, true);
    },
  });
}

function makeUploadHandler(kind: MediaKind, bucket: MediaBucket, maxBytes: number): RequestHandler[] {
  const upload = createUploader(kind, maxBytes);

  return [
    upload.single('file'),
    (req, res, next) => {
      const file = req.file;
      if (!file) {
        next(new HttpError(400, 'Файл не передан (поле "file").'));
        return;
      }

      try {
        const saved = finalizeUploadedFile(
          file.path,
          kind,
          bucket,
          file.originalname,
          file.mimetype
        );
        res.status(201).json({
          path: saved.relativePath,
          url: saved.url,
          mime: saved.mime,
          size: saved.size,
        });
      } catch (err) {
        safeUnlinkTemp(file.path);
        const msg = err instanceof Error ? err.message : 'Ошибка проверки файла.';
        next(new HttpError(400, msg));
      }
    },
  ];
}

export function createUploadRouter(): Router {
  const router = Router();

  router.post('/painting', ...makeUploadHandler('image', 'paintings', config.maxImageSizeBytes));
  router.post('/cover', ...makeUploadHandler('image', 'covers', config.maxImageSizeBytes));
  router.post('/audio', ...makeUploadHandler('audio', 'audio', config.maxAudioSizeBytes));

  return router;
}
