import { createFileRoute } from "@tanstack/react-router";
import { NeedPeriode, PageTitle, StatCard } from "@/components/common";
import { hitungPeriode, namaPeriode, rupiah } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/konsolidasi")({
  head: () => ({ meta: [{ title: "Konsolidasi — CombiLedger" }] }),
  component: () => <NeedPeriode><Konsolidasi /></NeedPeriode>,
});

function Konsolidasi() {
  const p = useLedger().selected!;
  const r = hitungPeriode(p);
  return (
    <>
      <PageTitle title="Konsolidasi" sub={`Periode ${namaPeriode(p)} — menjumlahkan saldo akhir setiap laporan`} />
      <section className="rounded-xl border bg-card shadow-xs">
        <ul className="divide-y">
          {r.per.length === 0 && <li className="p-4 text-sm text-muted-foreground">Belum ada laporan pekerjaan.</li>}
          {r.per.map(({ laporan, hasil }) => (
            <li key={laporan.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-4 py-3 text-sm">
              <span className="truncate">Saldo akhir {laporan.nama}</span>
              <span className={`font-semibold tabular-nums ${hasil.saldoAkhir < 0 ? "text-destructive" : ""}`}>{rupiah(hasil.saldoAkhir)}</span>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-4"><StatCard tone="main" label="Saldo Gabungan" value={r.saldoGabungan} /></div>
    </>
  );
}
