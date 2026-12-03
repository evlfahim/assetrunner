import { describe, it, expect, vi } from 'vitest';
import { AssetRunnerPlugin, createPlugin } from '../src/core/plugin.js';
import { createRunSession } from '../src/core/runner.js';
import { DecisionLog, DecisionEngine } from '../src/core/decisions.js';

describe('plugin adapter', () => {
  it('fires onAssetInspect via attach', async () => {
    const onAssetInspect = vi.fn();
    const plugin = createPlugin({ onAssetInspect });
    const session = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
    plugin.attach(session);
    session.emitAssetInspect('a1');
    await new Promise(r => setTimeout(r, 10));
    expect(onAssetInspect).toHaveBeenCalledOnce();
    expect(onAssetInspect.mock.calls[0]![0].assetId).toBe('a1');
  });

  it('fires onAssetRun via attach', async () => {
    const onAssetRun = vi.fn();
    const plugin = new AssetRunnerPlugin({ onAssetRun });
    const session = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
    plugin.attach(session);
    session.emitAssetLoad('a2');
    await new Promise(r => setTimeout(r, 10));
    expect(onAssetRun).toHaveBeenCalledOnce();
  });

  it('fires onDecision with sessionId', async () => {
    const onDecision = vi.fn();
    const plugin = createPlugin({ onDecision });
    const log = new DecisionLog();
    const engine = new DecisionEngine(log);
    const session = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
    const d = engine.handleEvent('inspect', 'a1', session.config);
    await plugin.onDecision(d, session.sessionId);
    expect(onDecision).toHaveBeenCalledOnce();
    expect(onDecision.mock.calls[0]![0].sessionId).toBe(session.sessionId);
  });

  it('accepts raw hook contexts', async () => {
    const onAssetInspect = vi.fn();
    const plugin = createPlugin({ onAssetInspect });
    await plugin.onAssetInspect({ assetId: 'x', sessionId: 's', timestamp: 't' });
    expect(onAssetInspect.mock.calls[0]![0].assetId).toBe('x');
  });
});
