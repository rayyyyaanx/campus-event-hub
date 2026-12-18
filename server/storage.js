import fs from 'node:fs';
import path from 'node:path';
import { mimeFor } from './mime.js';

/** Upload storage over a local folder (same shape as the R2 adapter in worker/db.js). */
export function createDiskStorage(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return {
    async put(name, bytes) {
      await fs.promises.writeFile(path.join(dir, name), bytes);
    },
    async get(name) {
      try {
        const buffer = await fs.promises.readFile(path.join(dir, name));
        return { bytes: new Uint8Array(buffer), contentType: mimeFor(name) };
      } catch {
        return null;
      }
    },
    async remove(name) {
      await fs.promises.rm(path.join(dir, name), { force: true });
    },
  };
}
