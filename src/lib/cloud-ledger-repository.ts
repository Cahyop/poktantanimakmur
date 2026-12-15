import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { migrasiData, type LedgerData } from "./ledger";
import { localStorageLedgerRepository, type LedgerRepository } from "./ledger-repository";

const CACHE_PREFIX = "combiledger:cloud-cache:v1";
const IMPORT_PREFIX = "combiledger:cloud-imported:v1";

export class CloudLedgerRepository implements LedgerRepository {
  constructor(
    private readonly userId: string,
    private readonly localRepository: LedgerRepository = localStorageLedgerRepository,
  ) {}

  private get cacheKey() {
    return `${CACHE_PREFIX}:${this.userId}`;
  }

  private get importedKey() {
    return `${IMPORT_PREFIX}:${this.userId}`;
  }

  private cache(data: LedgerData) {
    try {
      localStorage.setItem(this.cacheKey, JSON.stringify(data));
    } catch (error) {
      console.warn("Cache lokal tidak dapat diperbarui; data online tetap digunakan.", error);
    }
  }

  async load(): Promise<LedgerData | null> {
    const { data: row, error } = await supabase
      .from("ledger_states")
      .select("data")
      .eq("user_id", this.userId)
      .maybeSingle();
    if (error) throw error;

    if (row) {
      const cloudData = migrasiData(row.data as unknown as LedgerData);
      this.cache(cloudData);
      localStorage.setItem(this.importedKey, new Date().toISOString());
      return cloudData;
    }

    const localData = await this.localRepository.load();
    if (localData) await this.save(localData);
    return localData;
  }

  async save(data: LedgerData): Promise<void> {
    this.cache(data);
    const { error } = await supabase.from("ledger_states").upsert({
      user_id: this.userId,
      data: data as unknown as NonNullable<Json>,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) throw error;
    localStorage.setItem(this.importedKey, new Date().toISOString());
  }
}
