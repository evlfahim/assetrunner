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
