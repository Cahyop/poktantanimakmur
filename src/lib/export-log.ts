import { supabase } from "@/integrations/supabase/client";
import type { ExportFormat, IdentitasExport } from "./export-rules";

export type ExportLog = {
  id: string;
  created_at: string;
  judul: string;
  format: string;
  nama: string;
  instansi: string;
  catatan: string | null;
  identitas_dicantumkan: boolean;
  oleh_admin: boolean;
};

export async function catatExport(input: {
  laporanKey: string;
  judul: string;
  format: ExportFormat;
  identitas: IdentitasExport;
  olehAdmin: boolean;
}): Promise<void> {
  // Tanpa .select(): pengunjung umum boleh menambah catatan tetapi tidak boleh membacanya.
  const { error } = await supabase.from("export_logs").insert({
    laporan_key: input.laporanKey,
    judul: input.judul.slice(0, 300),
    format: input.format,
    nama: input.identitas.nama,
    instansi: input.identitas.instansi,
    catatan: input.identitas.catatan,
    identitas_dicantumkan: input.identitas.cantumkan,
    oleh_admin: input.olehAdmin,
  });
  if (error) throw error;
}

export async function ambilStatistikExport(laporanKey: string): Promise<{ jumlah: number; terakhir: string | null }> {
  const { data, error } = await supabase.rpc("export_stats", { p_key: laporanKey });
  if (error) throw error;
  const baris = data?.[0];
  return { jumlah: Number(baris?.jumlah ?? 0), terakhir: baris?.terakhir ?? null };
}

export async function ambilRiwayatExport(): Promise<ExportLog[]> {
  const { data, error } = await supabase
    .from("export_logs")
    .select("id, created_at, judul, format, nama, instansi, catatan, identitas_dicantumkan, oleh_admin")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(200);
  if (error) throw error;
  return data ?? [];
}
