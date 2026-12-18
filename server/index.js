import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getRequestListener } from '@hono/node-server';
import { createApp } from './app.js';
import { createAuth } from './auth.js';
import { openNodeDb } from './db.js';
import { createDiskStorage } from './storage.js';
import schemaSql from './schema-text.js';
import { seed } from './seed.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || path.join(here, '..', 'data', 'campus.db');
const secret = process.env.JWT_SECRET || 'demo-only-secret-change-me';

const db = openNodeDb(dbPath);
await db.exec(schemaSql);
if (!(await db.get('SELECT COUNT(*) AS c FROM users')).c) {
  await seed({ db, hashPassword: createAuth({ db, secret }).hashPassword });
}

const storage = createDiskStorage(path.join(here, 'uploads'));
const apiApp = createApp({ db, storage, secret });
const apiListener = getRequestListener((request) => apiApp.fetch(request));

const app = express();
app.disable('x-powered-by');
app.use('/api', apiListener);
app.use('/uploads', express.static(path.join(here, 'uploads'), { maxAge: '7d' }));

const dist = path.join(here, '..', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

app.listen(port, '0.0.0.0', () => {
  console.log(`Campus Event Hub listening on http://0.0.0.0:${port}`);
});
