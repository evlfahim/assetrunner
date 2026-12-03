import { AssetCatalog, ProvenanceLedger, DecisionLog, DecisionEngine, createRunSession, AssetRunnerPlugin, createPlugin } from 'assetrunner';

const ledger = new ProvenanceLedger();
const log = new DecisionLog();
const engine = new DecisionEngine(log, ledger);
const session = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
const plugin = createPlugin({
  onAssetInspect: ctx => console.log('hook inspect', ctx.assetId),
  onDecision: ctx => console.log('hook decision', ctx.decision.reason),
});
plugin.attach(session);
session.start();
session.emitAssetInspect('asset-1');
const decision = engine.handleEvent('inspect', 'asset-1', session.config);
await plugin.onDecision(decision, session.sessionId);
console.log('consumer ok:', decision.nextRun.level, 'ledger events:', ledger.all().length);
