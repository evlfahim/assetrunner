#!/usr/bin/env node
import { writeFile, readFile } from 'node:fs/promises';
import { AssetCatalog } from './core/assets.js';
import { ProvenanceLedger } from './core/provenance.js';
import { DecisionLog, DecisionEngine } from './core/decisions.js';
import { createRunSession } from './core/runner.js';
import { startRunner } from './core/server.js';

export interface CliArgs {
  command: string;
  archive?: string | undefined;
  port: number;
  out?: string | undefined;
  host: string;
  help: boolean;
  version: boolean;
}

export function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { command: '', port: 5173, host: '127.0.0.1', help: false, version: false };
  const rest = [...argv];
  if (rest[0] === 'run') {
    args.command = 'run';
    rest.shift();
    if (rest[0] && !rest[0].startsWith('--')) args.archive = rest.shift();
  } else if (rest[0] === '--help' || rest[0] === '-h' || rest[0] === 'help') {
    args.help = true;
    args.command = 'help';
    return args;
  } else if (rest[0] === '--version' || rest[0] === '-v') {
    args.version = true;
    args.command = 'version';
    return args;
  } else {
    args.command = rest.shift() ?? '';
    if (rest[0] && !rest[0].startsWith('--')) args.archive = rest.shift();
  }
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (a === '--port' || a === '-p') args.port = Number(rest[++i]);
    else if (a === '--out' || a === '-o') args.out = rest[++i];
    else if (a === '--host') args.host = rest[++i] ?? '127.0.0.1';
    else if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--version' || a === '-v') args.version = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

const HELP = `asset-runner — local browser runner for game asset archives

Usage:
  asset-runner run <archive> [--port 5173] [--out decisions.json] [--host 127.0.0.1]

Commands:
  run <archive>   Index a .zip/.pak/.assets/directory and serve the runner
  help            Show this help

Options:
  --port, -p      Port to listen on (default 5173)
  --out, -o       Write decisions.json on exit (Ctrl+C)
  --host          Host to bind (default 127.0.0.1)
`;

async function writeDecisions(out: string, payload: unknown): Promise<void> {
  await writeFile(out, JSON.stringify(payload, null, 2));
}

export async function main(argv: string[]): Promise<number> {
  let args: CliArgs;
  try {
    args = parseArgs(argv);
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    console.error(HELP);
    return 2;
  }
  if (args.version) {
    const candidates = ['../package.json', '../../package.json'];
    let version = '0.0.0';
    for (const rel of candidates) {
      try {
        const pkg = JSON.parse(await readFile(new URL(rel, import.meta.url), 'utf8'));
        if (pkg && typeof pkg.version === 'string') { version = pkg.version; break; }
      } catch { /* try next */ }
    }
    console.log(version);
    return 0;
  }
  if (args.help || args.command === 'help') {
    console.log(HELP);
    return 0;
  }
  if (args.command !== 'run') {
    console.error(`Error: unknown command: ${args.command || '(none)'}`);
    console.error(HELP);
    return 2;
  }
  if (!args.archive) {
    console.error('Error: missing archive path.');
    console.error(HELP);
    return 2;
  }

  const ledger = new ProvenanceLedger();
  let catalog: AssetCatalog;
  try {
    catalog = await AssetCatalog.fromArchive(args.archive, ledger);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      console.error(`Error: archive not found: ${args.archive}`);
      console.error('Tip: pass a .zip/.pak/.assets file or a directory (e.g. ./assets/level.zip).');
      return 2;
    }
    throw err;
  }
  const decisions = new DecisionLog();
  const decisionEngine = new DecisionEngine(decisions, ledger, catalog);
  const session = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
  const handle = await startRunner({
    catalog,
    session,
    ledger,
    decisions,
    decisionEngine,
    port: args.port,
    host: args.host,
  });

  console.log(`AssetRunner: ${catalog.all().length} asset(s) indexed from ${args.archive}`);
  console.log(`Session: ${session.sessionId}`);
  console.log(`Serving at http://${args.host}:${handle.port}/`);
  console.log('Press Ctrl+C to stop and export decisions.json');

  const shutdown = async () => {
    try {
      session.end();
      await handle.close();
      if (args.out) {
        await writeDecisions(args.out, {
          sessionId: session.sessionId,
          archive: args.archive,
          assets: catalog.all(),
          decisions: [...decisions.all()],
          ledger: [...ledger.all()],
          exportedAt: new Date().toISOString(),
        });
        console.log(`Wrote ${args.out}`);
      }
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  return 0;
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  main(process.argv.slice(2)).then(code => {
    if (code !== 0) process.exit(code);
  }).catch(err => {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
