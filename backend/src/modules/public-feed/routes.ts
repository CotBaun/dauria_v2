import { Router } from 'express';
import { getDb } from '../../db/database.js';
import { MusicTrackRow } from '../music/routes.js';
import { PaintingRow } from '../paintings/routes.js';
import { CycleRow, PoemRow } from '../poems/routes.js';

function mapTrackSummary(row: MusicTrackRow) {
  return {
    id: row.id,
    title: row.title,
    durationSec: row.duration_sec,
    audioUrl: `/media/${row.audio_path}`,
    cycleId: row.cycle_id,
    paintingId: row.painting_id,
  };
}

export function createPublicFeedRouter(): Router {
  const router = Router();

  router.get('/home', (_req, res) => {
    const db = getDb();

    const settingsRows = db.prepare(`SELECT key, value FROM site_settings`).all() as Array<{
      key: string;
      value: string;
    }>;
    const settingsMap: Record<string, string> = {};
    for (const r of settingsRows) {
      settingsMap[r.key] = r.value;
    }

    const coverImagePath = settingsMap.cover_image_path || '';

    const prologueRow = db
      .prepare(
        `SELECT * FROM poems
         WHERE is_published = 1 AND is_cover_prologue = 1
         ORDER BY sort_order ASC, id ASC
         LIMIT 1`
      )
      .get() as PoemRow | undefined;

    const featuredPaintingsRows = db
      .prepare(
        `SELECT * FROM paintings
         WHERE is_published = 1 AND is_featured = 1
         ORDER BY sort_order ASC, id ASC
         LIMIT 2`
      )
      .all() as PaintingRow[];

    // Prefer a published featured poem that is not already the prologue; fall back to any featured published poem
    const featuredPoemRow = (db
      .prepare(
        `SELECT * FROM poems
         WHERE is_published = 1 AND is_featured = 1 AND is_cover_prologue = 0
         ORDER BY sort_order ASC, id ASC
         LIMIT 1`
      )
      .get() ||
      db
        .prepare(
          `SELECT * FROM poems
           WHERE is_published = 1 AND is_featured = 1
           ORDER BY sort_order ASC, id ASC
           LIMIT 1`
        )
        .get()) as PoemRow | undefined;

    const counts = {
      paintings: (
        db.prepare(`SELECT COUNT(*) AS cnt FROM paintings WHERE is_published = 1`).get() as {
          cnt: number;
        }
      ).cnt,
      poems: (
        db.prepare(`SELECT COUNT(*) AS cnt FROM poems WHERE is_published = 1`).get() as {
          cnt: number;
        }
      ).cnt,
      tracks: (
        db.prepare(`SELECT COUNT(*) AS cnt FROM music_tracks WHERE is_published = 1`).get() as {
          cnt: number;
        }
      ).cnt,
    };

    res.json({
      settings: {
        siteTitle: settingsMap.site_title || 'Даурская',
        coverImageUrl: coverImagePath ? `/media/${coverImagePath}` : null,
        coverAlt: settingsMap.cover_alt || '',
        coverSubtitle: settingsMap.cover_subtitle || '',
      },
      prologuePoem: prologueRow
        ? {
            id: prologueRow.id,
            title: prologueRow.title,
            body: prologueRow.body,
            writtenYear: prologueRow.written_year,
          }
        : null,
      featuredPaintings: featuredPaintingsRows.map((p) => ({
        id: p.id,
        title: p.title,
        yearOrSeries: p.year_or_series,
        note: p.note,
        imageUrl: `/media/${p.image_path}`,
        orientation: p.orientation,
        width: p.width,
        height: p.height,
      })),
      featuredPoem: featuredPoemRow
        ? {
            id: featuredPoemRow.id,
            title: featuredPoemRow.title,
            body: featuredPoemRow.body,
            writtenYear: featuredPoemRow.written_year,
            cycleId: featuredPoemRow.cycle_id,
          }
        : null,
      counts,
    });
  });

  router.get('/paintings', (_req, res) => {
    const db = getDb();
    const paintings = db
      .prepare(
        `SELECT * FROM paintings
         WHERE is_published = 1
         ORDER BY sort_order ASC, id ASC`
      )
      .all() as PaintingRow[];

    const tracks = db
      .prepare(
        `SELECT * FROM music_tracks
         WHERE is_published = 1 AND painting_id IS NOT NULL
         ORDER BY sort_order ASC, id ASC`
      )
      .all() as MusicTrackRow[];

    const trackByPainting = new Map<number, ReturnType<typeof mapTrackSummary>>();
    for (const t of tracks) {
      if (t.painting_id !== null && !trackByPainting.has(t.painting_id)) {
        trackByPainting.set(t.painting_id, mapTrackSummary(t));
      }
    }

    res.json(
      paintings.map((p) => ({
        id: p.id,
        title: p.title,
        yearOrSeries: p.year_or_series,
        note: p.note,
        imageUrl: `/media/${p.image_path}`,
        orientation: p.orientation,
        width: p.width,
        height: p.height,
        linkedTrack: trackByPainting.get(p.id) || null,
      }))
    );
  });

  router.get('/poems', (_req, res) => {
    const db = getDb();
    const cycles = db
      .prepare(
        `SELECT * FROM poems_cycles
         WHERE is_published = 1
         ORDER BY sort_order ASC, id ASC`
      )
      .all() as CycleRow[];

    const poems = db
      .prepare(
        `SELECT * FROM poems
         WHERE is_published = 1
         ORDER BY sort_order ASC, id ASC`
      )
      .all() as PoemRow[];

    const tracks = db
      .prepare(
        `SELECT * FROM music_tracks
         WHERE is_published = 1 AND cycle_id IS NOT NULL
         ORDER BY sort_order ASC, id ASC`
      )
      .all() as MusicTrackRow[];

    const trackByCycle = new Map<number, ReturnType<typeof mapTrackSummary>>();
    for (const t of tracks) {
      if (t.cycle_id !== null && !trackByCycle.has(t.cycle_id)) {
        trackByCycle.set(t.cycle_id, mapTrackSummary(t));
      }
    }

    const publishedCycleIds = new Set(cycles.map((c) => c.id));
    const poemsByCycle = new Map<number, PoemRow[]>();
    const uncategorized: PoemRow[] = [];

    for (const poem of poems) {
      if (poem.cycle_id !== null && publishedCycleIds.has(poem.cycle_id)) {
        const list = poemsByCycle.get(poem.cycle_id) || [];
        list.push(poem);
        poemsByCycle.set(poem.cycle_id, list);
      } else {
        uncategorized.push(poem);
      }
    }

    const mapPoem = (p: PoemRow) => ({
      id: p.id,
      cycleId: p.cycle_id,
      title: p.title,
      body: p.body,
      writtenYear: p.written_year,
      isCoverPrologue: Boolean(p.is_cover_prologue),
    });

    res.json({
      cycles: cycles.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        linkedTrack: trackByCycle.get(c.id) || null,
        poems: (poemsByCycle.get(c.id) || []).map(mapPoem),
      })),
      uncategorized: uncategorized.map(mapPoem),
    });
  });

  router.get('/music', (_req, res) => {
    const db = getDb();
    const tracks = db
      .prepare(
        `SELECT * FROM music_tracks
         WHERE is_published = 1
         ORDER BY sort_order ASC, id ASC`
      )
      .all() as MusicTrackRow[];

    res.json(tracks.map(mapTrackSummary));
  });

  return router;
}
