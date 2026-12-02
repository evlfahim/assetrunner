import { describe, it, expect } from 'vitest';
import { AssetCatalog } from '../src/core/assets.js';
import { ProvenanceLedger } from '../src/core/provenance.js';
import type { AssetEntry } from '../src/core/archive.js';

const entries: AssetEntry[] = [
  { id: 'a.zip::sprites/hero.png', path: 'sprites/hero.png', size: 100, sha256: 'h1', license: 'MIT', sourceArchive: 'a.zip' },
  { id: 'a.zip::sprites/enemy.png', path: 'sprites/enemy.png', size: 200, sha256: 'h2', license: 'MIT', sourceArchive: 'a.zip' },
  { id: 'b.zip::levels/level1.json', path: 'levels/level1.json', size: 50, sha256: 'h3', license: 'Apache-2.0', sourceArchive: 'b.zip' },
];

describe('AssetCatalog', () => {
  it('lists assets with filters', () => {
    const cat = AssetCatalog.fromEntries(entries);
    expect(cat.listAssets()).toHaveLength(3);
    expect(cat.listAssets({ ext: '.png' })).toHaveLength(2);
    expect(cat.listAssets({ license: 'MIT' })).toHaveLength(2);
    expect(cat.listAssets({ path: 'sprites' })).toHaveLength(2);
    expect(cat.listAssets({ sourceArchive: 'b.zip' })).toHaveLength(1);
  });

  it('gets asset by id', () => {
    const cat = AssetCatalog.fromEntries(entries);
    expect(cat.getAsset('a.zip::sprites/hero.png')?.sha256).toBe('h1');
    expect(cat.getAsset('nope')).toBeUndefined();
  });

  it('returns provenance for an asset', () => {
    const ledger = new ProvenanceLedger();
    ledger.record({ type: 'inspect', assetIds: ['a.zip::sprites/hero.png'], hashes: { 'a.zip::sprites/hero.png': 'h1' } });
    ledger.record({ type: 'run', assetIds: ['b.zip::levels/level1.json'], hashes: { 'b.zip::levels/level1.json': 'h3' } });
    const cat = AssetCatalog.fromEntries(entries, ledger);
    const p = cat.provenance('a.zip::sprites/hero.png');
    expect(p?.asset.path).toBe('sprites/hero.png');
    expect(p?.events).toHaveLength(1);
    expect(p?.events[0]?.type).toBe('inspect');
    expect(cat.provenance('missing')).toBeUndefined();
  });
});
