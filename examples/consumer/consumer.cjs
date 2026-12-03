const { ProvenanceLedger, DecisionLog, DecisionEngine, createRunSession } = require('assetrunner');
const ledger = new ProvenanceLedger();
const log = new DecisionLog();
const engine = new DecisionEngine(log, ledger);
const session = createRunSession({ level: 'level-1', seed: 1, palette: 'default', difficulty: 'normal' });
const d = engine.handleEvent('run', 'asset-1', session.config);
console.log('cjs consumer ok:', d.nextRun.level, 'events:', ledger.all().length);
