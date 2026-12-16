import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ambilRiwayatExport } from "@/lib/export-log";
import { siapkanIdentitas, type ExportFormat, type IdentitasExport } from "@/lib/export-rules";

const KUNCI_IDENTITAS = "combiledger:identitas-export:v1";

export function ExportIdentitasDialog({
  format,
  isAdmin,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  format: ExportFormat | null;
  isAdmin: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (identitas: IdentitasExport) => void;
}) {
  const [nama, setNama] = useState("");
  const [instansi, setInstansi] = useState("");
  const [catatan, setCatatan] = useState("");
  const [cantumkan, setCantumkan] = useState(true);
  const [pesan, setPesan] = useState<string | null>(null);

  useEffect(() => {
    if (!format) return;
    setPesan(null);
    try {
      const tersimpan = JSON.parse(localStorage.getItem(KUNCI_IDENTITAS) ?? "{}") as Record<string, unknown>;
      if (typeof tersimpan["nama"] === "string") setNama(tersimpan["nama"]);
      if (typeof tersimpan["instansi"] === "string") setInstansi(tersimpan["instansi"]);
    } catch {
      // Isian terakhir hanya kemudahan; abaikan bila tidak terbaca.
    }
  }, [format]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const hasil = siapkanIdentitas({ nama, instansi, catatan, cantumkan }, isAdmin);
    if (!hasil.ok) return setPesan(hasil.error);
    setPesan(null);
    try {
      localStorage.setItem(KUNCI_IDENTITAS, JSON.stringify({ nama: hasil.value.nama, instansi: hasil.value.instansi }));
    } catch {
      // Penyimpanan perangkat penuh atau diblokir; export tetap berjalan.
    }
    onSubmit(hasil.value);
  };

  return (
    <Dialog open={format !== null} onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{format === "csv" ? "Export Excel (CSV)" : "Export PDF / Cetak"}</DialogTitle>
            <DialogDescription>
              Isi identitas sebelum export. Data ini tersimpan di riwayat export
              {isAdmin ? "." : " dan dicantumkan pada dokumen."}
            </DialogDescription>
          </DialogHeader>
          <label className="text-sm font-medium">Nama
            <Input className="mt-1" value={nama} maxLength={100} required autoComplete="name"
              onChange={(e) => setNama(e.target.value)} />
          </label>
          <label className="text-sm font-medium">Asal instansi
            <Input className="mt-1" value={instansi} maxLength={150} required autoComplete="organization"
              placeholder="Contoh: Poktan Tani Makmur" onChange={(e) => setInstansi(e.target.value)} />
          </label>
          <label className="text-sm font-medium">Catatan singkat (opsional)
            <Textarea className="mt-1" value={catatan} maxLength={300} rows={2}
              onChange={(e) => setCatatan(e.target.value)} />
          </label>
          {isAdmin && (
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={cantumkan}
                onChange={(e) => setCantumkan(e.target.checked)} />
              Cantumkan identitas pada dokumen
            </label>
          )}
          {(pesan ?? error) && <p role="alert" className="text-sm text-destructive">{pesan ?? error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Batal</Button>
            <Button type="submit" disabled={busy}>{busy ? "Memproses…" : "Lanjutkan Export"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const waktu = (s: string) => new Date(s).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export function RiwayatExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const riwayat = useQuery({ queryKey: ["export-riwayat"], queryFn: ambilRiwayatExport, enabled: open });
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Riwayat Export</DialogTitle>
          <DialogDescription>Daftar export terbaru (maksimal 200). Hanya terlihat oleh admin.</DialogDescription>
        </DialogHeader>
        {riwayat.isPending && <p className="text-sm text-muted-foreground">Memuat riwayat…</p>}
        {riwayat.isError && <p role="alert" className="text-sm text-destructive">Riwayat gagal dimuat. Periksa koneksi lalu buka kembali.</p>}
        {riwayat.data?.length === 0 && <p className="text-sm text-muted-foreground">Belum ada export yang tercatat.</p>}
        {riwayat.data && riwayat.data.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {riwayat.data.map((log) => (
              <li key={log.id} className="grid gap-1 p-3 text-sm">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <p className="min-w-0 font-semibold">{log.nama} <span className="font-normal text-muted-foreground">— {log.instansi}</span></p>
                  <p className="shrink-0 text-xs text-muted-foreground">{waktu(log.created_at)}</p>
                </div>
                <p className="break-words">{log.judul}</p>
                <p className="text-xs text-muted-foreground">
                  {log.format.toUpperCase()} · {log.oleh_admin ? "Admin" : "Publik"} · identitas {log.identitas_dicantumkan ? "dicantumkan" : "tidak dicantumkan"}
                </p>
                {log.catatan && <p className="text-xs">Catatan: {log.catatan}</p>}
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
