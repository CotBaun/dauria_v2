import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { config, ensureStorageDirectories } from '../config/env.js';
import { initDatabase } from './database.js';

// Pure-Node PNG encoder for subtle watercolor-toned landscape placeholders
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createWatercolorPng(
  width: number,
  height: number,
  palette: {
    skyTop: [number, number, number];
    skyMid: [number, number, number];
    horizon: [number, number, number];
    ridge: [number, number, number];
    ground: [number, number, number];
  },
  ridgeSeed: number
): Buffer {
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1);
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter none

    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1);
      // Soft atmospheric bands + gentle ridge silhouette
      const ridge1 =
        0.52 +
        0.05 * Math.sin(nx * 5.2 + ridgeSeed) +
        0.025 * Math.cos(nx * 11.4 + ridgeSeed * 1.7);
      const ridge2 =
        0.64 +
        0.035 * Math.sin(nx * 3.8 + ridgeSeed * 2.3) +
        0.015 * Math.sin(nx * 9.1);
      const grain = Math.sin(x * 12.9898 + y * 78.233) * 2.2;

      let r: number;
      let g: number;
      let b: number;

      if (ny < ridge1) {
        const t = ny / ridge1;
        if (t < 0.55) {
          const k = t / 0.55;
          r = lerp(palette.skyTop[0], palette.skyMid[0], k);
          g = lerp(palette.skyTop[1], palette.skyMid[1], k);
          b = lerp(palette.skyTop[2], palette.skyMid[2], k);
        } else {
          const k = (t - 0.55) / 0.45;
          r = lerp(palette.skyMid[0], palette.horizon[0], k);
          g = lerp(palette.skyMid[1], palette.horizon[1], k);
          b = lerp(palette.skyMid[2], palette.horizon[2], k);
        }
      } else if (ny < ridge2) {
        const k = (ny - ridge1) / Math.max(0.01, ridge2 - ridge1);
        r = lerp(palette.ridge[0], palette.ridge[0] * 0.88, k);
        g = lerp(palette.ridge[1], palette.ridge[1] * 0.88, k);
        b = lerp(palette.ridge[2], palette.ridge[2] * 0.9, k);
      } else {
        const k = (ny - ridge2) / Math.max(0.01, 1 - ridge2);
        r = lerp(palette.ground[0], palette.ground[0] * 0.86, k);
        g = lerp(palette.ground[1], palette.ground[1] * 0.86, k);
        b = lerp(palette.ground[2], palette.ground[2] * 0.88, k);
      }

      const px = rowStart + 1 + x * 3;
      raw[px] = clamp(r + grain);
      raw[px + 1] = clamp(g + grain);
      raw[px + 2] = clamp(b + grain);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function createGentleAmbientWav(durationSec = 6): Buffer {
  const sampleRate = 22050;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  // Soft warm ambient triad (D3, A3, F#4) with slow fade in/out
  const freqs = [146.83, 220.0, 369.99];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const env = Math.sin((Math.PI * i) / numSamples);
    let sample = 0;
    for (const f of freqs) {
      sample += Math.sin(2 * Math.PI * f * t);
    }
    const val = Math.max(-1, Math.min(1, (sample / freqs.length) * 0.28 * env));
    buf.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
  }

  return buf;
}

function runSeed() {
  ensureStorageDirectories();
  const db = initDatabase();

  const force = process.argv.includes('--force');
  const existingPoems = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM poems`).get() as { cnt: number }
  ).cnt;
  const existingPaintings = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM paintings`).get() as { cnt: number }
  ).cnt;

  if (!force && (existingPoems > 0 || existingPaintings > 0)) {
    console.log('[seed] Database already contains content. Pass --force to reset and reseed.');
    return;
  }

  if (force) {
    db.exec(`
      DELETE FROM music_tracks;
      DELETE FROM poems;
      DELETE FROM poems_cycles;
      DELETE FROM paintings;
    `);
  }

  const coverFile = `covers/${crypto.randomUUID()}.png`;
  fs.writeFileSync(
    path.join(config.mediaDir, coverFile),
    createWatercolorPng(
      960,
      600,
      {
        skyTop: [148, 174, 195],
        skyMid: [228, 206, 184],
        horizon: [236, 193, 152],
        ridge: [122, 102, 134],
        ground: [176, 129, 76],
      },
      1.1
    )
  );

  const p1File = `paintings/${crypto.randomUUID()}.png`;
  fs.writeFileSync(
    path.join(config.mediaDir, p1File),
    createWatercolorPng(
      840,
      580,
      {
        skyTop: [82, 114, 146],
        skyMid: [152, 168, 184],
        horizon: [232, 186, 156],
        ridge: [44, 58, 72],
        ground: [92, 116, 142],
      },
      2.4
    )
  );

  const p2File = `paintings/${crypto.randomUUID()}.png`;
  fs.writeFileSync(
    path.join(config.mediaDir, p2File),
    createWatercolorPng(
      620,
      820,
      {
        skyTop: [120, 146, 170],
        skyMid: [214, 188, 166],
        horizon: [235, 191, 144],
        ridge: [74, 92, 112],
        ground: [132, 150, 168],
      },
      3.7
    )
  );

  const p3File = `paintings/${crypto.randomUUID()}.png`;
  fs.writeFileSync(
    path.join(config.mediaDir, p3File),
    createWatercolorPng(
      720,
      720,
      {
        skyTop: [108, 122, 156],
        skyMid: [172, 152, 178],
        horizon: [226, 182, 158],
        ridge: [94, 78, 112],
        ground: [158, 124, 92],
      },
      0.7
    )
  );

  const audioFile = `audio/${crypto.randomUUID()}.wav`;
  fs.writeFileSync(path.join(config.mediaDir, audioFile), createGentleAmbientWav(6));

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ('cover_image_path', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).run(coverFile);

    const cycle1 = Number(
      db
        .prepare(
          `INSERT INTO poems_cycles (title, description, sort_order, is_published)
           VALUES (?, ?, 0, 1)`
        )
        .run(
          'Вечно Синее Небо',
          'Лирические этюды о ветре над сопками, памяти рода и прозрачной тишине.'
        ).lastInsertRowid
    );

    const cycle2 = Number(
      db
        .prepare(
          `INSERT INTO poems_cycles (title, description, sort_order, is_published)
           VALUES (?, ?, 1, 1)`
        )
        .run('Наброски на воде', 'Короткие стихотворения утреннего света и сумерек.').lastInsertRowid
    );

    db.prepare(
      `INSERT INTO poems (cycle_id, title, body, written_year, sort_order, is_cover_prologue, is_featured, is_published)
       VALUES (?, ?, ?, ?, 0, 1, 0, 1)`
    ).run(
      cycle1,
      '',
      [
        'Там, где Небо с Землёю сходится,',
        'Дышит степь в золотом тепле,',
        'Тихий ветер в траве хороводится',
        'И рисует закат на стекле.',
      ].join('\n'),
      '2024'
    );

    db.prepare(
      `INSERT INTO poems (cycle_id, title, body, written_year, sort_order, is_cover_prologue, is_featured, is_published)
       VALUES (?, ?, ?, ?, 1, 0, 1, 1)`
    ).run(
      cycle1,
      'Отражение на воде',
      [
        'Сквозь тонкий лёд весенней синевы',
        'Проступит тёплый отблеск на рассвете.',
        'Молчат прибрежные пустые острова,',
        'И держит небо на ладони ветер.',
        '',
        'Не торопись назвать увиденное словом —',
        'Побудь в полупрозрачной тишине,',
        'Где акварель закатного покрова',
        'Ложится ровно на живой волне.',
      ].join('\n'),
      '2024'
    );

    db.prepare(
      `INSERT INTO poems (cycle_id, title, body, written_year, sort_order, is_cover_prologue, is_featured, is_published)
       VALUES (?, ?, ?, ?, 2, 0, 0, 1)`
    ).run(
      cycle1,
      'Сопки в сумерках',
      [
        'Лиловый гребень тает за рекой,',
        'Охра остыла, уходя в долину.',
        'Над сопками прозрачный и густой',
        'Ложится индиго, как старая картина.',
      ].join('\n'),
      '2024'
    );

    db.prepare(
      `INSERT INTO poems (cycle_id, title, body, written_year, sort_order, is_cover_prologue, is_featured, is_published)
       VALUES (?, ?, ?, ?, 3, 0, 0, 1)`
    ).run(
      cycle2,
      'Тонкая ветка',
      [
        'Две тёмные ветки на первом снегу,',
        'Неясный след у застывшей кромки.',
        'Я этот вечер в себе сберегу —',
        'Простой, безмятежный и негромкий.',
      ].join('\n'),
      '2024'
    );

    const painting1Id = Number(
      db
        .prepare(
          `INSERT INTO paintings (title, year_or_series, note, image_path, orientation, width, height, sort_order, is_featured, is_published)
           VALUES (?, ?, ?, ?, 'landscape', 840, 580, 0, 1, 1)`
        )
        .run(
          'Остров на закате',
          '2024 · Серия «Вечерняя вода»',
          'Акварельный этюд по сырой бумаге: переход холодного индиго в тёплую полосу неба у горизонта.',
          p1File
        ).lastInsertRowid
    );

    db.prepare(
      `INSERT INTO paintings (title, year_or_series, note, image_path, orientation, width, height, sort_order, is_featured, is_published)
       VALUES (?, ?, ?, ?, 'portrait', 620, 820, 1, 1, 1)`
    ).run(
      'Свет над лиманом',
      '2024 · Серия «Вечерняя вода»',
      'Тонкие слои персиковой охры и серо-синей воды перед самым наступлением тишины.',
      p2File
    );

    db.prepare(
      `INSERT INTO paintings (title, year_or_series, note, image_path, orientation, width, height, sort_order, is_featured, is_published)
       VALUES (?, ?, ?, ?, 'square', 720, 720, 2, 0, 1)`
    ).run(
      'Лиловый перевал',
      '2024 · Степные этюды',
      'Сдержанный переход сумеречной сливы и тёплой степи.',
      p3File
    );

    db.prepare(
      `INSERT INTO music_tracks (title, duration_sec, audio_path, cycle_id, painting_id, sort_order, is_published)
       VALUES (?, 6, ?, ?, ?, 0, 1)`
    ).run('Тихий горизонт (демо-этюд)', audioFile, cycle1, painting1Id);
  });

  tx();
  console.log('[seed] Development sample data created successfully.');
}

runSeed();
