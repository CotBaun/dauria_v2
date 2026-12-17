import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../../db/database.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { deleteMediaFile } from '../upload/fileValidation.js';

export interface MusicTrackRow {
  id: number;
  title: string;
  duration_sec: number | null;
  audio_path: string;
  cycle_id: number | null;
  painting_id: number | null;
  sort_order: number;
  is_published: number;
  created_at: string;
  updated_at: string;
}

const createTrackSchema = z.object({
  title: z.string().trim().min(1, 'Укажите название композиции').max(200),
  duration_sec: z.number().int().nonnegative().nullable().optional().default(null),
  audio_path: z.string().trim().min(1, 'Укажите путь к аудиофайлу').max(500),
  cycle_id: z.number().int().positive().nullable().optional().default(null),
  painting_id: z.number().int().positive().nullable().optional().default(null),
  sort_order: z.number().int().optional(),
  is_published: z.boolean().optional().default(true),
});

const updateTrackSchema = createTrackSchema.partial();

const reorderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1),
});

function formatTrack(row: MusicTrackRow) {
  return {
    id: row.id,
    title: row.title,
    duration_sec: row.duration_sec,
    audio_path: row.audio_path,
    audio_url: `/media/${row.audio_path}`,
    cycle_id: row.cycle_id,
    painting_id: row.painting_id,
    sort_order: row.sort_order,
    is_published: Boolean(row.is_published),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function createMusicAdminRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM music_tracks ORDER BY sort_order ASC, id ASC`)
      .all() as MusicTrackRow[];
    res.json(rows.map(formatTrack));
  });

  router.post('/', (req, res, next) => {
    try {
      const data = createTrackSchema.parse(req.body);
      const db = getDb();

      if (data.cycle_id !== null) {
        const exists = db.prepare(`SELECT id FROM poems_cycles WHERE id = ?`).get(data.cycle_id);
        if (!exists) throw new HttpError(400, 'Указанный цикл стихов не найден.');
      }
      if (data.painting_id !== null) {
        const exists = db.prepare(`SELECT id FROM paintings WHERE id = ?`).get(data.painting_id);
        if (!exists) throw new HttpError(400, 'Указанная картина не найдена.');
      }

      const maxRow = db
        .prepare(`SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM music_tracks`)
        .get() as { maxOrder: number };
      const sortOrder = data.sort_order ?? maxRow.maxOrder + 1;

      const info = db
        .prepare(
          `INSERT INTO music_tracks (
            title, duration_sec, audio_path, cycle_id, painting_id, sort_order, is_published
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.title,
          data.duration_sec,
          data.audio_path,
          data.cycle_id,
          data.painting_id,
          sortOrder,
          data.is_published ? 1 : 0
        );

      const created = db
        .prepare(`SELECT * FROM music_tracks WHERE id = ?`)
        .get(Number(info.lastInsertRowid)) as MusicTrackRow;
      res.status(201).json(formatTrack(created));
    } catch (err) {
      next(err);
    }
  });

  router.patch('/reorder', (req, res, next) => {
    try {
      const { ids } = reorderSchema.parse(req.body);
      const db = getDb();
      const stmt = db.prepare(
        `UPDATE music_tracks SET sort_order = ?, updated_at = datetime('now') WHERE id = ?`
      );
      const apply = db.transaction((orderedIds: number[]) => {
        orderedIds.forEach((id, index) => stmt.run(index, id));
      });
      apply(ids);
      const rows = db
        .prepare(`SELECT * FROM music_tracks ORDER BY sort_order ASC, id ASC`)
        .all() as MusicTrackRow[];
      res.json(rows.map(formatTrack));
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Некорректный ID трека.');
      }

      const db = getDb();
      const existing = db.prepare(`SELECT * FROM music_tracks WHERE id = ?`).get(id) as
        | MusicTrackRow
        | undefined;
      if (!existing) {
        throw new HttpError(404, 'Композиция не найдена.');
      }

      const data = updateTrackSchema.parse(req.body);

      if (data.cycle_id !== undefined && data.cycle_id !== null) {
        const exists = db.prepare(`SELECT id FROM poems_cycles WHERE id = ?`).get(data.cycle_id);
        if (!exists) throw new HttpError(400, 'Указанный цикл стихов не найден.');
      }
      if (data.painting_id !== undefined && data.painting_id !== null) {
        const exists = db.prepare(`SELECT id FROM paintings WHERE id = ?`).get(data.painting_id);
        if (!exists) throw new HttpError(400, 'Указанная картина не найдена.');
      }

      db.prepare(
        `UPDATE music_tracks SET
          title = ?,
          duration_sec = ?,
          audio_path = ?,
          cycle_id = ?,
          painting_id = ?,
          sort_order = ?,
          is_published = ?,
          updated_at = datetime('now')
        WHERE id = ?`
      ).run(
        data.title ?? existing.title,
        data.duration_sec !== undefined ? data.duration_sec : existing.duration_sec,
        data.audio_path ?? existing.audio_path,
        data.cycle_id !== undefined ? data.cycle_id : existing.cycle_id,
        data.painting_id !== undefined ? data.painting_id : existing.painting_id,
        data.sort_order ?? existing.sort_order,
        data.is_published !== undefined ? (data.is_published ? 1 : 0) : existing.is_published,
        id
      );

      if (data.audio_path && data.audio_path !== existing.audio_path) {
        const stillReferenced = db
          .prepare(`SELECT COUNT(*) AS cnt FROM music_tracks WHERE audio_path = ?`)
          .get(existing.audio_path) as { cnt: number };
        if (stillReferenced.cnt === 0) {
          deleteMediaFile(existing.audio_path);
        }
      }

      const updated = db.prepare(`SELECT * FROM music_tracks WHERE id = ?`).get(id) as MusicTrackRow;
      res.json(formatTrack(updated));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Некорректный ID трека.');
      }
      const db = getDb();
      const existing = db.prepare(`SELECT * FROM music_tracks WHERE id = ?`).get(id) as
        | MusicTrackRow
        | undefined;
      if (!existing) {
        throw new HttpError(404, 'Композиция не найдена.');
      }

      db.prepare(`DELETE FROM music_tracks WHERE id = ?`).run(id);

      const stillReferenced = db
        .prepare(`SELECT COUNT(*) AS cnt FROM music_tracks WHERE audio_path = ?`)
        .get(existing.audio_path) as { cnt: number };
      if (stillReferenced.cnt === 0) {
        deleteMediaFile(existing.audio_path);
      }

      res.json({ ok: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
