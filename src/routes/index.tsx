import { createFileRoute } from "@tanstack/react-router";
import { NeedPeriode, PageTitle, StatCard } from "@/components/common";
import { hitungPeriode, namaPeriode, rupiah } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Dashboard — CombiLedger" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { selected } = useLedger();
  return (
    <NeedPeriode>
      {selected && <DashboardBody />}
    </NeedPeriode>
  );
}

function DashboardBody() {
  const p = useLedger().selected!;
  const r = hitungPeriode(p);
  return (
    <>
      <PageTitle title="Dashboard" sub={`Ringkasan periode ${namaPeriode(p)}`} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Gross" value={r.gross} />
        <StatCard label="Total Biaya Operasional" value={r.operasional} />
        <StatCard label="Total Helper" value={r.helper} />
        <StatCard label="Total Perawatan" value={r.perawatan} />
        <StatCard label="Saldo Gabungan" value={r.saldoGabungan} />
        <StatCard label="Total Pengeluaran Gabungan" value={r.totalPengeluaranGabungan} />
        <div className="sm:col-span-2"><StatCard tone="main" label="Saldo Akhir Keseluruhan" value={r.saldoAkhirKeseluruhan} /></div>
      </div>
      <section className="mt-6 rounded-xl border bg-card shadow-xs">
        <h2 className="border-b p-4 font-semibold">Saldo Akhir per Laporan Pekerjaan</h2>
        {r.per.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Belum ada laporan pekerjaan di periode ini.</p> : (
          <ul className="divide-y">
            {r.per.map(({ laporan, hasil }) => (
              <li key={laporan.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-4 py-3 text-sm">
                <span className="truncate">{laporan.nama}</span>
                <span className={`font-semibold tabular-nums ${hasil.saldoAkhir < 0 ? "text-destructive" : ""}`}>{rupiah(hasil.saldoAkhir)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
