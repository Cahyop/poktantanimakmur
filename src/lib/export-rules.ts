export type ExportFormat = "pdf" | "csv";
export type IdentitasInput = { nama: string; instansi: string; catatan: string; cantumkan: boolean };
export type IdentitasExport = { nama: string; instansi: string; catatan: string | null; cantumkan: boolean };
export type HasilIdentitas =
  | { ok: true; value: IdentitasExport }
  | { ok: false; error: string };

// Nama dan asal instansi wajib untuk setiap export. Pengunjung umum selalu
// mencantumkan identitas di dokumen; hanya admin yang boleh menyembunyikannya.
export function siapkanIdentitas(input: IdentitasInput, isAdmin: boolean): HasilIdentitas {
  const nama = input.nama.trim();
  const instansi = input.instansi.trim();
  const catatan = input.catatan.trim();
  if (nama.length < 2) return { ok: false, error: "Nama wajib diisi (minimal 2 huruf)." };
  if (nama.length > 100) return { ok: false, error: "Nama maksimal 100 karakter." };
  if (instansi.length < 2) return { ok: false, error: "Asal instansi wajib diisi (minimal 2 huruf)." };
  if (instansi.length > 150) return { ok: false, error: "Asal instansi maksimal 150 karakter." };
  if (catatan.length > 300) return { ok: false, error: "Catatan maksimal 300 karakter." };
  return {
    ok: true,
    value: { nama, instansi, catatan: catatan || null, cantumkan: isAdmin ? input.cantumkan : true },
  };
}

export function teksStatistikExport(jumlah: number, terakhir: string | null): string {
  if (jumlah <= 0 || !terakhir) return "Laporan ini belum pernah diexport.";
  const waktu = new Date(terakhir).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  return `Laporan ini sudah diexport ${jumlah} kali · terakhir ${waktu}.`;
}
