import { describe, it, expect, afterEach } from 'vitest';
import { startRunner } from '../src/core/server.js';
import { AssetCatalog } from '../src/core/assets.js';
import { createRunSession } from '../src/core/runner.js';
import { ProvenanceLedger } from '../src/core/provenance.js';
import type { AssetEntry } from '../src/core/archive.js';

const entries: AssetEntry[] = [{ id: 'a::x.png', path: 'x.png', size: 10, sha256: 'abc', license: 'MIT', sourceArchive: 'a.zip' }];

describe('runner server', () => {
  let close: (() => Promise<void>) | undefined;
  afterEach(async () => { await close?.(); close = undefined; });

  it('serves session, assets, SSE stream and inspect events', async () => {
    const ledger = new ProvenanceLedger();
    const catalog = AssetCatalog.fromEntries(entries, ledger);
    const session = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
    const handle = await startRunner({ catalog, session, ledger, port: 0 });
    close = handle.close;
    const base = `http://127.0.0.1:${handle.port}`;

    const sess = await (await fetch(`${base}/api/session`)).json();
    expect(sess.sessionId).toBe(session.sessionId);

    const assets = await (await fetch(`${base}/api/assets`)).json();
    expect(assets.assets).toHaveLength(1);

    const res = await fetch(`${base}/api/inspect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ assetId: 'a::x.png' }) });
    expect(res.status).toBe(200);
    expect(ledger.all().some(e => e.type === 'inspect')).toBe(true);

    const prov = await (await fetch(`${base}/api/assets/${encodeURIComponent('a::x.png')}`)).json();
    expect(prov.asset.path).toBe('x.png');
    expect(prov.events.length).toBeGreaterThan(0);
  });
});

describe('inspect endpoint edge cases', () => {
  let close: (() => Promise<void>) | undefined;
  afterEach(async () => { await close?.(); close = undefined; });

  it('returns 404 for unknown assetId and 400 for invalid JSON', async () => {
    const ledger = new ProvenanceLedger();
    const catalog = AssetCatalog.fromEntries(entries, ledger);
    const session = createRunSession({ level: 'l', seed: 1, palette: 'default', difficulty: 'normal' });
    const handle = await startRunner({ catalog, session, ledger, port: 0 });
    close = handle.close;
    const base = `http://127.0.0.1:${handle.port}`;

    const r404 = await fetch(`${base}/api/inspect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ assetId: 'nope::missing.png' }) });
    expect(r404.status).toBe(404);

    const r400 = await fetch(`${base}/api/inspect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'not json{' });
    expect(r400.status).toBe(400);

    const r400b = await fetch(`${base}/api/load`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'not json{' });
    expect(r400b.status).toBe(400);
  });
});

describe('load endpoint decision', () => {
  let close: (() => Promise<void>) | undefined;
  afterEach(async () => { await close?.(); close = undefined; });

  it('decision references the loaded asset id', async () => {
    const { DecisionLog, DecisionEngine } = await import('../src/core/decisions.js');
    const ledger = new ProvenanceLedger();
    const catalog = AssetCatalog.fromEntries(entries, ledger);
    const session = createRunSession({ level: 'l', seed: 1, palette: 'default', difficulty: 'normal' });
    const decisions = new DecisionLog();
    const engine = new DecisionEngine(decisions, ledger, catalog);
    const handle = await startRunner({ catalog, session, ledger, decisions, decisionEngine: engine, port: 0 });
    close = handle.close;
    const base = `http://127.0.0.1:${handle.port}`;

    const res = await fetch(`${base}/api/load`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ assetId: 'a::x.png' }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.decision.assetIds).toContain('a::x.png');
    expect(body.decision.reason).toContain('a::x.png');
  });
});
