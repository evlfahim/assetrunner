import { describe, it, expect } from 'vitest';
import { decideNextRun, DecisionLog } from '../src/core/decisions.js';

describe('decision loop', () => {
  it('produces a provenance-linked decision', () => {
    const d = decideNextRun({ current: { level: 'level-1', seed: 7, palette: 'default', difficulty: 'normal' }, inspectedAssetIds: ['a', 'b'] });
    expect(d.assetIds).toEqual(['a', 'b']);
    expect(d.nextRun.seed).not.toBe(7);
    expect(d.reason).toContain('2');
  });
  it('logs decisions', () => {
    const log = new DecisionLog();
    log.add(decideNextRun({ current: { level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' }, inspectedAssetIds: [] }));
    expect(log.all()).toHaveLength(1);
  });
});

import { DecisionEngine } from '../src/core/decisions.js';
import { ProvenanceLedger } from '../src/core/provenance.js';
import { AssetCatalog } from '../src/core/assets.js';
import type { AssetEntry } from '../src/core/archive.js';

describe('decision engine', () => {
  it('records provenance-linked decisions on inspect/run events', () => {
    const entries: AssetEntry[] = [{ id: 'a::x.png', path: 'x.png', size: 1, sha256: 'h1', license: 'MIT', sourceArchive: 'a.zip' }];
    const ledger = new ProvenanceLedger();
    const catalog = AssetCatalog.fromEntries(entries, ledger);
    const log = new DecisionLog();
    const engine = new DecisionEngine(log, ledger, catalog);
    const current = { level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' as const };
    const d1 = engine.handleEvent('inspect', 'a::x.png', current);
    expect(d1.assetIds).toContain('a::x.png');
    const d2 = engine.handleEvent('run', 'a::x.png', current);
    expect(d2.assetIds).toContain('a::x.png');
    expect(log.all()).toHaveLength(2);
    expect(ledger.byType('decision')).toHaveLength(2);
    expect(ledger.byType('decision')[0]!.hashes['a::x.png']).toBe('h1');
  });
});
