import { createFileRoute } from "@tanstack/react-router";
import { FileSpreadsheet, Printer } from "lucide-react";
import { NeedPeriode, PageTitle } from "@/components/common";
import { Button } from "@/components/ui/button";
import { hitungKonsolidasi, namaPeriode, rupiah, type Tx } from "@/lib/ledger";
import { konsolidasiToCsv } from "@/lib/csv";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/export")({
  head: () => ({ meta: [{ title: "Export Konsolidasi — CombiLedger" },
    { name: "description", content: "Cetak dan ekspor rekap laporan terpilih, Biaya Operasional, dan Khusus Perawatan Combi." },
    { property: "og:title", content: "Export Konsolidasi — CombiLedger" },
    { property: "og:description", content: "Cetak dan ekspor rekap laporan terpilih, Biaya Operasional, dan Khusus Perawatan Combi." },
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
  const { data } = useLedger();
  const r = hitungKonsolidasi(data);
  const csv = () => {
    const blob = new Blob(["\uFEFF" + konsolidasiToCsv(data)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "CombiLedger-Konsolidasi.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <>
      <div className="no-print">
        <PageTitle title="Export Konsolidasi" sub={`${r.per.length} laporan terpilih dari seluruh periode`} />
        <div className="mb-6 flex flex-wrap gap-2">
          <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Export PDF / Cetak</Button>
          <Button variant="outline" onClick={csv}><FileSpreadsheet className="h-4 w-4" /> Export Excel (CSV)</Button>
        </div>
        <p className="mb-2 text-sm text-muted-foreground">Dokumen mengikuti pilihan di menu Konsolidasi. Pada dialog cetak, pilih “Simpan sebagai PDF”.</p>
      </div>
      <article className="print-area overflow-x-auto rounded-xl border bg-card p-6 shadow-xs">
        <header className="mb-4 border-b-2 border-primary pb-3">
          <h1 className="text-xl font-bold text-primary">CombiLedger — Konsolidasi Laporan Keuangan Combi</h1>
          <p className="text-sm">Dicetak {new Date().toLocaleDateString("id-ID", { dateStyle: "long" })} · {r.per.length} laporan terpilih</p>
        </header>
        {r.per.length === 0 && <p className="mb-5 text-sm">Belum ada laporan yang dipilih untuk konsolidasi.</p>}
        {r.per.map(({ periode: p, laporan: l, hasil: h }) => (
          <section key={l.id} className="mb-5">
            <h2 className="mb-2 font-bold">{l.nama} <span className="font-normal">— {namaPeriode(p)}</span></h2>
            {h.kategori.map(({ kategori: k, hasil: kh }) => (
              <section key={k.id} className="mb-4 break-inside-avoid-page">
                <h3 className="mb-2 font-semibold">{k.nama} <span className="text-xs font-normal text-muted-foreground">(Helper {k.persenHelper}% · Perawatan {k.persenPerawatan}%)</span></h3>
                <TxPrint title="Pemasukan" txs={k.pemasukan} />
                <TxPrint title="Biaya Operasional Kategori" txs={k.operasional} />
                <Rows rows={[["Gross", kh.gross], ["Biaya Operasional Kategori", kh.operasional], ["Helper", kh.helper], ["After", kh.after, true], ["Perawatan", kh.perawatan], ["Saldo Akhir Kategori", kh.saldoAkhir, true]]} />
              </section>
            ))}
            <h3 className="mb-2 font-semibold">Total {l.nama}</h3>
            <Rows rows={[["Gross", h.gross], ["Biaya Operasional Kategori", h.operasional], ["Helper", h.helper], ["After", h.after, true], ["Perawatan", h.perawatan], ["Saldo Akhir Laporan", h.saldoAkhir, true]]} />
          </section>
        ))}
        <section className="mb-5 break-inside-avoid-page">
          <h2 className="mb-2 font-bold">Saldo Umum</h2>
          <Rows rows={[["Saldo Tahun Lalu", r.saldoTahunLalu],
            ...r.per.map(({ periode: p, laporan, hasil }) => [`Saldo akhir ${laporan.nama} — ${namaPeriode(p)}`, hasil.saldoAkhir] as [string, number]),
            ["Saldo Laporan Periode", r.saldoLaporanPeriode, true]]} />
          <TxPrint title="Biaya Operasional" txs={data.konsolidasi.biayaOperasional} />
          <Rows rows={[["Saldo Tahun Lalu + Saldo Laporan Periode − Biaya Operasional", r.saldoAkhir, true]]} />
        </section>
        <section className="break-inside-avoid-page">
          <h2 className="mb-2 font-bold">Khusus Perawatan Combi</h2>
          <Rows rows={[...r.rincianPerawatan.map(({ periode: p, laporan, kategori, nominal }) =>
            [`${laporan.nama} — ${kategori.nama} — ${namaPeriode(p)}`, nominal] as [string, number]),
            ["Total Dana Perawatan", r.totalPerawatanCombi, true]]} />
          <TxPrint title="Pengeluaran Khusus Perawatan Combi" txs={data.konsolidasi.perawatanCombi} />
          <Rows rows={[["Saldo Akhir Khusus Perawatan", r.saldoAkhirPerawatan, true]]} />
        </section>
      </article>
    </>
  );
}
