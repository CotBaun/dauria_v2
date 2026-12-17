import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../../db/database.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { deleteMediaFile } from '../upload/fileValidation.js';

export interface PaintingRow {
  id: number;
  title: string;
  year_or_series: string;
  note: string;
  image_path: string;
  orientation: 'landscape' | 'portrait' | 'square';
  width: number | null;
  height: number | null;
  sort_order: number;
  is_featured: number;
  is_published: number;
  created_at: string;
  updated_at: string;
}

const createPaintingSchema = z.object({
  title: z.string().trim().min(1, 'Укажите название картины').max(240),
  year_or_series: z.string().trim().max(160).optional().default(''),
  note: z.string().max(4000).optional().default(''),
  image_path: z.string().trim().min(1, 'Укажите путь к изображению').max(500),
  orientation: z.enum(['landscape', 'portrait', 'square']).optional().default('landscape'),
  width: z.number().int().positive().nullable().optional().default(null),
  height: z.number().int().positive().nullable().optional().default(null),
  sort_order: z.number().int().optional(),
  is_featured: z.boolean().optional().default(false),
  is_published: z.boolean().optional().default(true),
});

const updatePaintingSchema = createPaintingSchema.partial();

const reorderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1),
});

function formatPainting(row: PaintingRow) {
  return {
    id: row.id,
    title: row.title,
    year_or_series: row.year_or_series,
    note: row.note,
    image_path: row.image_path,
    image_url: `/media/${row.image_path}`,
    orientation: row.orientation,
    width: row.width,
    height: row.height,
    sort_order: row.sort_order,
    is_featured: Boolean(row.is_featured),
    is_published: Boolean(row.is_published),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function createPaintingsAdminRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM paintings ORDER BY sort_order ASC, id ASC`)
      .all() as PaintingRow[];
    res.json(rows.map(formatPainting));
  });

  router.post('/', (req, res, next) => {
    try {
      const data = createPaintingSchema.parse(req.body);
      const db = getDb();

      const maxRow = db
        .prepare(`SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM paintings`)
        .get() as { maxOrder: number };
      const sortOrder = data.sort_order ?? maxRow.maxOrder + 1;

      const info = db
        .prepare(
          `INSERT INTO paintings (
            title, year_or_series, note, image_path, orientation, width, height,
            sort_order, is_featured, is_published
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.title,
          data.year_or_series,
          data.note,
          data.image_path,
          data.orientation,
          data.width,
          data.height,
          sortOrder,
          data.is_featured ? 1 : 0,
          data.is_published ? 1 : 0
        );

      const created = db
        .prepare(`SELECT * FROM paintings WHERE id = ?`)
        .get(Number(info.lastInsertRowid)) as PaintingRow;

      res.status(201).json(formatPainting(created));
    } catch (err) {
      next(err);
    }
  });

  router.patch('/reorder', (req, res, next) => {
    try {
      const { ids } = reorderSchema.parse(req.body);
      const db = getDb();
      const stmt = db.prepare(
        `UPDATE paintings SET sort_order = ?, updated_at = datetime('now') WHERE id = ?`
      );
      const apply = db.transaction((orderedIds: number[]) => {
        orderedIds.forEach((id, index) => {
          stmt.run(index, id);
        });
      });
      apply(ids);
      const rows = db
        .prepare(`SELECT * FROM paintings ORDER BY sort_order ASC, id ASC`)
        .all() as PaintingRow[];
      res.json(rows.map(formatPainting));
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Некорректный ID картины.');
      }

      const db = getDb();
      const existing = db.prepare(`SELECT * FROM paintings WHERE id = ?`).get(id) as
        | PaintingRow
        | undefined;
      if (!existing) {
        throw new HttpError(404, 'Картина не найдена.');
      }

      const data = updatePaintingSchema.parse(req.body);

      db.prepare(
        `UPDATE paintings SET
          title = ?,
          year_or_series = ?,
          note = ?,
          image_path = ?,
          orientation = ?,
          width = ?,
          height = ?,
          sort_order = ?,
          is_featured = ?,
          is_published = ?,
          updated_at = datetime('now')
        WHERE id = ?`
      ).run(
        data.title ?? existing.title,
        data.year_or_series ?? existing.year_or_series,
        data.note ?? existing.note,
        data.image_path ?? existing.image_path,
        data.orientation ?? existing.orientation,
        data.width !== undefined ? data.width : existing.width,
        data.height !== undefined ? data.height : existing.height,
        data.sort_order ?? existing.sort_order,
        data.is_featured !== undefined ? (data.is_featured ? 1 : 0) : existing.is_featured,
        data.is_published !== undefined ? (data.is_published ? 1 : 0) : existing.is_published,
        id
      );

      if (data.image_path && data.image_path !== existing.image_path) {
        const stillReferenced = db
          .prepare(`SELECT COUNT(*) AS cnt FROM paintings WHERE image_path = ?`)
          .get(existing.image_path) as { cnt: number };
        if (stillReferenced.cnt === 0) {
          deleteMediaFile(existing.image_path);
        }
      }

      const updated = db.prepare(`SELECT * FROM paintings WHERE id = ?`).get(id) as PaintingRow;
      res.json(formatPainting(updated));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Некорректный ID картины.');
      }

      const db = getDb();
      const existing = db.prepare(`SELECT * FROM paintings WHERE id = ?`).get(id) as
        | PaintingRow
        | undefined;
      if (!existing) {
        throw new HttpError(404, 'Картина не найдена.');
      }

      db.prepare(`DELETE FROM paintings WHERE id = ?`).run(id);

      const stillReferenced = db
        .prepare(`SELECT COUNT(*) AS cnt FROM paintings WHERE image_path = ?`)
        .get(existing.image_path) as { cnt: number };
      if (stillReferenced.cnt === 0) {
        deleteMediaFile(existing.image_path);
      }

      res.json({ ok: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
