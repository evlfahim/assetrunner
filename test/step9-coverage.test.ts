import { describe, it, expect } from 'vitest';
import { ProvenanceLedger } from '../src/core/provenance.js';
import { DecisionEngine, DecisionLog, decideNextRun } from '../src/core/decisions.js';
import { AssetCatalog } from '../src/core/assets.js';
import { filterAssets, type AssetEntry } from '../src/core/archive.js';

const mk = (id: string, path: string, license = 'MIT', sourceArchive = 'a.zip'): AssetEntry => ({
  id, path, size: 1, sha256: 'h-' + id, license, sourceArchive,
});

describe('provenance ledger coverage', () => {
  it('returns empty arrays for unknown asset and type', () => {
    const ledger = new ProvenanceLedger();
    expect(ledger.forAsset('nope')).toEqual([]);
    expect(ledger.byType('inspect')).toEqual([]);
    expect(ledger.all()).toEqual([]);
  });

  it('assigns sequential ids and timestamps', () => {
    const ledger = new ProvenanceLedger();
    const e1 = ledger.record({ type: 'inspect', assetIds: ['a'], hashes: {} });
    const e2 = ledger.record({ type: 'run', assetIds: ['b'], hashes: {} });
    expect(e1.id).toBe('prov-1');
    expect(e2.id).toBe('prov-2');
    expect(Date.parse(e1.timestamp)).not.toBeNaN();
  });

  it('forAsset matches events containing the asset among many', () => {
    const ledger = new ProvenanceLedger();
    ledger.record({ type: 'inspect', assetIds: ['a', 'b'], hashes: {} });
    ledger.record({ type: 'run', assetIds: ['b', 'c'], hashes: {} });
    ledger.record({ type: 'decision', assetIds: ['c'], hashes: {} });
    expect(ledger.forAsset('b')).toHaveLength(2);
    expect(ledger.forAsset('c')).toHaveLength(2);
    expect(ledger.forAsset('a')).toHaveLength(1);
  });
});

describe('decision logging coverage', () => {
  it('DecisionLog preserves insertion order', () => {
    const log = new DecisionLog();
    const cur = { level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' as const };
    log.add(decideNextRun({ current: cur, inspectedAssetIds: ['a'] }));
    log.add(decideNextRun({ current: cur, inspectedAssetIds: ['a', 'b'] }));
    log.add(decideNextRun({ current: cur, inspectedAssetIds: [] }));
    expect(log.all().map(d => d.assetIds.length)).toEqual([1, 2, 0]);
  });

  it('engine dedupes inspected ids across events', () => {
    const log = new DecisionLog();
    const engine = new DecisionEngine(log);
    const cur = { level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' as const };
    engine.handleEvent('inspect', 'a', cur);
    engine.handleEvent('inspect', 'a', cur);
    engine.handleEvent('inspect', 'b', cur);
    expect(engine.inspectedAssetIds).toEqual(['a', 'b']);
    expect(log.all()[2]!.assetIds).toEqual(['a', 'b']);
  });

  it('engine run events do not add to inspected set', () => {
    const log = new DecisionLog();
    const engine = new DecisionEngine(log);
    const cur = { level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' as const };
    engine.handleEvent('run', 'x', cur);
    expect(engine.inspectedAssetIds).toEqual([]);
  });

  it('engine decision ledger event carries hashes and sourceArchive from catalog', () => {
    const entries = [mk('a', 'a.png', 'MIT', 'src.zip'), mk('b', 'b.png', 'MIT', 'src.zip')];
    const ledger = new ProvenanceLedger();
    const catalog = AssetCatalog.fromEntries(entries, ledger);
    const log = new DecisionLog();
    const engine = new DecisionEngine(log, ledger, catalog);
    const cur = { level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' as const };
    engine.handleEvent('inspect', 'a', cur);
    engine.handleEvent('inspect', 'b', cur);
    const dec = ledger.byType('decision').at(-1)!;
    expect(dec.hashes).toEqual({ a: 'h-a', b: 'h-b' });
    expect(dec.sourceArchive).toBe('src.zip');
    expect(dec.detail).toBeTruthy();
  });

  it('decideNextRun with zero inspected keeps level-1 and new seed', () => {
    const d = decideNextRun({ current: { level: 'level-2', seed: 5, palette: 'warm', difficulty: 'hard' }, inspectedAssetIds: [] });
    expect(d.nextRun.seed).toBe(6);
    expect(d.nextRun.level).toBe('level-1');
    expect(d.reason).toContain('No assets');
  });
});

describe('archive filtering coverage', () => {
  const entries = [
    mk('a', 'sprites/hero.png', 'MIT', 'a.zip'),
    mk('b', 'sprites/hero.PNG', 'Apache-2.0', 'a.zip'),
    mk('c', 'textures/bg.png', 'MIT', 'b.zip'),
    mk('d', 'level/map.json', 'MIT', 'b.zip'),
  ];

  it('filters by license', () => {
    expect(filterAssets(entries, { license: 'MIT' }).map(e => e.id)).toEqual(['a', 'c', 'd']);
  });

  it('filters by ext case-insensitively', () => {
    expect(filterAssets(entries, { ext: '.png' })).toHaveLength(3);
    expect(filterAssets(entries, { ext: '.PNG' })).toHaveLength(3);
    expect(filterAssets(entries, { ext: '.json' })).toHaveLength(1);
  });

  it('filters by path substring', () => {
    expect(filterAssets(entries, { path: 'sprites' })).toHaveLength(2);
    expect(filterAssets(entries, { path: 'level' })).toHaveLength(1);
  });

  it('combines filters', () => {
    expect(filterAssets(entries, { license: 'MIT', ext: '.png' }).map(e => e.id)).toEqual(['a', 'c']);
  });

  it('catalog filters by sourceArchive and combines with other filters', () => {
    const catalog = AssetCatalog.fromEntries(entries);
    expect(catalog.listAssets({ sourceArchive: 'b.zip' }).map(e => e.id)).toEqual(['c', 'd']);
    expect(catalog.listAssets({ sourceArchive: 'b.zip', ext: '.png' }).map(e => e.id)).toEqual(['c']);
    expect(catalog.listAssets({ path: 'hero', license: 'Apache-2.0' }).map(e => e.id)).toEqual(['b']);
  });

  it('catalog getAsset and provenance return undefined for unknown id', () => {
    const catalog = AssetCatalog.fromEntries(entries);
    expect(catalog.getAsset('nope')).toBeUndefined();
    expect(catalog.provenance('nope')).toBeUndefined();
  });
});
