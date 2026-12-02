import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import JSZip from 'jszip';
import { indexArchive, filterAssets, sha256Of } from '../src/core/archive.js';

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ar-archive-'));
  await writeFile(join(dir, 'a.png'), 'fake-png-bytes');
  await writeFile(join(dir, 'b.json'), '{"x":1}');

  const zip = new JSZip();
  zip.file('sprites/hero.png', 'hero-bytes');
  zip.file('textures/bg.png', 'bg-bytes');
  zip.file('LICENSE', 'MIT License\n\nCopyright (c) 2026\n');
  const zipBuf = await zip.generateAsync({ type: 'nodebuffer' });
  await writeFile(join(dir, 'level.zip'), zipBuf);

  await writeFile(join(dir, 'level.pak'), JSON.stringify({ entries: [
    { path: 'level/map.json', size: 10, sha256: 'abc', license: 'MIT' },
    { path: 'level/tile.png', size: 20 },
  ] }));
});
afterAll(async () => { await rm(dir, { recursive: true, force: true }); });

describe('archive indexing', () => {
  it('indexes a directory entry-by-entry', async () => {
    const entries = await indexArchive(dir);
    const png = entries.find(e => e.path.endsWith('a.png'))!;
    expect(png.sha256).toBe(sha256Of(Buffer.from('fake-png-bytes')));
    expect(png.size).toBe('fake-png-bytes'.length);
    expect(png.sourceArchive).toBe(dir);
  });

  it('indexes .zip entries with sha256, size, license', async () => {
    const entries = await indexArchive(join(dir, 'level.zip'));
    expect(entries).toHaveLength(3);
    const hero = entries.find(e => e.path === 'sprites/hero.png')!;
    expect(hero.sha256).toBe(sha256Of(Buffer.from('hero-bytes')));
    expect(hero.size).toBe('hero-bytes'.length);
    expect(hero.license).toBe('MIT');
    expect(hero.sourceArchive).toBe(join(dir, 'level.zip'));
    expect(hero.id).toContain('level.zip::sprites/hero.png');
  });

  it('indexes .pak manifest entries', async () => {
    const entries = await indexArchive(join(dir, 'level.pak'));
    expect(entries).toHaveLength(2);
    expect(entries[0]!.license).toBe('MIT');
    expect(entries[1]!.license).toBe('unknown');
    expect(entries[0]!.sha256).toBe('abc');
  });

  it('filters by extension and path', async () => {
    const entries = await indexArchive(dir);
    expect(filterAssets(entries, { ext: '.png' }).length).toBeGreaterThanOrEqual(1);
    expect(filterAssets(entries, { path: 'b.json' })).toHaveLength(1);
  });
});
