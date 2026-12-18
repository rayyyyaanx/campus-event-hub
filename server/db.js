import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/** D1 and node:sqlite disagree about undefined/boolean bindings; normalise once here. */
const norm = (params) => params.map((value) => {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'bigint') return Number(value);
  return value;
});

/** Async database adapter over node:sqlite (same shape as the D1 adapter in worker/db.js). */
export function openNodeDb(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const raw = new DatabaseSync(dbPath);
  raw.exec('PRAGMA journal_mode = WAL;');
  raw.exec('PRAGMA foreign_keys = ON;');

  const adapter = {
    raw,
    async exec(sql) {
      raw.exec(sql);
    },
    async all(sql, ...params) {
      return raw.prepare(sql).all(...norm(params));
    },
    async get(sql, ...params) {
      return raw.prepare(sql).get(...norm(params));
    },
    async run(sql, ...params) {
      const result = raw.prepare(sql).run(...norm(params));
      return {
        lastInsertRowid: Number(result.lastInsertRowid ?? 0),
        changes: Number(result.changes ?? 0),
      };
    },
    async batch(statements) {
      const results = [];
      for (const [sql, params] of statements) results.push(await adapter.run(sql, ...(params ?? [])));
      return results;
    },
    close() {
      raw.close();
    },
  };
  return adapter;
}
