export interface ProvenanceEvent {
  id: string;
  type: 'inspect' | 'run' | 'decision';
  assetIds: string[];
  hashes: Record<string, string>;
  sourceArchive?: string;
  timestamp: string;
  detail?: string;
}

export class ProvenanceLedger {
  private events: ProvenanceEvent[] = [];
  private seq = 0;

  record(e: Omit<ProvenanceEvent, 'id' | 'timestamp'>): ProvenanceEvent {
    const event: ProvenanceEvent = {
      ...e,
      id: `prov-${++this.seq}`,
      timestamp: new Date().toISOString(),
    };
    this.events.push(event);
    return event;
  }

  all(): readonly ProvenanceEvent[] { return this.events; }

  forAsset(assetId: string): ProvenanceEvent[] {
    return this.events.filter(e => e.assetIds.includes(assetId));
  }

  byType(type: ProvenanceEvent['type']): ProvenanceEvent[] {
    return this.events.filter(e => e.type === type);
  }
}
