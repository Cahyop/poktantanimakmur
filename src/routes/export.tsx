import { createFileRoute } from "@tanstack/react-router";
import { FileSpreadsheet, Printer } from "lucide-react";
import { NeedPeriode, PageTitle } from "@/components/common";
import { Button } from "@/components/ui/button";
import { hitungPeriode, namaPeriode, rupiah, type Tx } from "@/lib/ledger";
import { periodeToCsv } from "@/lib/csv";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/export")({
  head: () => ({ meta: [{ title: "Export Laporan — CombiLedger" },
    { name: "description", content: "Cetak dan ekspor laporan Combi dengan rincian setiap kategori pekerjaan." },
    { property: "og:title", content: "Export Laporan — CombiLedger" },
    { property: "og:description", content: "Cetak dan ekspor laporan Combi dengan rincian setiap kategori pekerjaan." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <NeedPeriode><ExportPage /></NeedPeriode>,
});

const tgl = (s: string) => new Date(s).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

function TxPrint({ title, txs }: { title: string; txs: Tx[] }) {
  return (
    <table className="mb-3 w-full border-collapse text-xs">
      <thead><tr className="bg-muted"><th className="border p-1.5 text-left" colSpan={3}>{title}</th></tr>
        <tr><th className="border p-1.5 text-left">Tanggal</th><th className="border p-1.5 text-left">Keterangan</th><th className="border p-1.5 text-right">Nominal</th></tr></thead>
      <tbody>
        {txs.length === 0 && <tr><td className="border p-1.5 text-muted-foreground" colSpan={3}>Tidak ada data</td></tr>}
        {txs.map((t) => <tr key={t.id}><td className="border p-1.5">{tgl(t.tanggal)}</td><td className="border p-1.5">{t.keterangan}</td><td className="border p-1.5 text-right">{rupiah(t.nominal)}</td></tr>)}
        <tr className="font-semibold"><td className="border p-1.5" colSpan={2}>Total</td><td className="border p-1.5 text-right">{rupiah(txs.reduce((a, t) => a + t.nominal, 0))}</td></tr>
      </tbody>
    </table>
  );
}

function Rows({ rows }: { rows: [string, number, boolean?][] }) {
  return (
    <table className="mb-3 w-full border-collapse text-xs"><tbody>
      {rows.map(([k, v, b]) => <tr key={k} className={b ? "bg-muted font-bold" : ""}><td className="border p-1.5">{k}</td><td className="border p-1.5 text-right">{rupiah(v)}</td></tr>)}
    </tbody></table>
  );
}

function ExportPage() {
  const p = useLedger().selected!;
  const r = hitungPeriode(p);
  const csv = () => {
    const blob = new Blob(["\uFEFF" + periodeToCsv(p)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `CombiLedger-${namaPeriode(p).replace(" ", "-")}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <>
      <div className="no-print">
        <PageTitle title="Export Laporan" sub={`Periode ${namaPeriode(p)}`} />
        <div className="mb-6 flex flex-wrap gap-2">
          <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Export PDF / Cetak</Button>
          <Button variant="outline" onClick={csv}><FileSpreadsheet className="h-4 w-4" /> Export Excel (CSV)</Button>
        </div>
        <p className="mb-2 text-sm text-muted-foreground">Pratinjau dokumen cetak. Pada dialog cetak, pilih “Simpan sebagai PDF”.</p>
      </div>
      <article className="print-area overflow-x-auto rounded-xl border bg-card p-6 shadow-xs">
        <header className="mb-4 border-b-2 border-primary pb-3">
          <h1 className="text-xl font-bold text-primary">CombiLedger — Laporan Keuangan Combi</h1>
          <p className="text-sm">Periode: <b>{namaPeriode(p)}</b> · Dicetak {new Date().toLocaleDateString("id-ID", { dateStyle: "long" })}</p>
        </header>
        {r.per.map(({ laporan: l, hasil: h }) => (
          <section key={l.id} className="mb-5">
            <h2 className="mb-2 font-bold">{l.nama}</h2>
            {h.kategori.map(({ kategori: k, hasil: kh }) => (
              <section key={k.id} className="mb-4 break-inside-avoid-page">
                <h3 className="mb-2 font-semibold">{k.nama} <span className="font-normal text-muted-foreground text-xs">(Helper {k.persenHelper}% · Perawatan {k.persenPerawatan}%)</span></h3>
                <TxPrint title="Pemasukan" txs={k.pemasukan} />
                <TxPrint title="Biaya Operasional" txs={k.operasional} />
                <Rows rows={[["Gross", kh.gross], ["Biaya Operasional", kh.operasional], ["Helper", kh.helper], ["After", kh.after, true], ["Perawatan", kh.perawatan], ["Saldo Akhir Kategori", kh.saldoAkhir, true]]} />
              </section>
            ))}
            <h3 className="mb-2 font-semibold">Total {l.nama}</h3>
            <Rows rows={[["Gross", h.gross], ["Biaya Operasional", h.operasional], ["Helper", h.helper], ["After", h.after, true], ["Perawatan", h.perawatan], ["Saldo Akhir Laporan", h.saldoAkhir, true]]} />
          </section>
        ))}
        <section className="mb-5 break-inside-avoid-page">
          <h2 className="mb-2 font-bold">Konsolidasi</h2>
          <Rows rows={[...r.per.map(({ laporan, hasil }) => [`Saldo akhir ${laporan.nama}`, hasil.saldoAkhir] as [string, number]), ["Saldo Gabungan", r.saldoGabungan, true]]} />
        </section>
        <section className="mb-5 break-inside-avoid-page">
          <h2 className="mb-2 font-bold">Pengeluaran Gabungan</h2>
          <TxPrint title="Pengeluaran Gabungan" txs={p.pengeluaranGabungan} />
        </section>
        <section className="break-inside-avoid-page">
          <h2 className="mb-2 font-bold">Rekapitulasi</h2>
          <Rows rows={[["Total Gross", r.gross], ["Total Biaya Operasional", r.operasional], ["Total Helper", r.helper], ["Total Perawatan", r.perawatan],
            ["Saldo Gabungan", r.saldoGabungan], ["Total Pengeluaran Gabungan", r.totalPengeluaranGabungan], ["Saldo Akhir Keseluruhan", r.saldoAkhirKeseluruhan, true]]} />
        </section>
      </article>
    </>
  );
}
