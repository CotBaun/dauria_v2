import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../../config/env.js';

export type MediaKind = 'image' | 'audio';
export type MediaBucket = 'paintings' | 'covers' | 'audio';

interface DetectedFormat {
  ext: string;
  mime: string;
}

const IMAGE_MIME_ALLOWLIST = new Set([
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
]);

const IMAGE_EXT_ALLOWLIST = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const AUDIO_MIME_ALLOWLIST = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'application/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
]);

const AUDIO_EXT_ALLOWLIST = new Set(['.mp3', '.ogg', '.m4a', '.wav']);

function readHeaderBytes(filePath: string, length = 32): Buffer {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

export function detectImageSignature(filePath: string): DetectedFormat | null {
  const buf = readHeaderBytes(filePath, 16);
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }

  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }

  return null;
}

export function detectAudioSignature(filePath: string): DetectedFormat | null {
  const buf = readHeaderBytes(filePath, 16);
  if (buf.length < 4) return null;

  // OGG: OggS
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    return { ext: '.ogg', mime: 'audio/ogg' };
  }

  // WAV: RIFF....WAVE
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return { ext: '.wav', mime: 'audio/wav' };
  }

  // M4A / MP4: ....ftyp
  if (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { ext: '.m4a', mime: 'audio/mp4' };
  }

  // MP3: ID3 tag or MPEG audio frame sync (11 bits set: 0xFFE0)
  if (
    buf.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
  ) {
    return { ext: '.mp3', mime: 'audio/mpeg' };
  }

  return null;
}

export function isAllowedExtensionAndMime(
  kind: MediaKind,
  originalName: string,
  mimeType: string
): boolean {
  const ext = path.extname(originalName).toLowerCase();
  const mime = (mimeType || '').toLowerCase().split(';')[0].trim();

  if (kind === 'image') {
    return IMAGE_EXT_ALLOWLIST.has(ext) && IMAGE_MIME_ALLOWLIST.has(mime);
  }
  return AUDIO_EXT_ALLOWLIST.has(ext) && AUDIO_MIME_ALLOWLIST.has(mime);
}

export function finalizeUploadedFile(
  tempPath: string,
  kind: MediaKind,
  bucket: MediaBucket,
  originalName: string,
  mimeType: string
): { relativePath: string; url: string; mime: string; size: number } {
  if (!isAllowedExtensionAndMime(kind, originalName, mimeType)) {
    throw new Error(
      kind === 'image'
        ? 'Допустимы только изображения JPG, PNG или WEBP.'
        : 'Допустимы только аудиофайлы MP3, OGG, M4A или WAV.'
    );
  }

  const detected =
    kind === 'image' ? detectImageSignature(tempPath) : detectAudioSignature(tempPath);

  if (!detected) {
    throw new Error(
      kind === 'image'
        ? 'Содержимое файла не соответствует формату изображения JPG, PNG или WEBP.'
        : 'Содержимое файла не соответствует формату аудио MP3, OGG, M4A или WAV.'
    );
  }

  const filename = `${crypto.randomUUID()}${detected.ext}`;
  const targetDir = config.mediaSubdirs[bucket];
  const targetPath = path.join(targetDir, filename);

  fs.mkdirSync(targetDir, { recursive: true });
  fs.renameSync(tempPath, targetPath);

  const stat = fs.statSync(targetPath);
  const relativePath = `${bucket}/${filename}`;
  return {
    relativePath,
    url: `/media/${relativePath}`,
    mime: detected.mime,
    size: stat.size,
  };
}

export function resolveSafeMediaPath(relativePath: string): string | null {
  if (!relativePath || typeof relativePath !== 'string') return null;
  const cleaned = relativePath.replace(/^\/+/, '').replace(/^media\//, '');
  if (!cleaned || cleaned.includes('..')) return null;

  const mediaRoot = path.resolve(config.mediaDir);
  const candidate = path.resolve(mediaRoot, cleaned);
  if (!candidate.startsWith(mediaRoot + path.sep)) {
    return null;
  }
  return candidate;
}

export function deleteMediaFile(relativePath: string | null | undefined): void {
  if (!relativePath) return;
  const resolved = resolveSafeMediaPath(relativePath);
  if (!resolved) return;

  try {
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch (err) {
    console.warn('[media] failed to unlink file:', resolved, err);
  }
}

export function safeUnlinkTemp(tempPath: string | undefined): void {
  if (!tempPath) return;
  try {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
  } catch {
    // ignore
  }
}
