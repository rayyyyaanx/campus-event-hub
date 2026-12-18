import { createApp } from '../server/app.js';
import { createAuth } from '../server/auth.js';
import { seed } from '../server/seed.js';
import schemaSql from '../server/schema-text.js';
import { mimeFor } from '../server/mime.js';

const norm = (params) => params.map((value) => {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'bigint') return Number(value);
  return value;
});

/** D1 exec() wants one statement per call, so split the DDL on top-level semicolons. */
function splitSql(sql) {
  const statements = [];
  let current = '';
  let quote = null;
  for (const char of sql) {
    if (quote) {
      if (char === quote) quote = null;
      current += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      current += char;
    } else if (char === ';') {
      if (current.trim()) statements.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

/** Database adapter over Cloudflare D1 (same shape as openNodeDb in server/db.js). */
function createD1Db(d1) {
  return {
    async exec(sql) {
      const statements = splitSql(sql);
      if (statements.length) await d1.batch(statements.map((statement) => d1.prepare(statement)));
    },
    async all(sql, ...params) {
      const result = await d1.prepare(sql).bind(...norm(params)).all();
      return result.results ?? [];
    },
    async get(sql, ...params) {
      return (await d1.prepare(sql).bind(...norm(params)).first()) ?? undefined;
    },
    async run(sql, ...params) {
      const result = await d1.prepare(sql).bind(...norm(params)).run();
      return {
        lastInsertRowid: Number(result?.meta?.last_row_id ?? 0),
        changes: Number(result?.meta?.changes ?? 0),
      };
    },
    async batch(statements) {
      if (!statements.length) return [];
      const prepared = statements.map(([sql, params]) => d1.prepare(sql).bind(...norm(params ?? [])));
      return d1.batch(prepared);
    },
  };
}

/** Upload storage inside the D1 database (works without enabling R2 or KV on the account). */
function createUploadStorage(db) {
  return {
    async put(name, bytes, contentType) {
      await db.run(
        'INSERT OR REPLACE INTO uploads (name, content_type, bytes, created_at) VALUES (?,?,?,?)',
        name, contentType ?? mimeFor(name), bytes, new Date().toISOString(),
      );
    },
    async get(name) {
      const row = await db.get('SELECT content_type, bytes FROM uploads WHERE name = ?', name);
      if (!row) return null;
      let bytes = row.bytes;
      if (bytes instanceof ArrayBuffer) bytes = new Uint8Array(bytes);
      else if (Array.isArray(bytes)) bytes = Uint8Array.from(bytes);
      else if (typeof bytes === 'string') bytes = new TextEncoder().encode(bytes);
      return { bytes, contentType: row.content_type ?? mimeFor(name) };
    },
    async remove(name) {
      await db.run('DELETE FROM uploads WHERE name = ?', name);
    },
  };
}

let readyPromise = null;

async function ensureReady(env) {
  if (!readyPromise) {
    readyPromise = (async () => {
      const db = createD1Db(env.DB);
      await db.exec(schemaSql);
      const count = (await db.get('SELECT COUNT(*) AS c FROM users')).c;
      if (!count) {
        const auth = createAuth({ db, secret: env.JWT_SECRET || 'campus-hub-hosted-secret' });
        await seed({ db, hashPassword: auth.hashPassword });
      }
    })().catch((error) => {
      readyPromise = null;
      throw error;
    });
  }
  return readyPromise;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/uploads/')) {
      const name = decodeURIComponent(url.pathname.slice('/uploads/'.length));
      if (!/^[A-Za-z0-9._-]+$/.test(name)) return new Response('Not found', { status: 404 });
      const object = await createUploadStorage(createD1Db(env.DB)).get(name);
      if (!object) return new Response('Not found', { status: 404 });
      return new Response(object.bytes, {
        headers: { 'Content-Type': object.contentType, 'Cache-Control': 'public, max-age=604800' },
      });
    }

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      await ensureReady(env);
      const db = createD1Db(env.DB);
      const app = createApp({
        db,
        storage: createUploadStorage(db),
        secret: env.JWT_SECRET || 'campus-hub-hosted-secret',
        publicSite: env.PUBLIC_SITE !== 'false',
      });
      const stripped = new URL(request.url);
      stripped.pathname = url.pathname.slice(4) || '/';
      return app.fetch(new Request(stripped.toString(), request));
    }

    return env.ASSETS.fetch(request);
  },
};
