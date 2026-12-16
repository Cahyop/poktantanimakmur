import { hitungArusKas, hitungKategori, hitungKonsolidasi, hitungKonsolidasiArusKas, hitungPeriode, namaPeriode, rupiah, type LedgerData, type Laporan, type Periode, type Tx } from "./ledger";

export type ReportType = "periode" | "operasional" | "perawatan";
export type ReportFormat = "detail" | "kas";
export type ConsolidationRecapType = "operasional" | "perawatan";

export type CashEntry = {
  id: string;
  tanggal: string;
  keterangan: string;
  pemasukan: number;
  pengeluaran: number;
  jenis: "transaksi" | "helper" | "perawatan" | "dana-perawatan";
};
export type CashGroup = {
  id: string;
  nama: string;
  entries: CashEntry[];
  subtotal: { pemasukan: number; pengeluaran: number; saldo: number };
  saldoAkhir: number;
};

type PeriodeLaporan = { periode: Periode; laporan: Laporan };

function pilihLaporan(data: LedgerData, ids: string[]): PeriodeLaporan[] {
  const dipilih = new Set(ids);
  return [...data.periode]
    .sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan)
    .flatMap((periode) => periode.laporan
      .filter((laporan) => dipilih.has(laporan.id))
      .map((laporan) => ({ periode, laporan })));
}

export function reportCashGroups(
  data: LedgerData,
  periode: Periode | null,
  reportType: ReportType,
  selectedLaporanIds: string[] = [],
): CashGroup[] {
  const groups: CashGroup[] = [];
  const laporanSumber: PeriodeLaporan[] = reportType === "periode"
    ? (periode ? periode.laporan.map((laporan) => ({ periode, laporan })) : [])
    : pilihLaporan(data, selectedLaporanIds);
  const buatGrup = (id: string, nama: string, entries: CashEntry[]) => {
    const sebelumPerawatan = hitungArusKas(entries.filter((entry) => entry.jenis !== "perawatan"));
    const akhir = hitungArusKas(entries);
    return {
      id,
      nama,
      entries,
      subtotal: {
        pemasukan: sebelumPerawatan.totalPemasukan,
        pengeluaran: sebelumPerawatan.totalPengeluaran,
        saldo: sebelumPerawatan.saldoAkhir,
      },
      saldoAkhir: akhir.saldoAkhir,
    };
  };
  laporanSumber.forEach(({ periode: periodeLaporan, laporan }) => {
    laporan.kategori.forEach((kategori) => {
      const entries: CashEntry[] = [];
      const hasil = hitungKategori(kategori);
      if (reportType === "perawatan") {
        if (hasil.perawatan !== 0) entries.push({
          id: `perawatan-${kategori.id}`,
          tanggal: "",
          keterangan: `Perawatan (${kategori.persenPerawatan}% × ${rupiah(hasil.after)})`,
          pemasukan: hasil.perawatan,
          pengeluaran: 0,
          jenis: "dana-perawatan",
        });
      } else {
        kategori.pemasukan.forEach((tx) => entries.push({
          id: tx.id, tanggal: tx.tanggal, keterangan: tx.keterangan, pemasukan: tx.nominal, pengeluaran: 0, jenis: "transaksi",
        }));
        kategori.operasional.forEach((tx) => entries.push({
          id: tx.id, tanggal: tx.tanggal, keterangan: tx.keterangan, pemasukan: 0, pengeluaran: tx.nominal, jenis: "transaksi" as const,
        }));
        entries.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
        if (hasil.helper !== 0) entries.push({
          id: `helper-${kategori.id}`,
          tanggal: "",
          keterangan: `Helper (${kategori.persenHelper}%)`,
          pemasukan: 0,
          pengeluaran: hasil.helper,
          jenis: "helper",
        });
        if (reportType === "periode" && hasil.perawatan !== 0) entries.push({
          id: `perawatan-${kategori.id}`,
          tanggal: "",
          keterangan: `Perawatan (${kategori.persenPerawatan}% × ${rupiah(hasil.after)})`,
          pemasukan: 0,
          pengeluaran: hasil.perawatan,
          jenis: "perawatan",
        });
      }
      if (entries.length > 0) groups.push({
        ...buatGrup(
          `${laporan.id}-${kategori.id}`,
          `${laporan.nama} — ${kategori.nama}${reportType === "periode" ? "" : ` · ${namaPeriode(periodeLaporan)}`}`,
          entries,
        ),
      });
    });
  });

  if (reportType === "periode" && periode && periode.pengeluaranGabungan.length > 0) {
    groups.push({
      ...buatGrup(
        `pengeluaran-gabungan-${periode?.id ?? "periode"}`,
        "Pengeluaran Gabungan",
        (periode?.pengeluaranGabungan ?? []).map((tx) => ({
          id: tx.id, tanggal: tx.tanggal, keterangan: tx.keterangan, pemasukan: 0, pengeluaran: tx.nominal, jenis: "transaksi" as const,
        })).sort((a, b) => a.tanggal.localeCompare(b.tanggal)),
      ),
    });
  }
  if (reportType === "perawatan" && data.konsolidasi.perawatanCombi.length > 0) {
    groups.push({
      ...buatGrup(
        "pengeluaran-perawatan-combi",
        "Pengeluaran Khusus Perawatan Combi",
        data.konsolidasi.perawatanCombi.map((tx) => ({
          id: tx.id, tanggal: tx.tanggal, keterangan: tx.keterangan, pemasukan: 0, pengeluaran: tx.nominal, jenis: "transaksi" as const,
        })).sort((a, b) => a.tanggal.localeCompare(b.tanggal)),
      ),
    });
  }
  return groups;
}

export function reportToCsv(
  data: LedgerData,
  periode: Periode | null,
  reportType: ReportType,
  format: ReportFormat,
  showDate: boolean,
  selectedLaporanIds: string[] = [],
): string {
  const laporanDipilih = reportType === "periode" ? [] : pilihLaporan(data, selectedLaporanIds);
  const periodeDipilih = [...new Set(laporanDipilih.map(({ periode: p }) => namaPeriode(p)))];
  const rows: (string | number)[][] = [
    [`CombiLedger - ${reportType === "periode" ? "Laporan Periode" : reportType === "operasional" ? "Laporan Operasional" : "Laporan Perawatan"}`],
    ...(reportType === "periode"
      ? [["Periode", periode ? namaPeriode(periode) : "Belum dipilih"]]
      : [["Jumlah laporan dipilih", laporanDipilih.length], ["Periode", periodeDipilih.join(", ") || "Belum dipilih"]]),
    [],
  ];

  if (format === "kas") {
    const groups = reportCashGroups(data, reportType === "periode" ? periode : null, reportType, selectedLaporanIds);
    const allEntries = groups.flatMap((group) => group.entries);
    const flow = hitungArusKas(allEntries);
    rows.push(["No.", ...(showDate ? ["Tanggal"] : []), "Keterangan", "Pemasukan", "Pengeluaran", "Saldo"]);
    groups.forEach((group) => {
      let nomor = 0;
      rows.push([group.nama]);
      group.entries.filter((entry) => entry.jenis !== "perawatan").forEach((entry) => {
        const nomorBaris = entry.jenis === "transaksi" ? ++nomor : "";
        rows.push([
          nomorBaris,
          ...(showDate ? [entry.tanggal ? new Date(entry.tanggal).toLocaleDateString("id-ID") : ""] : []),
          entry.keterangan,
          entry.pemasukan,
          entry.pengeluaran,
          "",
        ]);
      });
      rows.push([
        "",
        ...(showDate ? [""] : []),
        "Jumlah",
        group.subtotal.pemasukan,
        group.subtotal.pengeluaran,
        group.subtotal.saldo,
      ]);
      const perawatan = group.entries.find((entry) => entry.jenis === "perawatan");
      if (perawatan) {
        rows.push([
          "",
          ...(showDate ? [""] : []),
          perawatan.keterangan,
          perawatan.pemasukan,
          perawatan.pengeluaran,
          "",
        ]);
        rows.push(["", ...(showDate ? [""] : []), "Saldo Akhir", "", "", group.saldoAkhir]);
      }
    });
    if (allEntries.length === 0) rows.push(["", ...(showDate ? [""] : []), "Tidak ada data"]);
    else if (groups.length > 1) rows.push(["", ...(showDate ? [""] : []), "TOTAL LAPORAN", flow.totalPemasukan, flow.totalPengeluaran, flow.saldoAkhir]);
    return "sep=;\r\n" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
  }

  if (reportType === "operasional") {
    laporanDipilih.forEach(({ periode: p, laporan }) => {
      rows.push([`LAPORAN: ${laporan.nama}`], ["Periode", namaPeriode(p)], []);
      laporan.kategori.forEach((kategori) => {
        rows.push([`KATEGORI: ${kategori.nama}`]);
        addTxRowsDetail(rows, "Pemasukan", kategori.pemasukan, showDate);
        addTxRowsDetail(rows, "Biaya Operasional", kategori.operasional, showDate);
      });
    });
  } else if (reportType === "perawatan") {
    laporanDipilih.forEach(({ periode: p, laporan }) => {
      rows.push([`LAPORAN: ${laporan.nama}`], ["Periode", namaPeriode(p)]);
      laporan.kategori.forEach((kategori) => {
        rows.push([kategori.nama, hitungKategori(kategori).perawatan]);
      });
      rows.push([]);
    });
    addTxRowsDetail(rows, "Pengeluaran Khusus Perawatan Combi", data.konsolidasi.perawatanCombi, showDate);
  } else {
    return periode ? periodeToCsv(periode, showDate) : "sep=;\r\nCombiLedger - Laporan Periode\r\nPeriode belum dipilih";
  }
  return "sep=;\r\n" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}

const addTxRowsDetail = (rows: (string | number)[][], label: string, txs: Tx[], showDate: boolean) => {
  rows.push([label]);
  rows.push(["No.", ...(showDate ? ["Tanggal"] : []), "Keterangan", "Nominal"]);
  txs.forEach((tx, i) => rows.push([
    i + 1,
    ...(showDate ? [tx.tanggal] : []),
    tx.keterangan,
    tx.nominal,
  ]));
  rows.push(["", ...(showDate ? [""] : []), "Total", txs.reduce((a, tx) => a + tx.nominal, 0)], []);
};

const cell = (v: string | number) => {
  const s = typeof v === "number" ? String(Math.round(v * 100) / 100) : v;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const addTxRows = (rows: (string | number)[][], label: string, txs: Tx[], showDate = true) => {
  rows.push([label], ["Tanggal", "Keterangan", "Nominal"]);
  rows[rows.length - 1] = ["No.", ...(showDate ? ["Tanggal"] : []), "Keterangan", "Nominal"];
  txs.forEach((t, i) => rows.push([i + 1, ...(showDate ? [t.tanggal] : []), t.keterangan, t.nominal]));
  rows.push(["", ...(showDate ? [""] : []), "Total", txs.reduce((a, t) => a + t.nominal, 0)], []);
};

export function konsolidasiToCsv(
  data: LedgerData,
  includeDetails = true,
  showDate = true,
  recapType: ConsolidationRecapType = "operasional",
  format: ReportFormat = "detail",
): string {
  const r = hitungKonsolidasi(data);
  const rows: (string | number)[][] = [
    [`CombiLedger - ${data.konsolidasi.nama.trim() || "Konsolidasi A"}`],
    [recapType === "operasional" ? "REKAP OPERASIONAL" : "REKAP PERAWATAN"],
    ["LAPORAN TERPILIH"],
  ];
  r.per.forEach(({ periode: p, laporan: l }) => rows.push([l.nama, namaPeriode(p)]));
  rows.push([]);
  if (includeDetails) {
    r.per.forEach(({ periode: p, laporan: l, hasil: h }) => {
      rows.push([`LAPORAN: ${l.nama}`], ["Periode", namaPeriode(p)], []);
      h.kategori.forEach(({ kategori: k, hasil: kh }) => {
        rows.push([`KATEGORI: ${k.nama}`], ["Persentase Helper (%)", k.persenHelper], ["Persentase Perawatan (%)", k.persenPerawatan], []);
        addTxRows(rows, "Pemasukan", k.pemasukan, showDate);
        addTxRows(rows, "Biaya Operasional Kategori", k.operasional, showDate);
        rows.push(["Rekap " + k.nama], ["Gross", kh.gross], ["Biaya Operasional Kategori", kh.operasional], ["Helper", kh.helper],
          ["After", kh.after], ["Perawatan", kh.perawatan], ["Saldo Akhir Kategori", kh.saldoAkhir], []);
      });
      rows.push(["Rekap " + l.nama], ["Gross", h.gross], ["Biaya Operasional Kategori", h.operasional], ["Helper", h.helper],
        ["After", h.after], ["Perawatan", h.perawatan], ["Saldo Akhir Laporan", h.saldoAkhir], []);
    });
  }
  if (format === "kas") {
    const flow = hitungKonsolidasiArusKas(data, recapType);
    rows.push(["No.", ...(showDate ? ["Tanggal"] : []), "Keterangan", "Pemasukan", "Pengeluaran", "Saldo"]);
    if (flow.saldoAwal !== 0) rows.push(["", ...(showDate ? [""] : []), flow.labelSaldoAwal, "", "", flow.saldoAwal]);
    let kelompok = "";
    flow.rows.forEach((entry) => {
      if (entry.kelompok !== kelompok) {
        rows.push(["", ...(showDate ? [""] : []), entry.kelompok]);
        kelompok = entry.kelompok;
      }
      rows.push([
        entry.nomor,
        ...(showDate ? [entry.tanggal ? new Date(entry.tanggal).toLocaleDateString("id-ID") : ""] : []),
        entry.keterangan,
        entry.pemasukan || "",
        entry.pengeluaran || "",
        "",
      ]);
    });
    rows.push(
      [],
      ["", ...(showDate ? [""] : []), "Jumlah", flow.totalPemasukan || "", flow.totalPengeluaran || "", flow.saldoPerubahan || ""],
      ["", ...(showDate ? [""] : []), "Saldo Akhir", "", "", flow.saldoAkhir],
    );
    return "sep=;\r\n" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
  }
  if (recapType === "operasional") {
    rows.push(["REKAP SALDO UMUM"]);
    r.rincianSaldoLaporanPeriode.forEach(({ periode: p, laporan, kategori, nominal }) =>
      rows.push([`Saldo ${laporan.nama} - ${kategori.nama} - ${namaPeriode(p)}`, nominal]));
    rows.push([r.sumberSaldoAwal === "master" ? "Saldo Awal" : "Saldo Tahun Lalu", r.saldoTahunLalu],
      ["Sumber Saldo Tahun Lalu", r.sumberSaldoAwal === "master" ? "Saldo Awal Dashboard"
        : r.sumberSaldoAwal === "otomatis" && r.periodeSebelumnya ? `Otomatis dari ${namaPeriode(r.periodeSebelumnya)}` : "Manual"],
      ["Saldo Laporan Terpilih", r.saldoLaporanPeriode],
      ["Pemasukan Lainnya Konsolidasi", r.totalPemasukanLainnya], []);
    addTxRows(rows, "PEMASUKAN LAINNYA KONSOLIDASI", data.konsolidasi.pemasukanLainnya ?? [], showDate);
    addTxRows(rows, "BIAYA OPERASIONAL KONSOLIDASI", data.konsolidasi.biayaOperasional, showDate);
    rows.push(["Saldo Akhir Umum", r.saldoAkhir]);
  } else {
    rows.push(["REKAP KHUSUS PERAWATAN COMBI"]);
    r.rincianPerawatan.forEach(({ periode: p, laporan, kategori, nominal }) =>
      rows.push([`${laporan.nama} - ${kategori.nama} - ${namaPeriode(p)}`, nominal]));
    if (r.saldoAwalPerawatan !== 0) rows.push(["Saldo Awal Perawatan", r.saldoAwalPerawatan]);
    rows.push(["Total Dana Perawatan", r.totalPerawatanCombi], []);
    addTxRows(rows, "PENGELUARAN KHUSUS PERAWATAN COMBI", data.konsolidasi.perawatanCombi, showDate);
    rows.push(["Saldo Akhir Khusus Perawatan", r.saldoAkhirPerawatan]);
  }
  return "sep=;\r\n" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}

// Retained for saved-period exports and backwards compatibility.
export function periodeToCsv(p: Periode, showDate = true): string {
  const r = hitungPeriode(p);
  const rows: (string | number)[][] = [["CombiLedger - Laporan Keuangan"], ["Periode", namaPeriode(p)], []];
  r.per.forEach(({ laporan: l, hasil: h }) => {
    rows.push([`LAPORAN: ${l.nama}`], []);
    h.kategori.forEach(({ kategori: k, hasil: kh }) => {
      rows.push([`KATEGORI: ${k.nama}`], ["Persentase Helper (%)", k.persenHelper], ["Persentase Perawatan (%)", k.persenPerawatan], []);
      addTxRows(rows, "Pemasukan", k.pemasukan, showDate);
      addTxRows(rows, "Biaya Operasional", k.operasional, showDate);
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

export function denganIdentitasCsv(csv: string, identitas: { nama: string; instansi: string; catatan: string | null; waktu: string }): string {
  const rows: (string | number)[][] = [[], ["Diunduh oleh", identitas.nama], ["Asal instansi", identitas.instansi], ["Waktu export", identitas.waktu]];
  if (identitas.catatan) rows.push(["Catatan", identitas.catatan]);
  return csv + "\r\n" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
}
