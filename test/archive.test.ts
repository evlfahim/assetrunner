import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { indexArchive, filterAssets, sha256Of } from '../src/core/archive.js';

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ar-archive-'));
  await writeFile(join(dir, 'a.png'), 'fake-png-bytes');
  await writeFile(join(dir, 'b.json'), '{"x":1}');
});
afterAll(async () => { await rm(dir, { recursive: true, force: true }); });

describe('archive indexing', () => {
  it('indexes a directory entry-by-entry', async () => {
    const entries = await indexArchive(dir);
    expect(entries).toHaveLength(2);
    const png = entries.find(e => e.path.endsWith('a.png'))!;
    expect(png.sha256).toBe(sha256Of(Buffer.from('fake-png-bytes')));
    expect(png.size).toBe('fake-png-bytes'.length);
    expect(png.sourceArchive).toBe(dir);
  });
  it('filters by extension and path', async () => {
    const entries = await indexArchive(dir);
    expect(filterAssets(entries, { ext: '.png' })).toHaveLength(1);
    expect(filterAssets(entries, { path: 'b.json' })).toHaveLength(1);
  });
});
