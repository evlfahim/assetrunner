# AssetRunner

> A local browser runner that plays a game/level while every sprite, texture, and level asset is inspected live, with asset provenance recorded as the decision mechanic.

Task: AssetRunner: browser runner through game asset archives where inspecting sprites, textures and levels as you run drives decisions; better than generic runners by making asset provenance the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- generic browser test runners that only report pass/fail
- wasm-server-runner, which serves files but does not make asset provenance a first-class mechanic
- browserstack-runner and testplane, which focus on browser execution rather than game-asset lineage
- PerfMonkeyCo/browser-perf-runner, which measures performance but does not tie inspection to decisions

## Features
- Archive indexer for .zip/.pak/.assets with entry path, sha256, size, license, and source archive
- Live asset inspector: sprites, textures, and level maps previewed beside the running game
- Provenance ledger: every inspect/run/decision event stores asset ids, hashes, and archive source
- Decision loop: inspecting an asset changes the next run (level, difficulty, palette, or seed) and logs why
- Local-first CLI and web UI with no paid services
- Core/UI separation so the runner can be wrapped as a plugin
- Exportable decisions.json and asset manifest for review

## Stack
TypeScript + Node.js core, plain HTML/CSS/JS browser UI, local static server, vitest for tests

## Becoming a plugin
Keep src/core/ free of DOM and UI imports; expose it as an ESM/CJS package with hooks onAssetInspect, onAssetRun, onDecision, and a plugin manifest (asset-runner.plugin.json) so editors, game engines, or CI can wrap the same core without changing the UI

## Steps
- [x] 1. npm init -y && npm i -D typescript vitest @types/node && npx tsc --init && npm test -- --run
- [x] 2. Create src/core/{archive,provenance,runner,decisions}.ts and test/*.test.ts; add npm scripts for build, test, and dev
- [x] 3. Implement archive indexing: scan a .zip/.pak/.assets file, list entries, compute sha256, and record source archive, path, size, and license
- [x] 4. Implement asset API: listAssets(filter), getAsset(id), and provenance(id) with unit tests
- [x] 5. Implement local runner: serve the game/level, stream asset load/inspect events to the browser, and expose a run session id
- [x] 6. Implement decision loop: on inspect or run events, choose the next run (level, seed, palette, difficulty) and append a provenance-linked decision
- [x] 7. Build the web UI: asset inspector panel, game canvas, provenance ledger, and decision log wired to the core via the local server
- [x] 8. Add CLI: asset-runner run ./assets/level.zip --port 5173 --out decisions.json
- [x] 9. Add tests for provenance, decision logging, and archive filtering; run npm test
- [x] 10. Add plugin adapter: export core as ESM/CJS, add asset-runner.plugin.json with hooks and manifest, and verify import from a sample consumer
- [x] 11. Write README with how to install, run locally, inspect assets, export decisions.json, and turn AssetRunner into a plugin
- [x] 12. Ship a sample assets/level.zip (or graceful empty-archive fallback) and a friendly ENOENT message in the CLI
- [x] 13. Make CLI errors print a clean 'Error: <reason>' and exit non-zero; fix --version handling
- [x] 14. Return 404 for unknown assetId on /api/inspect and 400 for invalid JSON
- [ ] 15. Make /api/load decisions reference the loaded asset id
