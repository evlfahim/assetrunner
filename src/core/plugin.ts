import type { Decision } from './decisions.js';
import type { RunEvent } from './runner.js';

export interface AssetInspectHookContext {
  assetId: string;
  sessionId: string;
  timestamp: string;
}

export interface AssetRunHookContext {
  assetId: string;
  sessionId: string;
  timestamp: string;
}

export interface DecisionHookContext {
  decision: Decision;
  sessionId?: string;
}

export interface AssetRunnerPluginHooks {
  onAssetInspect?: (ctx: AssetInspectHookContext) => void | Promise<void>;
  onAssetRun?: (ctx: AssetRunHookContext) => void | Promise<void>;
  onDecision?: (ctx: DecisionHookContext) => void | Promise<void>;
}

/**
 * Plugin adapter: wraps the core with hooks so editors, game engines, or CI
 * can subscribe to inspect/run/decision events without touching the UI.
 */
export class AssetRunnerPlugin {
  constructor(private readonly hooks: AssetRunnerPluginHooks = {}) {}

  async onAssetInspect(event: RunEvent | AssetInspectHookContext): Promise<void> {
    const ctx: AssetInspectHookContext = 'assetId' in event && 'sessionId' in event
      ? { assetId: event.assetId ?? '', sessionId: event.sessionId, timestamp: event.timestamp }
      : { assetId: event.assetId ?? '', sessionId: event.sessionId, timestamp: event.timestamp };
    await this.hooks.onAssetInspect?.(ctx);
  }

  async onAssetRun(event: RunEvent | AssetRunHookContext): Promise<void> {
    const ctx: AssetRunHookContext = 'assetId' in event && 'sessionId' in event
      ? { assetId: event.assetId ?? '', sessionId: event.sessionId, timestamp: event.timestamp }
      : { assetId: event.assetId ?? '', sessionId: event.sessionId, timestamp: event.timestamp };
    await this.hooks.onAssetRun?.(ctx);
  }

  async onDecision(decision: Decision, sessionId?: string): Promise<void> {
    await this.hooks.onDecision?.({ decision, ...(sessionId ? { sessionId } : {}) });
  }

  /** Wire the plugin to a RunSession-like emitter (EventEmitter with 'event'). */
  attach(emitter: { on(event: 'event', cb: (e: RunEvent) => void): unknown }): void {
    emitter.on('event', e => {
      if (e.type === 'asset-inspect') void this.onAssetInspect(e);
      else if (e.type === 'asset-load') void this.onAssetRun(e);
    });
  }
}

export function createPlugin(hooks: AssetRunnerPluginHooks = {}): AssetRunnerPlugin {
  return new AssetRunnerPlugin(hooks);
}
