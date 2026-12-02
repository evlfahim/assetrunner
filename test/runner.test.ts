import { describe, it, expect } from 'vitest';
import { createRunSession } from '../src/core/runner.js';

describe('run session', () => {
  it('emits lifecycle events with a session id', () => {
    const s = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
    const events: string[] = [];
    s.on('event', e => events.push(e.type));
    s.start(); s.emitAssetLoad('a'); s.emitAssetInspect('a'); s.end();
    expect(events).toEqual(['start', 'asset-load', 'asset-inspect', 'end']);
    expect(s.sessionId).toBeTruthy();
  });
});
