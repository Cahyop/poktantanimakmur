import { migrasiData, type LedgerData } from "./ledger";

const STORAGE_KEY = "combiledger:v1";

export interface LedgerRepository {
  load(): Promise<LedgerData | null>;
  save(data: LedgerData): Promise<void>;
  /** Hanya untuk sumber data hanya-baca: apakah ada data lebih baru daripada yang terakhir dimuat. */
  adaDataBaru?(): Promise<boolean>;
}

export class LocalStorageLedgerRepository implements LedgerRepository {
  async load(): Promise<LedgerData | null> {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? migrasiData(JSON.parse(raw) as LedgerData) : null;
  }

  async save(data: LedgerData): Promise<void> {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
}

export const localStorageLedgerRepository: LedgerRepository = new LocalStorageLedgerRepository();
