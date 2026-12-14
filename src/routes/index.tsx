import { createFileRoute } from "@tanstack/react-router";
import { NeedPeriode, PageTitle, StatCard } from "@/components/common";
import { hitungKonsolidasi, hitungPeriode, namaPeriode, rupiah } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Dashboard — CombiLedger" },
    { name: "description", content: "Ringkasan keuangan per periode dan hasil konsolidasi laporan pekerjaan Combi." },
    { property: "og:title", content: "Dashboard — CombiLedger" },
    { property: "og:description", content: "Ringkasan keuangan per periode dan hasil konsolidasi laporan pekerjaan Combi." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { selected } = useLedger();
  return <NeedPeriode>{selected && <DashboardBody />}</NeedPeriode>;
}

function DashboardBody() {
  const { selected, data } = useLedger();
  const p = selected!;
  const r = hitungPeriode(p);
  const k = hitungKonsolidasi(data);
  return (
    <>
      <PageTitle title="Dashboard" sub={`Ringkasan periode ${namaPeriode(p)}`} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Gross" value={r.gross} />
        <StatCard label="Total Biaya Operasional Kategori" value={r.operasional} />
        <StatCard label="Total Helper" value={r.helper} />
        <StatCard label="Total Perawatan" value={r.perawatan} />
        <StatCard label="Saldo Gabungan Periode" value={r.saldoGabungan} />
        <StatCard label="Pengeluaran Gabungan Periode" value={r.totalPengeluaranGabungan} />
        <div className="sm:col-span-2"><StatCard tone="main" label="Saldo Akhir Periode" value={r.saldoAkhirKeseluruhan} /></div>
      </div>
      <section className="mt-6 rounded-xl border bg-card shadow-xs">
        <h2 className="border-b p-4 font-semibold">Saldo Akhir per Laporan di {namaPeriode(p)}</h2>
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
      <section className="mt-8" aria-labelledby="ringkasan-konsolidasi">
        <h2 id="ringkasan-konsolidasi" className="mb-1 text-xl font-bold text-primary">Hasil Konsolidasi</h2>
        <p className="mb-4 text-sm text-muted-foreground">{k.per.length} laporan terpilih dari seluruh periode.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Saldo Tahun Lalu" value={k.saldoTahunLalu} />
          <StatCard label="Saldo Laporan Periode" value={k.saldoLaporanPeriode} />
          <StatCard label="Biaya Operasional Konsolidasi" value={k.totalBiayaOperasional} />
          <StatCard tone="main" label="Saldo Akhir Umum" value={k.saldoAkhir} />
          <StatCard label="Dana Khusus Perawatan" value={k.totalPerawatanCombi} />
          <StatCard label="Pengeluaran Khusus Perawatan" value={k.totalPengeluaranPerawatan} />
          <div className="sm:col-span-2"><StatCard tone="main" label="Saldo Akhir Khusus Perawatan" value={k.saldoAkhirPerawatan} /></div>
        </div>
      </section>
    </>
  );
}
