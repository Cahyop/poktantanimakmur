import { describe, expect, it } from "vitest";
import { konsolidasiToCsv, reportCashGroups, reportToCsv } from "@/lib/csv";
import { denganKartuKonsolidasi, type LedgerData, type Tx } from "@/lib/ledger";

const kartuAwal = {
  id: "kartu-awal",
  nama: "Konsolidasi A",
  laporanTerpilih: [],
  saldoTahunLaluManual: 0,
  biayaOperasional: [] as Tx[],
  perawatanCombi: [] as Tx[],
};

const data: LedgerData = {
  periode: [{
    id: "periode",
    bulan: 3,
    tahun: 2026,
    pengeluaranGabungan: [],
    laporan: [{
      id: "laporan",
      nama: "Hasil Combi MT1",
      kategori: [{
        id: "desa",
        nama: "Dalam Desa",
        persenHelper: 10,
        persenPerawatan: 20,
        pemasukan: [{ id: "pemasukan", tanggal: "2026-03-01", keterangan: "Sawah Talang", nominal: 100_000 }],
        operasional: [{ id: "operasional", tanggal: "2026-03-02", keterangan: "Solar", nominal: 20_000 }],
      }],
    }],
  }],
  selectedId: "periode",
  konsolidasi: { ...kartuAwal, kartu: [kartuAwal] },
};

describe("format kas", () => {
  it("mengelompokkan transaksi dan meletakkan Helper serta Perawatan di akhir grup", () => {
    const groups = reportCashGroups(data, data.periode[0]!, "periode");
    expect(groups[0]?.nama).toBe("Hasil Combi MT1 — Dalam Desa");
    expect(groups[0]?.entries.map((entry) => entry.keterangan)).toEqual([
      "Sawah Talang",
      "Solar",
      "Helper (10%)",
      "Perawatan (20% × Rp 70.000)",
    ]);
    expect(groups[0]?.entries[2]).toMatchObject({ pemasukan: 0, pengeluaran: 10_000 });
    expect(groups[0]?.entries[3]).toMatchObject({ pemasukan: 0, pengeluaran: 14_000 });
    expect(groups[0]?.subtotal).toEqual({ pemasukan: 100_000, pengeluaran: 30_000, saldo: 70_000 });
    expect(groups[0]?.saldoAkhir).toBe(56_000);
  });

  it("tidak menyertakan Perawatan dalam laporan operasional dan mengeluarkan judul grup terpisah di CSV", () => {
    const groups = reportCashGroups(data, null, "operasional", ["laporan"]);
    expect(groups[0]?.entries.map((entry) => entry.keterangan)).toEqual([
      "Sawah Talang",
      "Solar",
      "Helper (10%)",
    ]);

    const operationalCsv = reportToCsv(data, null, "operasional", "kas", false, ["laporan"]);
    expect(operationalCsv).toContain("Pemasukan;Pengeluaran;Saldo");
    expect(operationalCsv).toContain("Sawah Talang;100000;0;");
    expect(operationalCsv).toContain("Solar;0;20000;");
    expect(operationalCsv).not.toContain("Perawatan (20%");

    const csv = reportToCsv(data, data.periode[0]!, "periode", "kas", false);
    expect(csv).toContain("Hasil Combi MT1 — Dalam Desa");
    expect(csv).toContain(";Sawah Talang;100000;0;");
    expect(csv).not.toContain("Hasil Combi MT1 — Dalam Desa — Sawah Talang");
  });

  it("menyajikan dana dan pengeluaran Perawatan dalam format Kas", () => {
    const dataPerawatan: LedgerData = {
      ...data,
      konsolidasi: {
        ...data.konsolidasi,
        perawatanCombi: [{ id: "servis", tanggal: "2026-03-10", keterangan: "Servis Combi", nominal: 5_000 }],
      },
    };

    const groups = reportCashGroups(dataPerawatan, null, "perawatan", ["laporan"]);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.entries[0]).toMatchObject({ pemasukan: 14_000, pengeluaran: 0, jenis: "dana-perawatan" });
    expect(groups[1]?.entries[0]).toMatchObject({ pemasukan: 0, pengeluaran: 5_000, jenis: "transaksi" });

    const csv = reportToCsv(dataPerawatan, null, "perawatan", "kas", false, ["laporan"]);
    expect(csv).toContain("Hasil Combi MT1 — Dalam Desa · Maret 2026");
    expect(csv).toContain("Perawatan (20% × Rp 70.000);14000;0;");
    expect(csv).toContain("Servis Combi;0;5000;");
    expect(csv).not.toContain("Sawah Talang");
  });

  it("mengambil laporan Operasional lintas periode sesuai pilihan, tanpa bergantung periode aktif", () => {
    const periodeMenyusul = {
      ...data.periode[0]!,
      id: "periode-april",
      bulan: 4,
      laporan: [{
        ...data.periode[0]!.laporan[0]!,
        id: "laporan-april",
        nama: "Hasil Combi MT2",
        kategori: [{
          ...data.periode[0]!.laporan[0]!.kategori[0]!,
          id: "desa-april",
          pemasukan: [{ id: "pemasukan-april", tanggal: "2026-04-01", keterangan: "Sawah April", nominal: 200_000 }],
        }],
      }],
    };
    const dataLintasPeriode: LedgerData = { ...data, periode: [...data.periode, periodeMenyusul] };

    const groups = reportCashGroups(dataLintasPeriode, null, "operasional", ["laporan-april"]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.nama).toContain("Hasil Combi MT2 — Dalam Desa · April 2026");

    const csv = reportToCsv(dataLintasPeriode, null, "operasional", "kas", false, ["laporan-april"]);
    expect(csv).toContain("Sawah April");
    expect(csv).not.toContain("Sawah Talang");

    const detailCsv = reportToCsv(dataLintasPeriode, null, "operasional", "detail", false, ["laporan-april"]);
    expect(detailCsv).toContain("LAPORAN: Hasil Combi MT2");
    expect(detailCsv).toContain("April 2026");
    expect(detailCsv).not.toContain("Sawah Talang");
  });

  it("mengulang nomor transaksi dari satu pada setiap grup", () => {
    const dataDuaGrup: LedgerData = {
      ...data,
      periode: data.periode.map((periode) => ({
        ...periode,
        laporan: periode.laporan.map((laporan) => ({
          ...laporan,
          kategori: [
            ...laporan.kategori,
            {
              id: "luar",
              nama: "Luar Desa",
              persenHelper: 0,
              persenPerawatan: 0,
              pemasukan: [{ id: "pemasukan-luar", tanggal: "2026-03-03", keterangan: "Luar Sawah", nominal: 50_000 }],
              operasional: [],
            },
          ],
        })),
      })),
    };

    const csv = reportToCsv(dataDuaGrup, dataDuaGrup.periode[0]!, "periode", "kas", false);
    expect(csv).toContain("1;Sawah Talang;100000;0;");
    expect(csv).toContain("1;Luar Sawah;50000;0;");
  });

  it("mengekspor rekap konsolidasi memakai nama dan pilihan laporan dari menu Konsolidasi", () => {
    const dataKonsolidasi: LedgerData = {
      ...data,
      konsolidasi: {
        ...data.konsolidasi,
        nama: "Rekap MT1",
        laporanTerpilih: ["laporan"],
        biayaOperasional: [{ id: "biaya", tanggal: "2026-03-10", keterangan: "Administrasi", nominal: 5_000 }],
        pemasukanLainnya: [{ id: "iuran", tanggal: "2026-03-09", keterangan: "Iuran tambahan", nominal: 25_000 }],
      },
    };

    const csvOperasional = konsolidasiToCsv(dataKonsolidasi, false, false, "operasional");
    expect(csvOperasional).toContain("CombiLedger - Rekap MT1");
    expect(csvOperasional).toContain("Hasil Combi MT1;Maret 2026");
    expect(csvOperasional).toContain("Saldo Hasil Combi MT1 - Dalam Desa - Maret 2026;56000");
    expect(csvOperasional).toContain("Pemasukan Lainnya Konsolidasi;25000");
    expect(csvOperasional).toContain("Iuran tambahan");
    expect(csvOperasional).toContain("Saldo Akhir Umum;76000");
    expect(csvOperasional).toContain("Saldo Akhir Umum");
    expect(csvOperasional).toContain("Administrasi");
    expect(csvOperasional).not.toContain("Dana Perawatan");
    expect(csvOperasional).not.toContain("PENGELUARAN KHUSUS PERAWATAN");
    expect(csvOperasional).not.toContain("LAPORAN: Hasil Combi MT1");

    const csvKasOperasional = konsolidasiToCsv(dataKonsolidasi, false, false, "operasional", "kas");
    expect(csvKasOperasional).toContain("No.;Keterangan;Pemasukan;Pengeluaran;Saldo");
    expect(csvKasOperasional).not.toContain("Saldo Tahun Lalu");
    expect(csvKasOperasional).toContain(";Hasil Combi MT1 — Maret 2026");
    expect(csvKasOperasional).toContain("1;Dalam Desa;56000;;");
    expect(csvKasOperasional).toContain(";Pemasukan Lainnya Konsolidasi");
    expect(csvKasOperasional).toContain("1;Iuran tambahan;25000;;");
    expect(csvKasOperasional).not.toContain("1;Dalam Desa;56000;;56000");
    expect(csvKasOperasional).toContain("1;Administrasi;;5000;");
    expect(csvKasOperasional).toContain(";Jumlah;81000;5000;76000");
    expect(csvKasOperasional).toContain(";Saldo Akhir;;;76000");

    const dataDenganKategoriNol: LedgerData = {
      ...dataKonsolidasi,
      periode: dataKonsolidasi.periode.map((p) => ({
        ...p,
        laporan: p.laporan.map((l) => ({
          ...l,
          kategori: [
            ...l.kategori,
            { ...l.kategori[0]!, id: "luar-desa", nama: "Luar Desa", pemasukan: [], operasional: [] },
          ],
        })),
      })),
    };
    const csvTanpaNominalNol = konsolidasiToCsv(dataDenganKategoriNol, false, false, "operasional", "kas");
    expect(csvTanpaNominalNol).not.toContain("Luar Desa");
    expect(csvTanpaNominalNol).not.toContain("Saldo Tahun Lalu");

    const csvPerawatan = konsolidasiToCsv(dataKonsolidasi, false, false, "perawatan");
    expect(csvPerawatan).toContain("REKAP PERAWATAN");
    expect(csvPerawatan).toContain("Total Dana Perawatan");
    expect(csvPerawatan).toContain("PENGELUARAN KHUSUS PERAWATAN COMBI");
    expect(csvPerawatan).not.toContain("Saldo Akhir Umum");
    expect(csvPerawatan).not.toContain("Saldo Awal Perawatan");
    expect(csvPerawatan).not.toContain("BIAYA OPERASIONAL KONSOLIDASI");

    const csvKasPerawatan = konsolidasiToCsv(dataKonsolidasi, false, false, "perawatan", "kas");
    expect(csvKasPerawatan).not.toContain("Saldo Awal");
    expect(csvKasPerawatan).toContain(";Hasil Combi MT1 — Maret 2026");
    expect(csvKasPerawatan).toContain("1;Dalam Desa;14000;;");
    expect(csvKasPerawatan).not.toContain("1;Dalam Desa;14000;;14000");
    expect(csvKasPerawatan).toContain(";Jumlah;14000;;14000");
    expect(csvKasPerawatan).toContain(";Saldo Akhir;;;14000");
    expect(csvKasPerawatan).not.toContain("Administrasi");

    const kartuAktif = { ...dataKonsolidasi.konsolidasi, id: "aktif" };
    const dataDenganSaldoAwal: LedgerData = {
      ...dataKonsolidasi,
      konsolidasi: {
        ...kartuAktif,
        kartu: [
          { ...kartuAktif, id: "sebelumnya", perawatanCombi: [] },
          kartuAktif,
        ],
      },
    };
    const csvPerawatanDenganSaldoAwal = konsolidasiToCsv(dataDenganSaldoAwal, false, false, "perawatan");
    expect(csvPerawatanDenganSaldoAwal).toContain("Saldo Awal Perawatan;14000");
    expect(csvPerawatanDenganSaldoAwal).toContain("Saldo Akhir Khusus Perawatan;28000");
  });

  it("mengekspor saldo awal Dashboard pada rekap operasional dan perawatan", () => {
    const dataDenganSaldoAwal: LedgerData = {
      ...data,
      periode: data.periode.map((periode) => ({
        ...periode,
        laporan: periode.laporan.map((laporan) => ({
          ...laporan,
          kategori: laporan.kategori.map((kategori) => ({
            ...kategori,
            pemasukan: kategori.pemasukan.map((tx) => ({ ...tx, nominal: 1_000_000 })),
            operasional: kategori.operasional.map((tx) => ({ ...tx, nominal: 200_000 })),
          })),
        })),
      })),
      saldoAwal: { operasional: 250_000, perawatan: 50_000 },
      konsolidasi: {
        ...data.konsolidasi,
        laporanTerpilih: ["laporan"],
        sumberSaldoAwal: "master",
        biayaOperasional: [{ id: "biaya", tanggal: "2026-03-10", keterangan: "Administrasi", nominal: 5_000 }],
      },
    };

    const operasionalDetail = konsolidasiToCsv(dataDenganSaldoAwal, false, false, "operasional");
    expect(operasionalDetail).toContain("Saldo Awal;250000");
    expect(operasionalDetail).toContain("Sumber Saldo Tahun Lalu;Saldo Awal Dashboard");
    expect(operasionalDetail).toContain("Saldo Akhir Umum;805000");

    const operasionalKas = konsolidasiToCsv(dataDenganSaldoAwal, false, false, "operasional", "kas");
    expect(operasionalKas).toContain(";Saldo Awal;;;250000");
    expect(operasionalKas).toContain(";Saldo Akhir;;;805000");

    const perawatanDetail = konsolidasiToCsv(dataDenganSaldoAwal, false, false, "perawatan");
    expect(perawatanDetail).toContain("Saldo Awal Perawatan;50000");
    expect(perawatanDetail).toContain("Saldo Akhir Khusus Perawatan;190000");

    const perawatanKas = konsolidasiToCsv(dataDenganSaldoAwal, false, false, "perawatan", "kas");
    expect(perawatanKas).toContain(";Saldo Awal;;;50000");
    expect(perawatanKas).toContain(";Saldo Akhir;;;190000");
  });

  it("membuat export dari kartu yang dipilih tanpa mengganti kartu aktif", () => {
    const kartuPertama = {
      ...kartuAwal,
      id: "kartu-pertama",
      nama: "Rekap Pertama",
      laporanTerpilih: ["laporan"],
      biayaOperasional: [{ id: "biaya-pertama", tanggal: "2026-03-10", keterangan: "Biaya kartu pertama", nominal: 2_000 }],
    };
    const kartuKedua = {
      ...kartuAwal,
      id: "kartu-kedua",
      nama: "Rekap Kedua",
      laporanTerpilih: ["laporan"],
      biayaOperasional: [{ id: "biaya-kedua", tanggal: "2026-03-11", keterangan: "Biaya kartu kedua", nominal: 5_000 }],
    };
    const dataMultiKartu: LedgerData = {
      ...data,
      konsolidasi: { ...kartuKedua, kartu: [kartuPertama, kartuKedua] },
    };

    const dataExport = denganKartuKonsolidasi(dataMultiKartu, kartuPertama.id);
    const csv = konsolidasiToCsv(dataExport, false, false, "operasional");

    expect(dataMultiKartu.konsolidasi.id).toBe(kartuKedua.id);
    expect(csv).toContain("CombiLedger - Rekap Pertama");
    expect(csv).toContain("Biaya kartu pertama");
    expect(csv).not.toContain("Biaya kartu kedua");
  });
});
