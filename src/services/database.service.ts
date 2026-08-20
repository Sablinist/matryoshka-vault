import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as SQLite from 'expo-sqlite';

import type {
  DecoyComment,
  DecoyNote,
  MoodEntry,
  PrivateNote,
  VaultMedia,
} from '@/types/models';

let decoyDb: SQLite.SQLiteDatabase | null = null;
let vaultDb: SQLite.SQLiteDatabase | null = null;

const mapDecoy = (row: Record<string, unknown>): DecoyNote => ({
  id: String(row.id),
  title: String(row.title),
  body: String(row.body),
  commentCount: Number(row.comment_count ?? 0),
  isGateway: Boolean(row.is_gateway),
  createdAt: Number(row.created_at),
  updatedAt: Number(row.updated_at),
});

const mapPrivate = (row: Record<string, unknown>): PrivateNote => ({
  id: String(row.id),
  title: String(row.title),
  body: String(row.body),
  pinned: Boolean(row.pinned),
  createdAt: Number(row.created_at),
  updatedAt: Number(row.updated_at),
});

const mapMedia = (row: Record<string, unknown>): VaultMedia => ({
  id: String(row.id),
  storedName: String(row.stored_name),
  originalName: String(row.original_name),
  uri: String(row.uri),
  mimeType: String(row.mime_type),
  kind: String(row.kind) === 'video' ? 'video' : 'image',
  size: Number(row.size),
  width: row.width == null ? null : Number(row.width),
  height: row.height == null ? null : Number(row.height),
  duration: row.duration == null ? null : Number(row.duration),
  createdAt: Number(row.created_at),
});

function requireDecoyDb(): SQLite.SQLiteDatabase {
  if (!decoyDb) throw new Error('Decoy database is not initialized');
  return decoyDb;
}

function requireVaultDb(): SQLite.SQLiteDatabase {
  if (!vaultDb) throw new Error('Vault database is locked');
  return vaultDb;
}

export async function initializeDecoyDatabase(): Promise<void> {
  if (decoyDb) return;
  decoyDb = await SQLite.openDatabaseAsync('decoy.db');
  await decoyDb.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS decoy_notes (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      comment TEXT NOT NULL DEFAULT '',
      is_gateway INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS decoy_comments (
      id TEXT PRIMARY KEY NOT NULL,
      note_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (note_id) REFERENCES decoy_notes(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS decoy_comments_note_id_created_at
      ON decoy_comments(note_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS facade_moods (
      id TEXT PRIMARY KEY NOT NULL,
      mood TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    INSERT INTO decoy_comments (id, note_id, body, created_at)
      SELECT lower(hex(randomblob(16))), notes.id, notes.comment, notes.updated_at
      FROM decoy_notes AS notes
      WHERE trim(notes.comment) <> ''
        AND NOT EXISTS (
          SELECT 1 FROM decoy_comments AS comments
          WHERE comments.note_id = notes.id AND comments.body = notes.comment
        );
  `);

  const seeded = await decoyDb.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM decoy_notes',
  );
  if ((seeded?.count ?? 0) === 0) {
    const now = Date.now();
    await decoyDb.withTransactionAsync(async () => {
      await decoyDb?.runAsync(
        'INSERT INTO decoy_notes VALUES (?, ?, ?, ?, ?, ?, ?)',
        Crypto.randomUUID(),
        'Список покупок',
        'Молоко\nХлеб\nЯблоки\nКофе',
        '',
        0,
        now,
        now,
      );
      await decoyDb?.runAsync(
        'INSERT INTO decoy_notes VALUES (?, ?, ?, ?, ?, ?, ?)',
        Crypto.randomUUID(),
        'Планы',
        'Разобрать фотографии\nПозвонить родителям\nПрогуляться вечером',
        '',
        0,
        now,
        now,
      );
      await decoyDb?.runAsync(
        'INSERT INTO decoy_notes VALUES (?, ?, ?, ?, ?, ?, ?)',
        Crypto.randomUUID(),
        'Цитата дня',
        'Иногда новый путь начинается с тихого решения.',
        '',
        1,
        now,
        now,
      );
    });
  }
}

export async function initializeVaultDatabase(keyHex: string): Promise<void> {
  if (vaultDb) return;
  if (!/^[a-f0-9]{64}$/i.test(keyHex)) throw new Error('Invalid vault key');

  const opened = await SQLite.openDatabaseAsync('vault.db');
  try {
    await opened.execAsync(`PRAGMA key = "x'${keyHex}'";`);
    await opened.getFirstAsync('SELECT COUNT(*) AS count FROM sqlite_master');
  } catch (reason) {
    await opened.closeAsync();
    throw reason;
  }
  vaultDb = opened;
  await vaultDb.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS private_notes (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vault_media (
      id TEXT PRIMARY KEY NOT NULL,
      stored_name TEXT UNIQUE NOT NULL,
      original_name TEXT NOT NULL,
      uri TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('image', 'video')),
      size INTEGER NOT NULL DEFAULT 0,
      width INTEGER,
      height INTEGER,
      duration INTEGER,
      created_at INTEGER NOT NULL
    );
  `);
}

export async function rekeyVaultDatabase(oldKeyHex: string, newKeyHex: string): Promise<void> {
  if (!/^[a-f0-9]{64}$/i.test(oldKeyHex) || !/^[a-f0-9]{64}$/i.test(newKeyHex)) {
    throw new Error('Invalid vault rekey material');
  }
  const opened = await SQLite.openDatabaseAsync('vault.db');
  try {
    await opened.execAsync(`PRAGMA key = "x'${oldKeyHex}'";`);
    await opened.getFirstAsync('SELECT COUNT(*) AS count FROM sqlite_master');
    await opened.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
    await opened.execAsync(`PRAGMA rekey = "x'${newKeyHex}'";`);
    await opened.getFirstAsync('SELECT COUNT(*) AS count FROM sqlite_master');
  } finally {
    await opened.closeAsync();
  }
}

export async function deleteVaultDatabase(): Promise<void> {
  await closeVaultDatabase();
  const directory = SQLite.defaultDatabaseDirectory.replace(/^file:\/\//, '');
  const databaseUri = `file://${directory}/vault.db`;
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    await FileSystem.deleteAsync(`${databaseUri}${suffix}`, { idempotent: true });
  }
}

export async function closeVaultDatabase(): Promise<void> {
  if (!vaultDb) return;
  await vaultDb.closeAsync();
  vaultDb = null;
}

export async function listDecoyNotes(): Promise<DecoyNote[]> {
  const rows = await requireDecoyDb().getAllAsync<Record<string, unknown>>(
    `SELECT notes.*,
      (SELECT COUNT(*) FROM decoy_comments WHERE note_id = notes.id) AS comment_count
      FROM decoy_notes AS notes
      ORDER BY notes.updated_at DESC`,
  );
  return rows.map(mapDecoy);
}

export async function saveDecoyNote(note: Partial<DecoyNote> & Pick<DecoyNote, 'title'>): Promise<void> {
  const db = requireDecoyDb();
  const now = Date.now();
  if (note.id) {
    await db.runAsync(
      'UPDATE decoy_notes SET title = ?, body = ?, updated_at = ? WHERE id = ?',
      note.title,
      note.body ?? '',
      now,
      note.id,
    );
    return;
  }
  await db.runAsync(
    'INSERT INTO decoy_notes VALUES (?, ?, ?, ?, 0, ?, ?)',
    Crypto.randomUUID(),
    note.title,
    note.body ?? '',
    '',
    now,
    now,
  );
}

export async function listDecoyComments(noteId: string): Promise<DecoyComment[]> {
  return requireDecoyDb().getAllAsync<DecoyComment>(
    `SELECT id, note_id AS noteId, body, created_at AS createdAt
      FROM decoy_comments
      WHERE note_id = ?
      ORDER BY created_at DESC`,
    noteId,
  );
}

export async function addDecoyComment(noteId: string, body: string): Promise<void> {
  const text = body.trim();
  if (!text) return;
  const db = requireDecoyDb();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO decoy_comments VALUES (?, ?, ?, ?)',
      Crypto.randomUUID(),
      noteId,
      text,
      now,
    );
    await db.runAsync('UPDATE decoy_notes SET updated_at = ? WHERE id = ?', now, noteId);
  });
}

export async function deleteDecoyComment(id: string): Promise<void> {
  await requireDecoyDb().runAsync('DELETE FROM decoy_comments WHERE id = ?', id);
}

export async function deleteDecoyNote(id: string): Promise<void> {
  await requireDecoyDb().runAsync('DELETE FROM decoy_notes WHERE id = ? AND is_gateway = 0', id);
}

export async function addMood(mood: string): Promise<void> {
  await requireDecoyDb().runAsync(
    'INSERT INTO facade_moods VALUES (?, ?, ?)',
    Crypto.randomUUID(),
    mood,
    Date.now(),
  );
}

export async function listMoods(): Promise<MoodEntry[]> {
  return requireDecoyDb().getAllAsync<MoodEntry>(
    'SELECT id, mood, created_at AS createdAt FROM facade_moods ORDER BY created_at DESC LIMIT 7',
  );
}

export async function listPrivateNotes(): Promise<PrivateNote[]> {
  const rows = await requireVaultDb().getAllAsync<Record<string, unknown>>(
    'SELECT * FROM private_notes ORDER BY pinned DESC, updated_at DESC',
  );
  return rows.map(mapPrivate);
}

export async function savePrivateNote(note: Partial<PrivateNote> & Pick<PrivateNote, 'title'>): Promise<void> {
  const db = requireVaultDb();
  const now = Date.now();
  if (note.id) {
    await db.runAsync(
      'UPDATE private_notes SET title = ?, body = ?, pinned = ?, updated_at = ? WHERE id = ?',
      note.title,
      note.body ?? '',
      note.pinned ? 1 : 0,
      now,
      note.id,
    );
    return;
  }
  await db.runAsync(
    'INSERT INTO private_notes VALUES (?, ?, ?, ?, ?, ?)',
    Crypto.randomUUID(),
    note.title,
    note.body ?? '',
    note.pinned ? 1 : 0,
    now,
    now,
  );
}

export async function deletePrivateNote(id: string): Promise<void> {
  await requireVaultDb().runAsync('DELETE FROM private_notes WHERE id = ?', id);
}

export async function listVaultMedia(): Promise<VaultMedia[]> {
  const rows = await requireVaultDb().getAllAsync<Record<string, unknown>>(
    'SELECT * FROM vault_media ORDER BY created_at DESC',
  );
  return rows.map(mapMedia);
}

export async function saveVaultMedia(media: VaultMedia): Promise<void> {
  await requireVaultDb().runAsync(
    `INSERT INTO vault_media
      (id, stored_name, original_name, uri, mime_type, kind, size, width, height, duration, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    media.id,
    media.storedName,
    media.originalName,
    media.uri,
    media.mimeType,
    media.kind,
    media.size,
    media.width,
    media.height,
    media.duration,
    media.createdAt,
  );
}

export async function deleteVaultMediaRecord(id: string): Promise<void> {
  await requireVaultDb().runAsync('DELETE FROM vault_media WHERE id = ?', id);
}

export async function replaceVaultContent(notes: PrivateNote[], media: VaultMedia[]): Promise<void> {
  const db = requireVaultDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM private_notes');
    await db.runAsync('DELETE FROM vault_media');
    for (const note of notes) {
      await db.runAsync(
        'INSERT INTO private_notes VALUES (?, ?, ?, ?, ?, ?)',
        note.id,
        note.title,
        note.body,
        note.pinned ? 1 : 0,
        note.createdAt,
        note.updatedAt,
      );
    }
    for (const item of media) await saveVaultMedia(item);
  });
}
