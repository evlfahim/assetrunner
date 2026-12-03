import { randomUUID } from 'node:crypto';
import type { RunConfig } from './runner.js';
import type { ProvenanceLedger } from './provenance.js';
import type { AssetCatalog } from './assets.js';

export interface Decision {
  id: string;
  reason: string;
  assetIds: string[];
  nextRun: RunConfig;
  timestamp: string;
}

export interface DecisionContext {
  current: RunConfig;
  inspectedAssetIds: string[];
  lastEventType?: 'inspect' | 'run';
}

const PALETTES = ['default', 'warm', 'cool', 'mono'];
const LEVELS = ['level-1', 'level-2', 'level-3'];
const DIFFICULTIES: RunConfig['difficulty'][] = ['easy', 'normal', 'hard'];

export function decideNextRun(ctx: DecisionContext): Decision {
  const inspected = ctx.inspectedAssetIds;
  const seed = (ctx.current.seed + inspected.length + 1) >>> 0;
  const palette = PALETTES[inspected.length % PALETTES.length] ?? 'default';
  const level = LEVELS[inspected.length % LEVELS.length] ?? 'level-1';
  const difficulty = DIFFICULTIES[inspected.length % DIFFICULTIES.length] ?? 'normal';
  const reason = inspected.length === 0
    ? 'No assets inspected yet; keeping current level with new seed.'
    : ctx.lastEventType === 'run'
      ? `Loaded asset ${inspected[inspected.length - 1]}; advancing to ${level}/${difficulty} with palette ${palette}.`
      : `Inspected ${inspected.length} asset(s); advancing to ${level}/${difficulty} with palette ${palette}.`;
  return {
    id: randomUUID(),
    reason,
    assetIds: [...inspected],
    nextRun: { level, seed, palette, difficulty },
    timestamp: new Date().toISOString(),
  };
}

export class DecisionLog {
  private decisions: Decision[] = [];
  add(d: Decision): Decision { this.decisions.push(d); return d; }
  all(): readonly Decision[] { return this.decisions; }
}

/**
 * Decision loop: on inspect/run events, choose the next run and append a
 * provenance-linked decision.
 */
export class DecisionEngine {
  private readonly inspected = new Set<string>();

  constructor(
    private readonly log: DecisionLog,
    private readonly ledger?: ProvenanceLedger,
    private readonly catalog?: AssetCatalog,
  ) {}

  get inspectedAssetIds(): readonly string[] { return [...this.inspected]; }

  handleEvent(type: 'inspect' | 'run', assetId: string, current: RunConfig): Decision {
    if (type === 'inspect' && assetId) this.inspected.add(assetId);
    const ids = type === 'inspect'
      ? [...this.inspected]
      : [...new Set([...this.inspected, ...(assetId ? [assetId] : [])])];
    const decision = decideNextRun({
      current,
      inspectedAssetIds: ids,
      lastEventType: type,
    });
    this.log.add(decision);
    if (this.ledger) {
      const hashes: Record<string, string> = {};
      let sourceArchive: string | undefined;
      for (const id of decision.assetIds) {
        const asset = this.catalog?.getAsset(id);
        if (asset) {
          hashes[id] = asset.sha256;
          sourceArchive = sourceArchive ?? asset.sourceArchive;
        }
      }
      this.ledger.record({
        type: 'decision',
        assetIds: decision.assetIds,
        hashes,
        ...(sourceArchive ? { sourceArchive } : {}),
        detail: decision.reason,
      });
    }
    return decision;
  }
}
