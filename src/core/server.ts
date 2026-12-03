import { createServer, type Server, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import type { RunSession } from './runner.js';
import type { AssetCatalog } from './assets.js';
import type { ProvenanceLedger } from './provenance.js';
import type { DecisionLog, DecisionEngine } from './decisions.js';

export interface RunnerServerOptions {
  host?: string;
  catalog: AssetCatalog;
  session: RunSession;
  ledger?: ProvenanceLedger;
  decisions?: DecisionLog;
  decisionEngine?: DecisionEngine;
  webRoot?: string;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
  res.end(data);
}

async function readBody(req: IncomingMessage): Promise<string> {
  let data = '';
  for await (const chunk of req) data += chunk;
  return data;
}

export function createRunnerServer(opts: RunnerServerOptions): Server {
  const { catalog, session, ledger, decisions, decisionEngine, webRoot } = opts;
  const sseClients = new Set<ServerResponse>();

  const broadcast = (event: unknown) => {
    const payload = `data: ${JSON.stringify(event)}\n\n`;
    for (const client of sseClients) client.write(payload);
  };

  session.on('event', broadcast);

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const path = url.pathname;

      if (path === '/api/session' && req.method === 'GET') {
        return sendJson(res, 200, { sessionId: session.sessionId, config: session.config });
      }
      if (path === '/api/assets' && req.method === 'GET') {
        const filter: Record<string, string> = {};
        for (const k of ['path', 'license', 'ext', 'sourceArchive']) {
          const v = url.searchParams.get(k);
          if (v) filter[k] = v;
        }
        return sendJson(res, 200, { assets: catalog.listAssets(filter) });
      }
      if (path.startsWith('/api/assets/') && req.method === 'GET') {
        const id = decodeURIComponent(path.slice('/api/assets/'.length));
        const prov = catalog.provenance(id);
        if (!prov) return sendJson(res, 404, { error: 'not found' });
        return sendJson(res, 200, prov);
      }
      if (path === '/api/events' && req.method === 'GET') {
        res.writeHead(200, {
          'content-type': 'text/event-stream',
          'cache-control': 'no-cache',
          connection: 'keep-alive',
        });
        res.write(`data: ${JSON.stringify({ type: 'session', sessionId: session.sessionId })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }
      if (path === '/api/inspect' && req.method === 'POST') {
        let body: any;
        try {
          body = JSON.parse(await readBody(req) || '{}');
        } catch {
          return sendJson(res, 400, { error: 'invalid JSON body' });
        }
        const assetId = String(body.assetId ?? '');
        if (!assetId) return sendJson(res, 400, { error: 'assetId required' });
        if (!catalog.getAsset(assetId)) return sendJson(res, 404, { error: 'asset not found', assetId });
        session.emitAssetInspect(assetId);
        if (ledger) {
          const asset = catalog.getAsset(assetId);
          ledger.record({
            type: 'inspect',
            assetIds: [assetId],
            hashes: asset ? { [assetId]: asset.sha256 } : {},
            ...(asset?.sourceArchive ? { sourceArchive: asset.sourceArchive } : {}),
          });
        }
        const decision = decisionEngine?.handleEvent('inspect', assetId, session.config);
        return sendJson(res, 200, { ok: true, sessionId: session.sessionId, decision });
      }
      if (path === '/api/load' && req.method === 'POST') {
        let body: any;
        try {
          body = JSON.parse(await readBody(req) || '{}');
        } catch {
          return sendJson(res, 400, { error: 'invalid JSON body' });
        }
        const assetId = String(body.assetId ?? '');
        if (!assetId) return sendJson(res, 400, { error: 'assetId required' });
        if (!catalog.getAsset(assetId)) return sendJson(res, 404, { error: 'asset not found', assetId });
        session.emitAssetLoad(assetId);
        if (ledger) {
          const asset = catalog.getAsset(assetId);
          ledger.record({
            type: 'run',
            assetIds: [assetId],
            hashes: asset ? { [assetId]: asset.sha256 } : {},
            ...(asset?.sourceArchive ? { sourceArchive: asset.sourceArchive } : {}),
          });
        }
        const decision = decisionEngine?.handleEvent('run', assetId, session.config);
        return sendJson(res, 200, { ok: true, sessionId: session.sessionId, decision });
      }
      if (path === '/api/end' && req.method === 'POST') {
        session.end();
        return sendJson(res, 200, { ok: true, sessionId: session.sessionId });
      }
      if (path === '/api/ledger' && req.method === 'GET') {
        return sendJson(res, 200, { events: ledger ? [...ledger.all()] : [] });
      }
      if (path === '/api/decisions' && req.method === 'GET') {
        return sendJson(res, 200, { decisions: decisions ? [...decisions.all()] : [] });
      }

      // static game page
      const root = webRoot ?? join(process.cwd(), 'web');
      const rel = path === '/' ? '/index.html' : path;
      const file = join(root, rel);
      if (!file.startsWith(root)) return sendJson(res, 403, { error: 'forbidden' });
      try {
        const data = await readFile(file);
        res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
        res.end(data);
      } catch {
        return sendJson(res, 404, { error: 'not found' });
      }
    } catch (err) {
      return sendJson(res, 500, { error: String(err) });
    }
  });

  return server;
}

export interface RunnerHandle {
  server: Server;
  session: RunSession;
  port: number;
  close: () => Promise<void>;
}

export async function startRunner(opts: RunnerServerOptions & { port?: number }): Promise<RunnerHandle> {
  const server = createRunnerServer(opts);
  const port = opts.port ?? 0;
  await new Promise<void>((resolve) => server.listen(port, opts.host ?? '127.0.0.1', resolve));
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  opts.session.start();
  return {
    server,
    session: opts.session,
    port: actualPort,
    close: () => new Promise<void>((resolve, reject) => server.close(e => (e ? reject(e) : resolve()))),
  };
}
