import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase | null = null;

export function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('triptracker.db');
  }
  return db;
}

export async function initDB(): Promise<void> {
  const database = getDb();

  await database.execAsync(`PRAGMA journal_mode = WAL;`);
  await database.execAsync(`PRAGMA foreign_keys = ON;`);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#6C63FF',
      icon TEXT NOT NULL DEFAULT 'folder'
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      destination TEXT NOT NULL,
      start_date INTEGER NOT NULL,
      end_date INTEGER NOT NULL,
      notes TEXT,
      budget REAL,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      date INTEGER NOT NULL,
      duration REAL,
      count INTEGER NOT NULL DEFAULT 1,
      notes TEXT,
      completed INTEGER NOT NULL DEFAULT 0
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS targets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'monthly',
      metric TEXT NOT NULL DEFAULT 'count',
      target_value REAL NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );
  `);

  // Column migrations for existing databases — safe to re-run (errors ignored)
  const migrations = [
    `ALTER TABLE activities ADD COLUMN category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL`,
    `ALTER TABLE activities ADD COLUMN duration REAL`,
    `ALTER TABLE activities ADD COLUMN count INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE targets ADD COLUMN category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL`,
    `ALTER TABLE targets ADD COLUMN type TEXT NOT NULL DEFAULT 'monthly'`,
    `ALTER TABLE targets ADD COLUMN metric TEXT NOT NULL DEFAULT 'count'`,
  ];

  for (const sql of migrations) {
    try {
      await database.execAsync(sql);
    } catch {
      // Column already exists — expected on subsequent app launches
    }
  }
}
