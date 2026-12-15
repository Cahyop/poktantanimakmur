import { createFileRoute, Link } from "@tanstack/react-router";
import { PageTitle, StatCard } from "@/components/common";
import { hitungKonsolidasiKartu, namaPeriode, rupiah } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({ meta: [{ title: "Dashboard — CombiLedger" },
    { name: "description", content: "Saldo terkini operasional dan Perawatan dari kartu konsolidasi terbaru." },
    { property: "og:title", content: "Dashboard — CombiLedger" },
    { property: "og:description", content: "Saldo terkini operasional dan Perawatan dari kartu konsolidasi terbaru." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data, canEdit } = useLedger();
  const kartuTerbaru = data.konsolidasi.kartu.at(-1);

  if (!kartuTerbaru) {
    return (
      <>
        <PageTitle title="Dashboard" sub="Ringkasan saldo terkini." />
        <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">
          {canEdit ? "Belum ada kartu Konsolidasi. Buat kartu untuk melihat saldo terkini." : "Belum ada data konsolidasi yang dipublikasikan."}
        </p>
      </>
    );
  }

  const hasil = hitungKonsolidasiKartu(data, kartuTerbaru.id);
  const periodeDipilih = [...new Set(hasil.per.map(({ periode }) => namaPeriode(periode)))];
  const pengeluaranTerbaru = [
    ...hasil.per.flatMap(({ periode, laporan }) => laporan.kategori.flatMap((kategori) =>
      kategori.operasional.map((tx) => ({
        ...tx,
        jenis: "Operasional Kategori",
        sumber: `${laporan.nama} · ${namaPeriode(periode)}`,
      })),
    )),
    ...kartuTerbaru.biayaOperasional.map((tx) => ({
      ...tx,
      jenis: "Operasional Konsolidasi",
      sumber: kartuTerbaru.nama,
    })),
    ...kartuTerbaru.perawatanCombi.map((tx) => ({
      ...tx,
      jenis: "Pengeluaran Perawatan",
      sumber: kartuTerbaru.nama,
    })),
  ].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 5);

  return (
    <>
      <PageTitle
        title="Dashboard"
        sub="Saldo terkini berdasarkan kartu Konsolidasi terbaru."
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard tone="main" label="Saldo Operasional Saat Ini" value={hasil.saldoAkhir} />
        <StatCard tone="main" label="Saldo Perawatan Saat Ini" value={hasil.saldoAkhirPerawatan} />
      </div>

      <section className="mt-6 grid gap-4 lg:grid-cols-2" aria-label="Rincian saldo terkini">
        <div className="rounded-xl border bg-card shadow-xs">
          <h2 className="border-b p-4 font-semibold">Rincian Saldo Operasional</h2>
          <dl className="divide-y">
            <BalanceRow label="Saldo Tahun Lalu" value={hasil.saldoTahunLalu} />
            <BalanceRow label="Saldo Laporan Terpilih" value={hasil.saldoLaporanPeriode} />
            <BalanceRow label="Biaya Operasional Konsolidasi" value={hasil.totalBiayaOperasional} />
            <BalanceRow label="Saldo Operasional Saat Ini" value={hasil.saldoAkhir} bold />
          </dl>
        </div>
        <div className="rounded-xl border bg-card shadow-xs">
          <h2 className="border-b p-4 font-semibold">Rincian Saldo Perawatan</h2>
          <dl className="divide-y">
            <BalanceRow label="Saldo Awal Perawatan" value={hasil.saldoAwalPerawatan} />
            <BalanceRow label="Dana Perawatan dari Laporan" value={hasil.totalPerawatanCombi} />
            <BalanceRow label="Pengeluaran Perawatan" value={hasil.totalPengeluaranPerawatan} />
            <BalanceRow label="Saldo Perawatan Saat Ini" value={hasil.saldoAkhirPerawatan} bold />
          </dl>
        </div>
      </section>

      <section className="mt-6 rounded-xl border bg-card p-4 shadow-xs" aria-labelledby="kartu-dashboard">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="kartu-dashboard" className="font-semibold">Sumber Saldo · {kartuTerbaru.nama}</h2>
            <p className="text-sm text-muted-foreground">
              {hasil.per.length} laporan
              {periodeDipilih.length ? ` · ${periodeDipilih.join(", ")}` : " · Belum memilih laporan"}
            </p>
          </div>
          <Link to="/konsolidasi" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
            Buka Konsolidasi
          </Link>
        </div>
      </section>

      <section className="mt-6 rounded-xl border bg-card shadow-xs" aria-labelledby="pengeluaran-terbaru">
        <div className="border-b p-4">
          <h2 id="pengeluaran-terbaru" className="font-semibold">Pengeluaran Terbaru</h2>
          <p className="text-sm text-muted-foreground">Maksimal 5 transaksi dari kartu Konsolidasi terbaru.</p>
        </div>
        {pengeluaranTerbaru.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Belum ada pengeluaran pada kartu ini.</p>
        ) : (
          <ul className="divide-y">
            {pengeluaranTerbaru.map((tx) => (
              <li key={`${tx.jenis}-${tx.id}`} className="grid gap-1 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate font-medium">{tx.keterangan}</p>
                  <p className="text-xs text-muted-foreground">{tx.jenis} · {tx.sumber}</p>
                </div>
                <div className="text-sm sm:text-right">
                  <p className="font-semibold tabular-nums">{rupiah(tx.nominal)}</p>
                  <p className="text-xs text-muted-foreground">
                    {tx.tanggal ? new Date(`${tx.tanggal}T00:00:00`).toLocaleDateString("id-ID") : "Tanggal tidak tersedia"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function BalanceRow({ label, value, bold = false }: { label: string; value: number; bold?: boolean }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3 text-sm ${bold ? "bg-muted/50 font-bold" : ""}`}>
      <dt>{label}</dt>
      <dd className={`tabular-nums ${value < 0 && bold ? "text-destructive" : ""}`}>{rupiah(value)}</dd>
    </div>
  );
}
