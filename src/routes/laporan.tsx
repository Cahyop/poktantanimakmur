import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { ConfirmDelete, NeedPeriode, PageTitle, TxTable } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hitungLaporan, namaPeriode, rupiah, uid, type Laporan } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/laporan")({
  head: () => ({ meta: [{ title: "Laporan Pekerjaan — CombiLedger" }] }),
  component: () => <NeedPeriode><LaporanPage /></NeedPeriode>,
});

function LaporanPage() {
  const { selected, updatePeriode } = useLedger();
  const p = selected!;
  const [nama, setNama] = useState("");
  const [err, setErr] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = p.laporan.find((l) => l.id === activeId) ?? p.laporan[0];

  const setLap = (id: string, fn: (l: Laporan) => Laporan) =>
    updatePeriode(p.id, (pp) => ({ ...pp, laporan: pp.laporan.map((l) => (l.id === id ? fn(l) : l)) }));

  const tambah = () => {
    if (!nama.trim()) return setErr("Nama laporan wajib diisi.");
    const id = uid();
    updatePeriode(p.id, (pp) => ({ ...pp, laporan: [...pp.laporan, { id, nama: nama.trim(), persenHelper: 0, persenPerawatan: 0, pemasukan: [], operasional: [] }] }));
    setActiveId(id); setNama(""); setErr("");
  };

  return (
    <>
      <PageTitle title="Laporan Pekerjaan" sub={`Periode ${namaPeriode(p)}`} />
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); tambah(); }}>
        <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama laporan, mis. Hasil Combi" aria-label="Nama laporan baru" />
        <Button type="submit" className="shrink-0"><Plus className="h-4 w-4" /> Laporan</Button>
      </form>
      {err && <p className="-mt-2 mb-4 text-sm text-destructive">{err}</p>}
      {p.laporan.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">Belum ada laporan pekerjaan. Buat laporan pertama di atas.</p>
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
          {active && <LaporanDetail key={active.id} l={active} setLap={(fn) => setLap(active.id, fn)}
            onDelete={() => updatePeriode(p.id, (pp) => ({ ...pp, laporan: pp.laporan.filter((x) => x.id !== active.id) }))} />}
        </>
      )}
    </>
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

function LaporanDetail({ l, setLap, onDelete }: { l: Laporan; setLap: (fn: (l: Laporan) => Laporan) => void; onDelete: () => void }) {
  const h = hitungLaporan(l);
  const [nama, setNama] = useState(l.nama);
  const rows: [string, number, boolean?][] = [
    ["Gross", h.gross], ["Biaya Operasional", -h.operasional], [`Helper (${l.persenHelper}% × Gross)`, -h.helper],
    ["After", h.after, true], [`Perawatan (${l.persenPerawatan}% × After)`, -h.perawatan], ["Saldo Akhir Laporan", h.saldoAkhir, true],
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <div className="rounded-xl border bg-card p-4 shadow-xs">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium">Nama laporan
              <Input className="mt-1" value={nama} onChange={(e) => setNama(e.target.value)}
                onBlur={() => nama.trim() ? setLap((x) => ({ ...x, nama: nama.trim() })) : setNama(l.nama)} />
            </label>
            <PercentInput label="Persentase Helper" value={l.persenHelper} onChange={(n) => setLap((x) => ({ ...x, persenHelper: n }))} />
            <PercentInput label="Persentase Perawatan" value={l.persenPerawatan} onChange={(n) => setLap((x) => ({ ...x, persenPerawatan: n }))} />
          </div>
          <div className="mt-3 flex justify-end">
            <ConfirmDelete what={`Laporan ${l.nama}`} onConfirm={onDelete}
              trigger={<Button variant="outline" size="sm" className="text-destructive">Hapus Laporan</Button>} />
          </div>
        </div>
        <TxTable title="Pemasukan" items={l.pemasukan} onChange={(t) => setLap((x) => ({ ...x, pemasukan: t }))} />
        <TxTable title="Biaya Operasional" items={l.operasional} onChange={(t) => setLap((x) => ({ ...x, operasional: t }))} />
      </div>
      <aside className="h-fit rounded-xl border bg-card shadow-xs lg:sticky lg:top-20">
        <h3 className="border-b p-4 font-semibold">Perhitungan</h3>
        <dl className="divide-y text-sm">
          {rows.map(([k, v, bold]) => (
            <div key={k} className={`grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-4 py-2.5 ${bold ? "bg-muted/50 font-bold" : ""}`}>
              <dt className="min-w-0">{k}</dt>
              <dd className={`tabular-nums ${v < 0 && bold ? "text-destructive" : ""}`}>{rupiah(v)}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  );
}
