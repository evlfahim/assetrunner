import { randomUUID } from 'node:crypto';
import type { RunConfig } from './runner.js';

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
