import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../../db/database.js';
import { deleteMediaFile } from '../upload/fileValidation.js';

const ALLOWED_KEYS = new Set([
  'site_title',
  'cover_image_path',
  'cover_alt',
  'cover_subtitle',
]);

const updateSettingsSchema = z.record(z.string(), z.string().max(2000));

function readSettingsMap(): Record<string, string> {
  const db = getDb();
  const rows = db.prepare(`SELECT key, value FROM site_settings`).all() as Array<{
    key: string;
    value: string;
  }>;
  const out: Record<string, string> = {};
  for (const row of rows) {
    out[row.key] = row.value;
  }
  return out;
}

export function createSettingsAdminRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(readSettingsMap());
  });

  router.put('/', (req, res, next) => {
    try {
      const payload = updateSettingsSchema.parse(req.body);
      const db = getDb();
      const prevSettings = readSettingsMap();
      const prevCover = prevSettings.cover_image_path || '';

      const upsert = db.prepare(`
        INSERT INTO site_settings (key, value, updated_at)
        VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
      `);

      const apply = db.transaction((entries: Array<[string, string]>) => {
        for (const [key, val] of entries) {
          if (ALLOWED_KEYS.has(key)) {
            upsert.run(key, val);
          }
        }
      });

      apply(Object.entries(payload));

      if (
        typeof payload.cover_image_path === 'string' &&
        prevCover &&
        prevCover !== payload.cover_image_path
      ) {
        deleteMediaFile(prevCover);
      }

      res.json(readSettingsMap());
    } catch (err) {
      next(err);
    }
  });

  return router;
}
