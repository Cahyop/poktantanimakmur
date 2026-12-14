import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { ConfirmDelete, PageTitle } from "@/components/common";
import { Button } from "@/components/ui/button";
import { BULAN, namaPeriode, uid } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/periode")({
  head: () => ({ meta: [{ title: "Periode Laporan — CombiLedger" },
    { name: "description", content: "Buat, pilih, dan kelola periode pencatatan laporan keuangan Combi." },
    { property: "og:title", content: "Periode Laporan — CombiLedger" },
    { property: "og:description", content: "Buat, pilih, dan kelola periode pencatatan laporan keuangan Combi." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PeriodePage,
});

function PeriodePage() {
  const { data, update } = useLedger();
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(now.getFullYear());
  const [err, setErr] = useState("");
  const list = [...data.periode].sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan);

  const tambah = () => {
    if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) return setErr("Tahun tidak valid.");
    if (data.periode.some((p) => p.bulan === bulan && p.tahun === tahun)) return setErr("Periode tersebut sudah ada.");
    const id = uid();
    update((d) => ({ ...d, periode: [...d.periode, { id, bulan, tahun, laporan: [], pengeluaranGabungan: [] }], selectedId: id }));
    setErr("");
  };

  return (
    <>
      <PageTitle title="Periode Laporan" sub="Setiap periode memiliki data laporan dan pengeluaran sendiri." />
      <div className="mb-6 rounded-xl border bg-card p-4 shadow-xs">
        <h2 className="mb-3 font-semibold">Buat Periode Baru</h2>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
          <label className="text-sm font-medium">Bulan
            <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={bulan} onChange={(e) => setBulan(Number(e.target.value))}>
              {BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Tahun
            <input type="number" className="mt-1 block w-full rounded-md border bg-background px-3 py-2 sm:w-28" value={tahun} onChange={(e) => setTahun(Number(e.target.value))} />
          </label>
          <Button className="col-span-2" onClick={tambah}>Tambah Periode</Button>
        </div>
        {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => {
          const aktif = p.id === data.selectedId;
          return (
            <div key={p.id} className={`rounded-xl border bg-card p-4 shadow-xs ${aktif ? "ring-2 ring-primary" : ""}`}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <div className="truncate text-lg font-semibold">{namaPeriode(p)}</div>
                  <div className="text-xs text-muted-foreground">{p.laporan.length} laporan · {p.pengeluaranGabungan.length} pengeluaran gabungan</div>
                </div>
                <ConfirmDelete what={`Periode ${namaPeriode(p)}`} onConfirm={() => update((d) => {
                  const periode = d.periode.filter((x) => x.id !== p.id);
                  const ids = new Set(periode.flatMap((x) => x.laporan.map((l) => l.id)));
                  return { ...d, periode, selectedId: d.selectedId === p.id ? (periode[0]?.id ?? null) : d.selectedId,
                    konsolidasi: { ...d.konsolidasi, laporanTerpilih: d.konsolidasi.laporanTerpilih.filter((id) => ids.has(id)) } };
                })} />
              </div>
              <Button className="mt-3 w-full" variant={aktif ? "secondary" : "outline"} disabled={aktif}
                onClick={() => update((d) => ({ ...d, selectedId: p.id }))}>
                {aktif ? <><CheckCircle2 className="h-4 w-4" /> Periode Aktif</> : "Pilih Periode"}
              </Button>
            </div>
          );
        })}
      </div>
    </>
  );
}
