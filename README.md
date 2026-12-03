# AssetRunner

A local browser runner that plays a game/level while every sprite, texture, and level asset is inspected live — with asset provenance recorded as the decision mechanic.

> Generic browser runners only report pass/fail. AssetRunner makes **asset provenance the mechanic**: every inspect/run/decision event stores asset ids, sha256 hashes, and source archive, and each inspection drives the next run (level, difficulty, palette, seed).

## Why AssetRunner?

| Tool | What it does | What it misses |
| --- | --- | --- |
| Generic browser runners | Report pass/fail | No asset provenance |
| wasm-server-runner | Serves files | Provenance is not a first-class mechanic |
| browserstack-runner / testplane | Browser execution | No game-asset lineage |
| PerfMonkeyCo/browser-perf-runner | Measures performance | Inspection is not tied to decisions |
| **AssetRunner** | Plays the level while every asset is inspected live | — |

## Features

- **Archive indexer** for `.zip` / `.pak` / `.assets` / directories: entry path, sha256, size, license, and source archive
- **Live asset inspector**: sprites, textures, and level maps previewed beside the running game
- **Provenance ledger**: every inspect/run/decision event stores asset ids, hashes, and archive source
- **Decision loop**: inspecting an asset changes the next run and logs why
- **Local-first CLI and web UI** — no paid services
- **Core/UI separation**: the core is a plugin-ready ESM/CJS package
- **Exportable** `decisions.json` and asset manifest for review

## Install

```bash
npm install
npm run build
```

Requires Node.js 20+.

## Run locally

```bash
npm run cli -- run ./assets/level.zip --port 5173 --out decisions.json
```

or directly:

```bash
node dist/src/cli.js run ./assets/level.zip --port 5173 --out decisions.json
```

This indexes the archive, starts the local server, and serves the web UI at `http://127.0.0.1:5173/`. Press `Ctrl+C` to stop and export `decisions.json`.

CLI options:

- `--port, -p` — port to listen on (default `5173`)
- `--out, -o` — write `decisions.json` on exit
- `--host` — host to bind (default `127.0.0.1`)
- `--version, -v` — print version and exit

## Inspect assets

Open the web UI. The inspector panel lists every indexed asset with path/ext filters; click an asset to preview it and see its provenance (sha256, size, license, source archive). Inspecting an asset emits an `asset-inspect` event, which the decision engine uses to choose the next run.

Programmatically:

```ts
import { AssetCatalog } from 'assetrunner';

const catalog = await AssetCatalog.fromArchive('./assets/level.zip');
const assets = catalog.listAssets({ ext: '.png', license: 'MIT' });
const asset = catalog.getAsset('asset-id');
const provenance = catalog.provenance('asset-id');
```

HTTP API (served by the runner):

- `GET /api/session` — run session id + config
- `GET /api/assets?path=&ext=&license=` — filtered asset list
- `GET /api/assets/:id` — asset + provenance events
- `GET /api/ledger` — all provenance events
- `GET /api/decisions` — all decisions
- `GET /api/events` — SSE stream of run events
- `POST /api/inspect` `{ "assetId": "..." }` — inspect an asset (returns the decision)
- `POST /api/load` `{ "assetId": "..." }` — record a load event
- `POST /api/end` — end the run

## Export decisions.json

Stop the runner with `Ctrl+C` (or send `SIGINT`/`SIGTERM`). If `--out decisions.json` was passed, the file is written with:

```json
{
  "sessionId": "...",
  "archive": "./assets/level.zip",
  "assets": [ /* indexed entries */ ],
  "decisions": [ /* decision log */ ],
  "ledger": [ /* provenance events */ ],
  "exportedAt": "2026-..."
}
```

## Turn AssetRunner into a plugin

The core (`src/core/`) is DOM-free and exported as a dual ESM/CJS package. `asset-runner.plugin.json` is the plugin manifest.

```ts
import { createPlugin, AssetCatalog, ProvenanceLedger, DecisionLog, DecisionEngine, createRunSession } from 'assetrunner';

const plugin = createPlugin({
  onAssetInspect: ctx => console.log('inspected', ctx.assetId),
  onAssetRun: ctx => console.log('loaded', ctx.assetId),
  onDecision: ctx => console.log('next run:', ctx.decision.nextRun),
});

const session = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
plugin.attach(session); // subscribes to 'event' emissions
session.start();
```

Hooks: `onAssetInspect`, `onAssetRun`, `onDecision`. See `examples/consumer/` for a runnable ESM (`consumer.mjs`) and CJS (`consumer.cjs`) consumer.

## Tests

```bash
npm test          # vitest
npm run build     # ESM + CJS build into dist/
npm run typecheck # tsc --noEmit
```

## License

MIT
