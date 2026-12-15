import { useState } from "react";
import { Plus } from "lucide-react";
import { ConfirmDelete, PageTitle, TxTable } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hitungKategori, hitungLaporan, kategoriAwal, namaPeriode, rupiah, uid, type Kategori, type Laporan, type Periode } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export function LaporanWorkspace({ periode: p }: { periode: Periode }) {
  const { updatePeriode, updateKonsolidasi, canEdit } = useLedger();
  const [nama, setNama] = useState("");
  const [err, setErr] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = p.laporan.find((l) => l.id === activeId) ?? p.laporan[0];

  const setLap = (id: string, fn: (l: Laporan) => Laporan) =>
    updatePeriode(p.id, (pp) => ({ ...pp, laporan: pp.laporan.map((l) => (l.id === id ? fn(l) : l)) }));

  const tambah = () => {
    if (!nama.trim()) return setErr("Nama laporan wajib diisi.");
    const id = uid();
    updatePeriode(p.id, (pp) => ({ ...pp, laporan: [...pp.laporan, { id, nama: nama.trim(), kategori: kategoriAwal() }] }));
    setActiveId(id);
    setNama("");
    setErr("");
  };

  return (
    <section className="mt-8 border-t pt-6">
      <PageTitle title="Laporan Pekerjaan" sub={`Periode ${namaPeriode(p)}`} />
      {canEdit && <>
        <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); tambah(); }}>
          <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama laporan, mis. Hasil Combi" aria-label="Nama laporan baru" />
          <Button type="submit" className="shrink-0"><Plus className="h-4 w-4" /> Laporan</Button>
        </form>
        {err && <p className="-mt-2 mb-4 text-sm text-destructive">{err}</p>}
      </>}
      {p.laporan.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">
          {canEdit ? "Belum ada laporan pekerjaan. Buat laporan pertama di atas." : "Belum ada laporan pekerjaan pada periode ini."}
        </p>
      ) : (
        <>
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {p.laporan.map((l) => (
              <button key={l.id} onClick={() => setActiveId(l.id)}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${active?.id === l.id ? "bg-primary text-primary-foreground" : "bg-card"}`}>
                {l.nama}
              </button>
            ))}
          </div>
          {active && <LaporanDetail key={active.id} l={active} canEdit={canEdit} setLap={(fn) => setLap(active.id, fn)}
            onDelete={() => {
              updatePeriode(p.id, (pp) => ({ ...pp, laporan: pp.laporan.filter((x) => x.id !== active.id) }));
              updateKonsolidasi((k) => ({ ...k, laporanTerpilih: k.laporanTerpilih.filter((id) => id !== active.id) }));
              setActiveId(null);
            }} />}
        </>
      )}
    </section>
  );
}

function PercentInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [v, setV] = useState(String(value));
  const [err, setErr] = useState("");
  return (
    <label className="block text-sm font-medium">{label}
      <div className="mt-1 flex items-center gap-2">
        <Input type="number" min={0} max={100} step="any" value={v} onChange={(e) => {
          setV(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value === "" || !Number.isFinite(n) || n < 0 || n > 100) return setErr("Isi 0–100");
          setErr(""); onChange(n);
        }} />
        <span>%</span>
      </div>
      {err && <span className="text-xs text-destructive">{err}</span>}
    </label>
  );
}

function LaporanDetail({ l, setLap, onDelete, canEdit }: { l: Laporan; setLap: (fn: (l: Laporan) => Laporan) => void; onDelete: () => void; canEdit: boolean }) {
  const h = hitungLaporan(l);
  const [nama, setNama] = useState(l.nama);
  return (
    <div className="space-y-5">
      <div className="rounded-xl border bg-card p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          {canEdit ? (
            <label className="block text-sm font-medium">Nama laporan
              <Input className="mt-1" value={nama} onChange={(e) => setNama(e.target.value)}
                onBlur={() => nama.trim() ? setLap((x) => ({ ...x, nama: nama.trim() })) : setNama(l.nama)} />
            </label>
          ) : <h2 className="font-semibold">{l.nama}</h2>}
          {canEdit && <ConfirmDelete what={`Laporan ${l.nama}`} onConfirm={onDelete}
            trigger={<Button variant="outline" size="sm" className="text-destructive">Hapus Laporan</Button>} />}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Setiap kategori memiliki transaksi dan persentase sendiri. Nama kategori dapat diubah sesuai pekerjaan.</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          {h.kategori.map(({ kategori, hasil }) => (
            <div key={kategori.id} className="rounded-lg bg-muted p-3">
              <dt className="text-xs text-muted-foreground">Saldo {kategori.nama}</dt>
              <dd className={`mt-1 font-semibold tabular-nums ${hasil.saldoAkhir < 0 ? "text-destructive" : ""}`}>{rupiah(hasil.saldoAkhir)}</dd>
            </div>
          ))}
          <div className="rounded-lg bg-primary p-3 text-primary-foreground">
            <dt className="text-xs">Saldo Akhir Laporan</dt>
            <dd className="mt-1 font-bold tabular-nums">{rupiah(h.saldoAkhir)}</dd>
          </div>
        </dl>
      </div>
      {l.kategori.map((k) => <KategoriDetail key={k.id} k={k} canEdit={canEdit}
        setKategori={(fn) => setLap((x) => ({ ...x, kategori: x.kategori.map((item) => item.id === k.id ? fn(item) : item) }))} />)}
    </div>
  );
}

function KategoriDetail({ k, setKategori, canEdit }: { k: Kategori; setKategori: (fn: (k: Kategori) => Kategori) => void; canEdit: boolean }) {
  const h = hitungKategori(k);
  const [nama, setNama] = useState(k.nama);
  const rows: [string, number, boolean?][] = [
    ["Gross", h.gross], ["Biaya Operasional", -h.operasional], [`Helper (${k.persenHelper}% × Gross)`, -h.helper],
    ["After", h.after, true], [`Perawatan (${k.persenPerawatan}% × After)`, -h.perawatan], ["Saldo Akhir Kategori", h.saldoAkhir, true],
  ];
  return (
    <section aria-label={`Kategori ${k.nama}`} className="rounded-xl border bg-muted/30 p-3 sm:p-4">
      <h2 className="mb-4 text-lg font-bold text-primary">{k.nama}</h2>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <div className="rounded-xl border bg-card p-4 shadow-xs">
            {canEdit ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-sm font-medium">Nama kategori
                  <Input className="mt-1" value={nama} onChange={(e) => setNama(e.target.value)}
                    onBlur={() => nama.trim() ? setKategori((x) => ({ ...x, nama: nama.trim() })) : setNama(k.nama)} />
                </label>
                <PercentInput label="Persentase Helper" value={k.persenHelper} onChange={(n) => setKategori((x) => ({ ...x, persenHelper: n }))} />
                <PercentInput label="Persentase Perawatan" value={k.persenPerawatan} onChange={(n) => setKategori((x) => ({ ...x, persenPerawatan: n }))} />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div><p className="text-xs text-muted-foreground">Nama kategori</p><p className="font-medium">{k.nama}</p></div>
                <div><p className="text-xs text-muted-foreground">Persentase Helper</p><p className="font-medium">{k.persenHelper}%</p></div>
                <div><p className="text-xs text-muted-foreground">Persentase Perawatan</p><p className="font-medium">{k.persenPerawatan}%</p></div>
              </div>
            )}
          </div>
          <TxTable title="Pemasukan" items={k.pemasukan} onChange={(t) => setKategori((x) => ({ ...x, pemasukan: t }))} />
          <TxTable title="Biaya Operasional" items={k.operasional} onChange={(t) => setKategori((x) => ({ ...x, operasional: t }))} />
        </div>
        <aside className="h-fit min-w-0 rounded-xl border bg-card shadow-xs">
          <h3 className="border-b p-4 font-semibold">Perhitungan {k.nama}</h3>
          <dl className="divide-y text-sm">
            {rows.map(([label, value, bold]) => (
              <div key={label} className={`grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-4 py-2.5 ${bold ? "bg-muted/50 font-bold" : ""}`}>
                <dt className="min-w-0">{label}</dt>
                <dd className={`tabular-nums ${value < 0 && bold ? "text-destructive" : ""}`}>{rupiah(value)}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </section>
  );
}
