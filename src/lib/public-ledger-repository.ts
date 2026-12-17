import { migrasiData, type LedgerData } from "./ledger";
import type { LedgerRepository } from "./ledger-repository";
import { supabase } from "@/integrations/supabase/client";

/** Data dianggap baru bila waktu pembaruan terkini berbeda dari yang sedang ditampilkan. */
export function adaVersiBaru(dimuat: string | null, terbaru: string | null): boolean {
  return terbaru !== null && terbaru !== dimuat;
}

export class PublicLedgerRepository implements LedgerRepository {
  private versiDimuat: string | null = null;

  async load(): Promise<LedgerData | null> {
    const { data: row, error } = await supabase
      .from("public_ledger")
      .select("data, updated_at")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;

    this.versiDimuat = row?.updated_at ?? null;
    return row ? migrasiData(row.data as unknown as LedgerData) : null;
  }

  async adaDataBaru(): Promise<boolean> {
    const { data: row, error } = await supabase
      .from("public_ledger")
      .select("updated_at")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;

    return adaVersiBaru(this.versiDimuat, row?.updated_at ?? null);
  }

  async save(_data: LedgerData): Promise<void> {
    throw new Error("Data ledger publik bersifat hanya-baca.");
  }
}
