import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { RoomSave } from './room';

/**
 * Saves on disk: one row per room, the whole save as JSON. SQLite keeps each
 * write atomic, so a crash leaves either the old save or the new one.
 */
export class SaveStore {
  private db: DatabaseSync;

  /** `file` is a path, or ':memory:' for tests. */
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS saves (code TEXT PRIMARY KEY, scenario TEXT NOT NULL, version INTEGER NOT NULL, updated_at INTEGER NOT NULL, data TEXT NOT NULL)',
    );
  }

  save(save: RoomSave, nowMs: number): void {
    this.db
      .prepare(
        'INSERT INTO saves (code, scenario, version, updated_at, data) VALUES (?, ?, ?, ?, ?) ' +
          'ON CONFLICT(code) DO UPDATE SET scenario = excluded.scenario, version = excluded.version, updated_at = excluded.updated_at, data = excluded.data',
      )
      .run(save.code, save.scenarioId, save.scenarioVersion, nowMs, JSON.stringify(save));
  }

  /** The save as it was written, whatever version that was. Room.fromSave migrates it. */
  load(code: string): unknown {
    const row = this.db.prepare('SELECT data FROM saves WHERE code = ?').get(code) as { data: string } | undefined;
    return row ? JSON.parse(row.data) : null;
  }

  /** Put a save on disk exactly as given (for tests and for importing an old save). */
  put(code: string, raw: unknown, nowMs: number): void {
    const s = raw as { scenarioId?: string; scenarioVersion?: number };
    this.db
      .prepare('INSERT OR REPLACE INTO saves (code, scenario, version, updated_at, data) VALUES (?, ?, ?, ?, ?)')
      .run(code, s.scenarioId ?? 'unknown', s.scenarioVersion ?? 0, nowMs, JSON.stringify(raw));
  }

  has(code: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM saves WHERE code = ?').get(code);
  }

  count(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM saves').get() as { n: number }).n;
  }

  close(): void {
    this.db.close();
  }
}
