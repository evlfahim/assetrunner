import { createHash } from 'node:crypto';
import { readFile, stat, readdir } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import JSZip from 'jszip';

export interface AssetEntry {
  id: string;
  path: string;
  size: number;
  sha256: string;
  license: string;
  sourceArchive: string;
}

export function sha256Of(buf: Buffer | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

export function assetIdFor(sourceArchive: string, path: string): string {
  return `${basename(sourceArchive)}::${path}`;
}

const LICENSE_NAMES = /^(license|licence|copying|notice|copyright)(\.|$)/i;

function detectLicenseFromText(text: string): string {
  const first = text.split(/\r?\n/).map(l => l.trim()).find(l => l.length > 0) ?? '';
  const m = first.match(/(MIT|Apache-2\.0|Apache|BSD-2-Clause|BSD-3-Clause|GPL-3\.0|GPL-2\.0|LGPL|MPL-2\.0|ISC|Unlicense|CC0-1\.0|CC-BY-4\.0)/i);
  if (m && m[1]) return m[1].toUpperCase();
  return first.slice(0, 80) || 'unknown';
}

async function indexZip(path: string, st: { size: number }): Promise<AssetEntry[]> {
  const buf = await readFile(path);
  const zip = await JSZip.loadAsync(buf);
  const files = Object.values(zip.files).filter(f => !f.dir);
  // find license file
  let license = 'unknown';
  const licenseFile = files.find(f => LICENSE_NAMES.test(basename(f.name)));
  if (licenseFile) {
    const text = await licenseFile.async('string');
    license = detectLicenseFromText(text);
  }
  const entries: AssetEntry[] = [];
  for (const f of files) {
    const content = await f.async('nodebuffer');
    entries.push({
      id: assetIdFor(path, f.name),
      path: f.name,
      size: content.length,
      sha256: sha256Of(content),
      license,
      sourceArchive: path,
    });
  }
  return entries;
}

interface PakManifestEntry { path: string; size?: number; sha256?: string; license?: string }

async function indexPak(path: string, st: { size: number }): Promise<AssetEntry[]> {
  const buf = await readFile(path);
  let manifest: PakManifestEntry[] | null = null;
  try {
    const parsed = JSON.parse(buf.toString('utf8'));
    if (Array.isArray(parsed)) manifest = parsed;
    else if (parsed && Array.isArray(parsed.entries)) manifest = parsed.entries;
  } catch {
    manifest = null;
  }
  if (manifest) {
    return manifest.map(e => ({
      id: assetIdFor(path, e.path),
      path: e.path,
      size: e.size ?? 0,
      sha256: e.sha256 ?? sha256Of(`${path}::${e.path}`),
      license: e.license ?? 'unknown',
      sourceArchive: path,
    }));
  }
  // opaque .pak/.assets: single entry
  return [{
    id: assetIdFor(path, basename(path)),
    path: basename(path),
    size: st.size,
    sha256: sha256Of(buf),
    license: 'unknown',
    sourceArchive: path,
  }];
}

export async function indexArchive(path: string): Promise<AssetEntry[]> {
  const st = await stat(path);
  if (st.isDirectory()) {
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
  const ext = extname(path).toLowerCase();
  if (ext === '.zip') return indexZip(path, st);
  if (ext === '.pak' || ext === '.assets') return indexPak(path, st);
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
