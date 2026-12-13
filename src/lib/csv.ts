import { hitungPeriode, namaPeriode, type Periode, type Tx } from "./ledger";

const cell = (v: string | number) => {
  const s = typeof v === "number" ? String(Math.round(v * 100) / 100) : v;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function periodeToCsv(p: Periode): string {
  const r = hitungPeriode(p);
  const rows: (string | number)[][] = [["CombiLedger - Laporan Keuangan"], ["Periode", namaPeriode(p)], []];
  const txRows = (label: string, txs: Tx[]) => {
    rows.push([label], ["Tanggal", "Keterangan", "Nominal"]);
    txs.forEach((t) => rows.push([t.tanggal, t.keterangan, t.nominal]));
    rows.push(["", "Total", txs.reduce((a, t) => a + t.nominal, 0)], []);
  };
  r.per.forEach(({ laporan: l, hasil: h }) => {
    rows.push([`LAPORAN: ${l.nama}`], ["Persentase Helper (%)", l.persenHelper], ["Persentase Perawatan (%)", l.persenPerawatan], []);
    txRows("Pemasukan", l.pemasukan);
    txRows("Biaya Operasional", l.operasional);
    rows.push(["Rekap " + l.nama], ["Gross", h.gross], ["Biaya Operasional", h.operasional], ["Helper", h.helper],
      ["After", h.after], ["Perawatan", h.perawatan], ["Saldo Akhir Laporan", h.saldoAkhir], []);
  });
  rows.push(["KONSOLIDASI"]);
  r.per.forEach(({ laporan, hasil }) => rows.push([`Saldo akhir ${laporan.nama}`, hasil.saldoAkhir]));
  rows.push(["Saldo Gabungan", r.saldoGabungan], []);
  txRows("PENGELUARAN GABUNGAN", p.pengeluaranGabungan);
  rows.push(["REKAPITULASI"], ["Total Gross", r.gross], ["Total Biaya Operasional", r.operasional], ["Total Helper", r.helper],
    ["Total Perawatan", r.perawatan], ["Saldo Gabungan", r.saldoGabungan], ["Total Pengeluaran Gabungan", r.totalPengeluaranGabungan],
    ["Saldo Akhir Keseluruhan", r.saldoAkhirKeseluruhan]);
  return "sep=;\r\n" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}
