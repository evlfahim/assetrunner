import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';

export interface AssetEntry {
  id: string;
  path: string;
  size: number;
  sha256: string;
  license: string;
  sourceArchive: string;
}

export function sha256Of(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

export function assetIdFor(sourceArchive: string, path: string): string {
  return `${basename(sourceArchive)}::${path}`;
}

/**
 * Indexes a single asset file or archive. Step 3 will extend this to unpack
 * .zip/.pak/.assets entries; for now a file is indexed as one entry and a
 * directory is indexed entry-by-entry.
 */
export async function indexArchive(path: string): Promise<AssetEntry[]> {
  const st = await stat(path);
  if (st.isDirectory()) {
    const { readdir } = await import('node:fs/promises');
    const files = await readdir(path, { recursive: true });
    const entries: AssetEntry[] = [];
    for (const rel of files) {
      const full = join(path, rel);
      const s = await stat(full);
      if (!s.isFile()) continue;
      const buf = await readFile(full);
      entries.push({
        id: assetIdFor(path, rel),
        path: rel,
        size: s.size,
        sha256: sha256Of(buf),
        license: 'unknown',
        sourceArchive: path,
      });
    }
    return entries;
  }
  const buf = await readFile(path);
  return [{
    id: assetIdFor(path, basename(path)),
    path: basename(path),
    size: st.size,
    sha256: sha256Of(buf),
    license: 'unknown',
    sourceArchive: path,
  }];
}

export function filterAssets(entries: AssetEntry[], filter: { path?: string; license?: string; ext?: string }): AssetEntry[] {
  return entries.filter(e => {
    if (filter.path && !e.path.includes(filter.path)) return false;
    if (filter.license && e.license !== filter.license) return false;
    if (filter.ext && extname(e.path).toLowerCase() !== filter.ext.toLowerCase()) return false;
    return true;
  });
}
