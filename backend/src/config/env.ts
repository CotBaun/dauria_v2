import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve project root: works from backend/src/config, backend/dist/config, or /app/dist/config
function findProjectRoot(): string {
  const candidates = [
    path.resolve(__dirname, '../../..'), // repo root when running inside backend/src/config or backend/dist/config
    path.resolve(__dirname, '../..'),    // /app when running inside Docker /app/dist/config
    process.cwd(),
  ];

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, '.env')) || fs.existsSync(path.join(dir, '.env.example'))) {
      return dir;
    }
  }
  return process.cwd();
}

export const PROJECT_ROOT = findProjectRoot();

const rootEnvPath = path.join(PROJECT_ROOT, '.env');
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

function resolveFromRoot(targetPath: string): string {
  return path.isAbsolute(targetPath) ? targetPath : path.resolve(PROJECT_ROOT, targetPath);
}

function normalizeAdminPath(raw: string | undefined): string {
  const trimmed = (raw || '/k-studio-panel').trim();
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const withoutTrailing = withLeading.replace(/\/+$/, '');
  return withoutTrailing || '/k-studio-panel';
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

const mediaDir = resolveFromRoot(process.env.MEDIA_DIR || './data/media');
const dbPath = resolveFromRoot(process.env.DB_PATH || './data/db/portal.sqlite');

// Auto-detect frontend dist if present
const defaultFrontendCandidates = [
  process.env.FRONTEND_DIST_DIR ? resolveFromRoot(process.env.FRONTEND_DIST_DIR) : '',
  path.join(PROJECT_ROOT, 'frontend', 'dist'),
  path.join(PROJECT_ROOT, 'public'),
].filter(Boolean);

const frontendDistDir =
  defaultFrontendCandidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) ||
  defaultFrontendCandidates[0];

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  host: process.env.HOST || '127.0.0.1',
  port: parsePositiveInt(process.env.PORT, 8095),
  dbPath,
  mediaDir,
  mediaSubdirs: {
    paintings: path.join(mediaDir, 'paintings'),
    covers: path.join(mediaDir, 'covers'),
    audio: path.join(mediaDir, 'audio'),
    tmp: path.join(mediaDir, '.tmp-uploads'),
  },
  frontendDistDir,
  adminPath: normalizeAdminPath(process.env.ADMIN_PATH),
  adminUsername: (process.env.ADMIN_USERNAME || 'admin').trim(),
  adminPasswordHash: (process.env.ADMIN_PASSWORD_HASH || '').trim(),
  sessionSecret: process.env.SESSION_SECRET || 'dev-insecure-change-me-in-env',
  sessionTtlHours: parsePositiveInt(process.env.SESSION_TTL_HOURS, 168),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  maxImageSizeBytes: parsePositiveInt(process.env.MAX_IMAGE_SIZE_MB, 15) * 1024 * 1024,
  maxAudioSizeBytes: parsePositiveInt(process.env.MAX_AUDIO_SIZE_MB, 40) * 1024 * 1024,
};

export function ensureStorageDirectories(): void {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  fs.mkdirSync(config.mediaSubdirs.paintings, { recursive: true });
  fs.mkdirSync(config.mediaSubdirs.covers, { recursive: true });
  fs.mkdirSync(config.mediaSubdirs.audio, { recursive: true });
  fs.mkdirSync(config.mediaSubdirs.tmp, { recursive: true });
}
