import { indexArchive, filterAssets, type AssetEntry } from './archive.js';
import type { ProvenanceEvent, ProvenanceLedger } from './provenance.js';

export interface AssetFilter {
  path?: string;
  license?: string;
  ext?: string;
  sourceArchive?: string;
}

export interface AssetProvenance {
  asset: AssetEntry;
  events: ProvenanceEvent[];
}

export class AssetCatalog {
  private readonly byId: Map<string, AssetEntry>;

  constructor(
    private readonly entries: AssetEntry[],
    private readonly ledger?: ProvenanceLedger,
  ) {
    this.byId = new Map(entries.map(e => [e.id, e]));
  }

  static async fromArchive(path: string, ledger?: ProvenanceLedger): Promise<AssetCatalog> {
    return new AssetCatalog(await indexArchive(path), ledger);
  }

  static fromEntries(entries: AssetEntry[], ledger?: ProvenanceLedger): AssetCatalog {
    return new AssetCatalog(entries, ledger);
  }

  listAssets(filter: AssetFilter = {}): AssetEntry[] {
    const base = filterAssets(this.entries, filter);
    if (filter.sourceArchive) return base.filter(e => e.sourceArchive === filter.sourceArchive);
    return base;
  }

  getAsset(id: string): AssetEntry | undefined {
    return this.byId.get(id);
  }

  provenance(id: string): AssetProvenance | undefined {
    const asset = this.byId.get(id);
    if (!asset) return undefined;
    const events = this.ledger ? this.ledger.forAsset(id) : [];
    return { asset, events };
  }

  all(): readonly AssetEntry[] { return this.entries; }
}
