import { describe, it, expect } from 'vitest';
import { ProvenanceLedger } from '../src/core/provenance.js';

describe('provenance ledger', () => {
  it('records and queries events', () => {
    const ledger = new ProvenanceLedger();
    ledger.record({ type: 'inspect', assetIds: ['a'], hashes: { a: 'h1' }, sourceArchive: 'x.zip' });
    ledger.record({ type: 'run', assetIds: ['a', 'b'], hashes: { a: 'h1', b: 'h2' } });
    expect(ledger.all()).toHaveLength(2);
    expect(ledger.forAsset('b')).toHaveLength(1);
    expect(ledger.byType('run')).toHaveLength(1);
    expect(ledger.all()[0]!.id).toMatch(/^prov-/);
  });
});
