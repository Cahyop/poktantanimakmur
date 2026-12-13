import { createFileRoute } from "@tanstack/react-router";
import { NeedPeriode, PageTitle, StatCard, TxTable } from "@/components/common";
import { hitungPeriode, namaPeriode } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/pengeluaran")({
  head: () => ({ meta: [{ title: "Pengeluaran Gabungan — CombiLedger" }] }),
  component: () => <NeedPeriode><Pengeluaran /></NeedPeriode>,
});

function Pengeluaran() {
  const { selected, updatePeriode } = useLedger();
  const p = selected!;
  const r = hitungPeriode(p);
  return (
    <>
      <PageTitle title="Pengeluaran Gabungan" sub={`Periode ${namaPeriode(p)} — biaya di luar laporan pekerjaan`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard label="Saldo Gabungan" value={r.saldoGabungan} />
        <StatCard label="Total Pengeluaran Gabungan" value={r.totalPengeluaranGabungan} />
        <StatCard tone="main" label="Saldo Akhir Keseluruhan" value={r.saldoAkhirKeseluruhan} />
      </div>
      <TxTable title="Pengeluaran Gabungan" items={p.pengeluaranGabungan}
        onChange={(t) => updatePeriode(p.id, (pp) => ({ ...pp, pengeluaranGabungan: t }))} />
    </>
  );
}
