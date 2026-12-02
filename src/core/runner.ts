import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';

export interface RunConfig {
  level: string;
  seed: number;
  palette: string;
  difficulty: 'easy' | 'normal' | 'hard';
}

export interface RunEvent {
  type: 'start' | 'asset-load' | 'asset-inspect' | 'end';
  sessionId: string;
  assetId?: string;
  timestamp: string;
}

export class RunSession extends EventEmitter {
  readonly sessionId: string;
  readonly config: RunConfig;
  private started = false;

  constructor(config: RunConfig) {
    super();
    this.sessionId = randomUUID();
    this.config = config;
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    this.emit('event', { type: 'start', sessionId: this.sessionId, timestamp: new Date().toISOString() } satisfies RunEvent);
  }

  emitAssetLoad(assetId: string): void {
    this.emit('event', { type: 'asset-load', sessionId: this.sessionId, assetId, timestamp: new Date().toISOString() } satisfies RunEvent);
  }

  emitAssetInspect(assetId: string): void {
    this.emit('event', { type: 'asset-inspect', sessionId: this.sessionId, assetId, timestamp: new Date().toISOString() } satisfies RunEvent);
  }

  end(): void {
    this.emit('event', { type: 'end', sessionId: this.sessionId, timestamp: new Date().toISOString() } satisfies RunEvent);
  }
}

export function createRunSession(config: RunConfig): RunSession {
  return new RunSession(config);
}
