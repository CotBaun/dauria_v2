import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../../db/database.js';
import { HttpError } from '../../middleware/errorHandler.js';

export interface CycleRow {
  id: number;
  title: string;
  description: string;
  sort_order: number;
  is_published: number;
  created_at: string;
  updated_at: string;
}

export interface PoemRow {
  id: number;
  cycle_id: number | null;
  title: string;
  body: string;
  written_year: string;
  sort_order: number;
  is_cover_prologue: number;
  is_featured: number;
  is_published: number;
  created_at: string;
  updated_at: string;
}

const cycleSchema = z.object({
  title: z.string().trim().min(1, 'Укажите название цикла').max(200),
  description: z.string().max(2000).optional().default(''),
  sort_order: z.number().int().optional(),
  is_published: z.boolean().optional().default(true),
});

const cycleUpdateSchema = cycleSchema.partial();

const poemSchema = z.object({
  cycle_id: z.number().int().positive().nullable().optional().default(null),
  title: z.string().max(240).optional().default(''),
  // Preserve exact indentation and stanza breaks; only normalize CRLF -> LF
  body: z
    .string()
    .transform((s) => s.replace(/\r\n/g, '\n'))
    .refine((s) => s.trim().length > 0, 'Текст стихотворения не может быть пустым'),
  written_year: z.string().trim().max(80).optional().default(''),
  sort_order: z.number().int().optional(),
  is_cover_prologue: z.boolean().optional().default(false),
  is_featured: z.boolean().optional().default(false),
  is_published: z.boolean().optional().default(true),
});

const poemUpdateSchema = poemSchema.partial();

const reorderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1),
});

function formatCycle(row: CycleRow) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    sort_order: row.sort_order,
    is_published: Boolean(row.is_published),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function formatPoem(row: PoemRow) {
  return {
    id: row.id,
    cycle_id: row.cycle_id,
    title: row.title,
    body: row.body,
    written_year: row.written_year,
    sort_order: row.sort_order,
    is_cover_prologue: Boolean(row.is_cover_prologue),
    is_featured: Boolean(row.is_featured),
    is_published: Boolean(row.is_published),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function createCyclesAdminRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM poems_cycles ORDER BY sort_order ASC, id ASC`)
      .all() as CycleRow[];
    res.json(rows.map(formatCycle));
  });

  router.post('/', (req, res, next) => {
    try {
      const data = cycleSchema.parse(req.body);
      const db = getDb();
      const maxRow = db
        .prepare(`SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM poems_cycles`)
        .get() as { maxOrder: number };
      const sortOrder = data.sort_order ?? maxRow.maxOrder + 1;

      const info = db
        .prepare(
          `INSERT INTO poems_cycles (title, description, sort_order, is_published)
           VALUES (?, ?, ?, ?)`
        )
        .run(data.title, data.description, sortOrder, data.is_published ? 1 : 0);

      const created = db
        .prepare(`SELECT * FROM poems_cycles WHERE id = ?`)
        .get(Number(info.lastInsertRowid)) as CycleRow;
      res.status(201).json(formatCycle(created));
    } catch (err) {
      next(err);
    }
  });

  router.patch('/reorder', (req, res, next) => {
    try {
      const { ids } = reorderSchema.parse(req.body);
      const db = getDb();
      const stmt = db.prepare(
        `UPDATE poems_cycles SET sort_order = ?, updated_at = datetime('now') WHERE id = ?`
      );
      const apply = db.transaction((orderedIds: number[]) => {
        orderedIds.forEach((id, index) => stmt.run(index, id));
      });
      apply(ids);
      const rows = db
        .prepare(`SELECT * FROM poems_cycles ORDER BY sort_order ASC, id ASC`)
        .all() as CycleRow[];
      res.json(rows.map(formatCycle));
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Некорректный ID цикла.');
      }
      const db = getDb();
      const existing = db.prepare(`SELECT * FROM poems_cycles WHERE id = ?`).get(id) as
        | CycleRow
        | undefined;
      if (!existing) {
        throw new HttpError(404, 'Цикл не найден.');
      }
      const data = cycleUpdateSchema.parse(req.body);

      db.prepare(
        `UPDATE poems_cycles SET
          title = ?,
          description = ?,
          sort_order = ?,
          is_published = ?,
          updated_at = datetime('now')
        WHERE id = ?`
      ).run(
        data.title ?? existing.title,
        data.description ?? existing.description,
        data.sort_order ?? existing.sort_order,
        data.is_published !== undefined ? (data.is_published ? 1 : 0) : existing.is_published,
        id
      );

      const updated = db.prepare(`SELECT * FROM poems_cycles WHERE id = ?`).get(id) as CycleRow;
      res.json(formatCycle(updated));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Некорректный ID цикла.');
      }
      const db = getDb();
      const info = db.prepare(`DELETE FROM poems_cycles WHERE id = ?`).run(id);
      if (info.changes === 0) {
        throw new HttpError(404, 'Цикл не найден.');
      }
      res.json({ ok: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createPoemsAdminRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(`SELECT * FROM poems ORDER BY sort_order ASC, id ASC`)
      .all() as PoemRow[];
    res.json(rows.map(formatPoem));
  });

  router.post('/', (req, res, next) => {
    try {
      const data = poemSchema.parse(req.body);
      const db = getDb();

      if (data.cycle_id !== null) {
        const cycleExists = db
          .prepare(`SELECT id FROM poems_cycles WHERE id = ?`)
          .get(data.cycle_id);
        if (!cycleExists) {
          throw new HttpError(400, 'Выбранный цикл не существует.');
        }
      }

      const createdId = db.transaction(() => {
        if (data.is_cover_prologue) {
          db.prepare(`UPDATE poems SET is_cover_prologue = 0 WHERE is_cover_prologue = 1`).run();
        }
        const maxRow = db
          .prepare(`SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM poems`)
          .get() as { maxOrder: number };
        const sortOrder = data.sort_order ?? maxRow.maxOrder + 1;

        const info = db
          .prepare(
            `INSERT INTO poems (
              cycle_id, title, body, written_year, sort_order,
              is_cover_prologue, is_featured, is_published
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            data.cycle_id,
            data.title.trim(),
            data.body,
            data.written_year,
            sortOrder,
            data.is_cover_prologue ? 1 : 0,
            data.is_featured ? 1 : 0,
            data.is_published ? 1 : 0
          );

        return Number(info.lastInsertRowid);
      })();

      const created = db.prepare(`SELECT * FROM poems WHERE id = ?`).get(createdId) as PoemRow;
      res.status(201).json(formatPoem(created));
    } catch (err) {
      next(err);
    }
  });

  router.patch('/reorder', (req, res, next) => {
    try {
      const { ids } = reorderSchema.parse(req.body);
      const db = getDb();
      const stmt = db.prepare(
        `UPDATE poems SET sort_order = ?, updated_at = datetime('now') WHERE id = ?`
      );
      const apply = db.transaction((orderedIds: number[]) => {
        orderedIds.forEach((id, index) => stmt.run(index, id));
      });
      apply(ids);
      const rows = db
        .prepare(`SELECT * FROM poems ORDER BY sort_order ASC, id ASC`)
        .all() as PoemRow[];
      res.json(rows.map(formatPoem));
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Некорректный ID стихотворения.');
      }

      const db = getDb();
      const existing = db.prepare(`SELECT * FROM poems WHERE id = ?`).get(id) as
        | PoemRow
        | undefined;
      if (!existing) {
        throw new HttpError(404, 'Стихотворение не найдено.');
      }

      const data = poemUpdateSchema.parse(req.body);

      if (data.cycle_id !== undefined && data.cycle_id !== null) {
        const cycleExists = db
          .prepare(`SELECT id FROM poems_cycles WHERE id = ?`)
          .get(data.cycle_id);
        if (!cycleExists) {
          throw new HttpError(400, 'Выбранный цикл не существует.');
        }
      }

      db.transaction(() => {
        if (data.is_cover_prologue === true) {
          db.prepare(`UPDATE poems SET is_cover_prologue = 0 WHERE id != ?`).run(id);
        }

        db.prepare(
          `UPDATE poems SET
            cycle_id = ?,
            title = ?,
            body = ?,
            written_year = ?,
            sort_order = ?,
            is_cover_prologue = ?,
            is_featured = ?,
            is_published = ?,
            updated_at = datetime('now')
          WHERE id = ?`
        ).run(
          data.cycle_id !== undefined ? data.cycle_id : existing.cycle_id,
          data.title !== undefined ? data.title.trim() : existing.title,
          data.body ?? existing.body,
          data.written_year ?? existing.written_year,
          data.sort_order ?? existing.sort_order,
          data.is_cover_prologue !== undefined
            ? data.is_cover_prologue
              ? 1
              : 0
            : existing.is_cover_prologue,
          data.is_featured !== undefined ? (data.is_featured ? 1 : 0) : existing.is_featured,
          data.is_published !== undefined ? (data.is_published ? 1 : 0) : existing.is_published,
          id
        );
      })();

      const updated = db.prepare(`SELECT * FROM poems WHERE id = ?`).get(id) as PoemRow;
      res.json(formatPoem(updated));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Некорректный ID стихотворения.');
      }
      const db = getDb();
      const info = db.prepare(`DELETE FROM poems WHERE id = ?`).run(id);
      if (info.changes === 0) {
        throw new HttpError(404, 'Стихотворение не найдено.');
      }
      res.json({ ok: true, id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
