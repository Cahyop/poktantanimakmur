import { migrasiData, type LedgerData } from "./ledger";
import type { LedgerRepository } from "./ledger-repository";
import { supabase } from "@/integrations/supabase/client";

export class PublicLedgerRepository implements LedgerRepository {
  async load(): Promise<LedgerData | null> {
    const { data: row, error } = await supabase
      .from("public_ledger")
      .select("data")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;

    return row ? migrasiData(row.data as unknown as LedgerData) : null;
  }

  async save(): Promise<void> {
    throw new Error("Data ledger publik bersifat hanya-baca.");
  }
}
