import { hitungKonsolidasi, hitungPeriode, namaPeriode, type LedgerData, type Periode, type Tx } from "./ledger";

const cell = (v: string | number) => {
  const s = typeof v === "number" ? String(Math.round(v * 100) / 100) : v;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const addTxRows = (rows: (string | number)[][], label: string, txs: Tx[]) => {
  rows.push([label], ["Tanggal", "Keterangan", "Nominal"]);
  txs.forEach((t) => rows.push([t.tanggal, t.keterangan, t.nominal]));
  rows.push(["", "Total", txs.reduce((a, t) => a + t.nominal, 0)], []);
};

export function konsolidasiToCsv(data: LedgerData): string {
  const r = hitungKonsolidasi(data);
  const rows: (string | number)[][] = [["CombiLedger - Konsolidasi Laporan Keuangan"], []];
  r.per.forEach(({ periode: p, laporan: l, hasil: h }) => {
    rows.push([`LAPORAN: ${l.nama}`], ["Periode", namaPeriode(p)], []);
    h.kategori.forEach(({ kategori: k, hasil: kh }) => {
      rows.push([`KATEGORI: ${k.nama}`], ["Persentase Helper (%)", k.persenHelper], ["Persentase Perawatan (%)", k.persenPerawatan], []);
      addTxRows(rows, "Pemasukan", k.pemasukan);
      addTxRows(rows, "Biaya Operasional Kategori", k.operasional);
      rows.push(["Rekap " + k.nama], ["Gross", kh.gross], ["Biaya Operasional Kategori", kh.operasional], ["Helper", kh.helper],
        ["After", kh.after], ["Perawatan", kh.perawatan], ["Saldo Akhir Kategori", kh.saldoAkhir], []);
    });
    rows.push(["Rekap " + l.nama], ["Gross", h.gross], ["Biaya Operasional Kategori", h.operasional], ["Helper", h.helper],
      ["After", h.after], ["Perawatan", h.perawatan], ["Saldo Akhir Laporan", h.saldoAkhir], []);
  });
  rows.push(["SALDO UMUM"]);
  r.per.forEach(({ periode: p, laporan, hasil }) => rows.push([`Saldo akhir ${laporan.nama} - ${namaPeriode(p)}`, hasil.saldoAkhir]));
  rows.push(["Saldo Tahun Lalu", r.saldoTahunLalu],
    ["Sumber Saldo Tahun Lalu", r.periodeSebelumnya ? `Otomatis dari ${namaPeriode(r.periodeSebelumnya)}` : "Manual"],
    ["Saldo Laporan Periode", r.saldoLaporanPeriode], []);
  addTxRows(rows, "BIAYA OPERASIONAL", data.konsolidasi.biayaOperasional);
  rows.push(["Saldo Akhir Umum", r.saldoAkhir], []);
  rows.push(["KHUSUS PERAWATAN COMBI"]);
  r.rincianPerawatan.forEach(({ periode: p, laporan, kategori, nominal }) =>
    rows.push([`${laporan.nama} - ${kategori.nama} - ${namaPeriode(p)}`, nominal]));
  rows.push(["Total Dana Perawatan", r.totalPerawatanCombi], []);
  addTxRows(rows, "PENGELUARAN KHUSUS PERAWATAN COMBI", data.konsolidasi.perawatanCombi);
  rows.push(["Saldo Akhir Khusus Perawatan", r.saldoAkhirPerawatan]);
  return "sep=;\r\n" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}

// Retained for saved-period exports and backwards compatibility.
export function periodeToCsv(p: Periode): string {
  const r = hitungPeriode(p);
  const rows: (string | number)[][] = [["CombiLedger - Laporan Keuangan"], ["Periode", namaPeriode(p)], []];
  r.per.forEach(({ laporan: l, hasil: h }) => {
    rows.push([`LAPORAN: ${l.nama}`], []);
    h.kategori.forEach(({ kategori: k, hasil: kh }) => {
      rows.push([`KATEGORI: ${k.nama}`], ["Persentase Helper (%)", k.persenHelper], ["Persentase Perawatan (%)", k.persenPerawatan], []);
      addTxRows(rows, "Pemasukan", k.pemasukan);
      addTxRows(rows, "Biaya Operasional", k.operasional);
      rows.push(["Rekap " + k.nama], ["Gross", kh.gross], ["Biaya Operasional", kh.operasional], ["Helper", kh.helper],
        ["After", kh.after], ["Perawatan", kh.perawatan], ["Saldo Akhir Kategori", kh.saldoAkhir], []);
    });
    rows.push(["Rekap " + l.nama], ["Gross", h.gross], ["Biaya Operasional", h.operasional], ["Helper", h.helper],
      ["After", h.after], ["Perawatan", h.perawatan], ["Saldo Akhir Laporan", h.saldoAkhir], []);
  });
  rows.push(["KONSOLIDASI"]);
  r.per.forEach(({ laporan, hasil }) => rows.push([`Saldo akhir ${laporan.nama}`, hasil.saldoAkhir]));
  rows.push(["Saldo Gabungan", r.saldoGabungan], []);
  addTxRows(rows, "PENGELUARAN GABUNGAN", p.pengeluaranGabungan);
  rows.push(["REKAPITULASI"], ["Total Gross", r.gross], ["Total Biaya Operasional", r.operasional], ["Total Helper", r.helper],
    ["Total Perawatan", r.perawatan], ["Saldo Gabungan", r.saldoGabungan], ["Total Pengeluaran Gabungan", r.totalPengeluaranGabungan],
    ["Saldo Akhir Keseluruhan", r.saldoAkhirKeseluruhan]);
  return "sep=;\r\n" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}
