# Changelog

## 0.1.0

Initial release.

- Archive indexer for `.zip` / `.pak` / `.assets` / directories: entry path, sha256, size, license, source archive
- Asset API: `listAssets(filter)`, `getAsset(id)`, `provenance(id)`
- Local runner: serves the game/level, streams asset load/inspect events to the browser, exposes a run session id
- Decision loop: inspect/run events choose the next run (level, seed, palette, difficulty) and append a provenance-linked decision
- Web UI: asset inspector panel, game canvas, provenance ledger, decision log
- CLI: `asset-runner run <archive> --port <n> --out decisions.json`
- Plugin adapter: dual ESM/CJS core export, `asset-runner.plugin.json` manifest, `onAssetInspect` / `onAssetRun` / `onDecision` hooks
- Exportable `decisions.json` and asset manifest
