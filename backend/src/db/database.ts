import Database from 'better-sqlite3';
import { config, ensureStorageDirectories } from '../config/env.js';
import { DEFAULT_SETTINGS, SCHEMA_SQL } from './schema.js';

let dbInstance: Database.Database | null = null;

export function initDatabase(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  ensureStorageDirectories();
  const db = new Database(config.dbPath);
  db.exec(SCHEMA_SQL);

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)`
  );
  const seedDefaults = db.transaction((entries: Array<[string, string]>) => {
    for (const [key, value] of entries) {
      insertSetting.run(key, value);
    }
  });
  seedDefaults(DEFAULT_SETTINGS);

  dbInstance = db;
  return db;
}

export function getDb(): Database.Database {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
