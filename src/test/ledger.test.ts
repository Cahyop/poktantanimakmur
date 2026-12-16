import { describe, expect, it } from "vitest";
import { hitungKategori, hitungKonsolidasi, hitungKonsolidasiArusKas, hitungKonsolidasiKartu, hitungLaporan, hitungPeriode, hitungSaldoBerjalan, kategoriAwal, migrasiData, type Kategori, type Laporan, type LedgerData, type Periode } from "@/lib/ledger";

const tx = (n: number) => ({ id: String(n), tanggal: "2026-03-01", keterangan: "x", nominal: n });
const kat = (p: number[], o: number[], h: number, r: number): Kategori => ({
  id: "a", nama: "A", persenHelper: h, persenPerawatan: r, pemasukan: p.map(tx), operasional: o.map(tx),
});

const lap = (p: number[], o: number[], h: number, r: number): Laporan => ({ id: "l", nama: "Laporan", kategori: [kat(p, o, h, r)] });

describe("perhitungan", () => {
  it("helper dari gross, perawatan dari after", () => {
    const h = hitungKategori(kat([1000000], [200000], 10, 20));
    expect(h.helper).toBe(100000);
    expect(h.after).toBe(700000);
    expect(h.perawatan).toBe(140000);
    expect(h.saldoAkhir).toBe(560000);
  });
  it("after boleh negatif", () => {
    expect(hitungKategori(kat([100], [500], 10, 10)).after).toBe(-410);
  });
  it("konsolidasi dan pengeluaran gabungan", () => {
    const r = hitungPeriode({
      id: "p", bulan: 3, tahun: 2026,
      laporan: [lap([1000000], [200000], 10, 20), lap([500000], [0], 0, 0)],
      pengeluaranGabungan: [tx(60000)],
    });
    expect(r.saldoGabungan).toBe(1060000);
    expect(r.saldoAkhirKeseluruhan).toBe(1000000);
  });
  it("menghitung setiap kategori dengan persentase masing-masing sebelum menjumlahkan laporan", () => {
    const laporan: Laporan = { id: "l", nama: "Maret", kategori: [
      kat([1000000], [200000], 20, 30),
      { ...kat([500000], [100000], 10, 20), id: "b" },
    ] };
    const h = hitungLaporan(laporan);
    expect(h.kategori[0]?.hasil).toMatchObject({ helper: 200000, after: 600000, perawatan: 180000, saldoAkhir: 420000 });
    expect(h.kategori[1]?.hasil).toMatchObject({ helper: 50000, after: 350000, perawatan: 70000, saldoAkhir: 280000 });
    expect(h).toMatchObject({ gross: 1500000, operasional: 300000, helper: 250000, after: 950000, perawatan: 250000, saldoAkhir: 700000 });
    expect(hitungPeriode({ id: "p", bulan: 3, tahun: 2026, laporan: [laporan], pengeluaranGabungan: [tx(60000)] }).saldoAkhirKeseluruhan).toBe(640000);
  });
  it("perubahan transaksi satu kategori tidak mengubah perhitungan kategori lain", () => {
    const a = kat([1000000], [200000], 20, 30);
    const b = { ...kat([500000], [100000], 10, 20), id: "b" };
    const before = hitungLaporan({ id: "l", nama: "L", kategori: [a, b] });
    const after = hitungLaporan({ id: "l", nama: "L", kategori: [{ ...a, pemasukan: [tx(2000000)] }, b] });
    expect(after.kategori[1]?.hasil).toEqual(before.kategori[1]?.hasil);
    expect(after.saldoAkhir).not.toBe(before.saldoAkhir);
  });
  it("mempertahankan transaksi dan persentase data lama tanpa menggandakan saldo", () => {
    const lama = { periode: [{ id: "p", bulan: 3, tahun: 2026, laporan: [kat([1000000], [200000], 20, 30)], pengeluaranGabungan: [tx(10000)] }], selectedId: "p" };
    const data = migrasiData(lama as unknown as LedgerData);
    const p = data.periode[0]!;
    const l = p.laporan[0]!;
    expect(l.kategori).toHaveLength(2);
    expect(l.kategori[0]).toMatchObject({ pemasukan: lama.periode[0]!.laporan[0]!.pemasukan, operasional: lama.periode[0]!.laporan[0]!.operasional, persenHelper: 20, persenPerawatan: 30 });
    expect(l.kategori[1]?.pemasukan).toEqual([]);
    expect(hitungPeriode(p).saldoAkhirKeseluruhan).toBe(410000);
    expect(data.konsolidasi.pemasukanLainnya).toEqual([]);
    expect(migrasiData(data)).toEqual(data);
  });
  it("kategori laporan baru kosong tanpa nominal contoh", () => {
    const kategori = kategoriAwal();
    expect(kategori).toHaveLength(2);
    kategori.forEach((k) => expect(hitungKategori(k)).toEqual({ gross: 0, operasional: 0, helper: 0, after: 0, perawatan: 0, saldoAkhir: 0 }));
  });
});

describe("konsolidasi lintas periode", () => {
  const periode = (id: string, bulan: number, laporanId: string, pengeluaranGabungan: number[] = []): Periode => ({
    id, bulan, tahun: 2026, pengeluaranGabungan: pengeluaranGabungan.map(tx),
    laporan: [{ ...lap([1000000], bulan === 3 ? [200000] : [0], bulan === 3 ? 10 : 0, 20), id: laporanId }],
  });

  describe("saldo berjalan", () => {
    it("mengakumulasi saldo awal dan seluruh periode serta menghitung transaksi kartu duplikat sekali", () => {
      const biayaBersama = tx(50_000);
      const pemasukanBersama = tx(40_000);
      const perawatanBersama = tx(30_000);
      const data: LedgerData = {
        periode: [
          {
            id: "p-maret",
            bulan: 3,
            tahun: 2026,
            laporan: [lap([1_000_000], [200_000], 10, 20)],
            pengeluaranGabungan: [],
          },
          {
            id: "p-juli",
            bulan: 7,
            tahun: 2026,
            laporan: [lap([500_000], [], 0, 20)],
            pengeluaranGabungan: [],
          },
        ],
        selectedId: "p-maret",
        saldoAwal: { operasional: 25_000, perawatan: 5_000 },
        konsolidasi: {
          id: "aktif",
          nama: "Konsolidasi B",
          laporanTerpilih: [],
          saldoTahunLaluManual: 0,
          biayaOperasional: [biayaBersama, tx(10_000)],
          pemasukanLainnya: [pemasukanBersama, tx(10_000)],
          perawatanCombi: [perawatanBersama, tx(5_000)],
          kartu: [
            {
              id: "sebelumnya",
              nama: "Konsolidasi A",
              laporanTerpilih: [],
              saldoTahunLaluManual: 0,
              biayaOperasional: [biayaBersama],
              pemasukanLainnya: [pemasukanBersama],
              perawatanCombi: [perawatanBersama],
            },
            {
              id: "aktif",
              nama: "Konsolidasi B",
              laporanTerpilih: [],
              saldoTahunLaluManual: 0,
              biayaOperasional: [biayaBersama, tx(10_000)],
              pemasukanLainnya: [pemasukanBersama, tx(10_000)],
              perawatanCombi: [perawatanBersama, tx(5_000)],
            },
          ],
        },
      };

      expect(hitungSaldoBerjalan(data)).toMatchObject({
        totalSaldoLaporan: 960_000,
        totalDanaPerawatan: 240_000,
        totalBiayaOperasional: 60_000,
        totalPemasukanLainnya: 50_000,
        totalPengeluaranPerawatan: 35_000,
        saldoOperasional: 975_000,
        saldoPerawatan: 210_000,
      });
    });

    it("memakai saldo awal Dashboard saat sumber saldo kartu konsolidasi adalah master", () => {
      const data: LedgerData = {
        periode: [{
          id: "periode",
          bulan: 3,
          tahun: 2026,
          laporan: [lap([1_000_000], [200_000], 10, 20)],
          pengeluaranGabungan: [],
        }],
        selectedId: "periode",
        saldoAwal: { operasional: 250_000, perawatan: 50_000 },
        konsolidasi: {
          id: "aktif",
          nama: "Konsolidasi A",
          laporanTerpilih: ["l"],
          saldoTahunLaluManual: 0,
          sumberSaldoAwal: "master",
          biayaOperasional: [tx(5_000)],
          pemasukanLainnya: [tx(40_000)],
          perawatanCombi: [],
          kartu: [],
        },
      };

      expect(hitungKonsolidasi(data)).toMatchObject({
        saldoTahunLalu: 250_000,
        saldoAwalPerawatan: 50_000,
        totalPemasukanLainnya: 40_000,
        saldoAkhir: 845_000,
        saldoAkhirPerawatan: 190_000,
      });
      expect(hitungKonsolidasiArusKas(data, "operasional")).toMatchObject({
        saldoAwal: 250_000,
        saldoAkhir: 845_000,
      });
      expect(hitungKonsolidasiArusKas(data, "perawatan")).toMatchObject({
        saldoAwal: 50_000,
        saldoAkhir: 190_000,
      });
    });
  });
  const data = (laporanTerpilih: string[]): LedgerData => {
    const kartu = {
      id: "kartu-aktif",
      nama: "Konsolidasi A",
      laporanTerpilih,
      saldoTahunLaluManual: 100000,
      biayaOperasional: [],
      perawatanCombi: [],
    };
    return {
      periode: [periode("p-maret", 3, "maret", [60000]), periode("p-juli", 7, "juli")],
      selectedId: "p-maret",
      konsolidasi: { ...kartu, kartu: [kartu] },
    };
  };

  it("hanya menjumlahkan laporan yang dipilih dari periode berbeda", () => {
    const r = hitungKonsolidasi(data(["juli"]));
    expect(r.per.map((x) => x.laporan.id)).toEqual(["juli"]);
    expect(r.saldoLaporanPeriode).toBe(800000);
    expect(r.totalPerawatanCombi).toBe(200000);
  });

  it("merinci saldo laporan konsolidasi menurut kategori", () => {
    const d = data(["maret"]);
    d.periode[0]!.laporan[0]!.kategori = [
      { ...kat([1000000], [200000], 10, 20), id: "dalam", nama: "Dalam Desa" },
      { ...kat([500000], [], 0, 0), id: "luar", nama: "Luar Desa" },
    ];
    const r = hitungKonsolidasi(d);
    expect(r.rincianSaldoLaporanPeriode.map(({ kategori, nominal }) => [kategori.nama, nominal])).toEqual([
      ["Dalam Desa", 560000],
      ["Luar Desa", 500000],
    ]);
    expect(r.rincianSaldoLaporanPeriode.reduce((total, item) => total + item.nominal, 0)).toBe(r.saldoLaporanPeriode);
  });

  it("saldo akhir umum menambah pemasukan lainnya dan mengurangi Biaya Operasional", () => {
    const d = data(["maret", "juli"]);
    d.konsolidasi.biayaOperasional = [tx(60000)];
    d.konsolidasi.pemasukanLainnya = [tx(40000)];
    const r = hitungKonsolidasi(d);
    expect(r.saldoTahunLalu).toBe(100000);
    expect(r.saldoLaporanPeriode).toBe(1360000);
    expect(r.totalPemasukanLainnya).toBe(40000);
    expect(r.saldoAkhir).toBe(1440000);
  });

  it("saldo Khusus Perawatan berasal dari Perawatan kategori terpilih dikurangi pengeluarannya", () => {
    const d = data(["maret", "juli"]);
    d.konsolidasi.perawatanCombi = [tx(40000)];
    const r = hitungKonsolidasi(d);
    expect(r.rincianPerawatan.map((x) => x.nominal)).toEqual([140000, 200000]);
    expect(r.totalPerawatanCombi).toBe(340000);
    expect(r.saldoAkhirPerawatan).toBe(300000);
  });

  it("saldo awal Perawatan memakai sisa saldo dari kartu konsolidasi sebelumnya", () => {
    const d = data(["juli"]);
    const kartuSebelumnya = {
      id: "kartu-maret",
      nama: "Laporan Maret",
      laporanTerpilih: ["maret"],
      saldoTahunLaluManual: 0,
      biayaOperasional: [],
      perawatanCombi: [tx(40000)],
    };
    d.konsolidasi.kartu = [kartuSebelumnya, d.konsolidasi];

    const r = hitungKonsolidasi(d);
    expect(r.saldoAwalPerawatan).toBe(100000);
    expect(r.saldoAkhirPerawatan).toBe(300000);
  });

  it("menghitung saldo berdasarkan kartu tertentu tanpa menjumlahkan kartu-kartu lain", () => {
    const d = data(["maret"]);
    const kartuMaret = {
      ...d.konsolidasi,
      id: "kartu-maret",
      laporanTerpilih: ["maret"],
      perawatanCombi: [tx(40000)],
    };
    const kartuJuli = {
      ...d.konsolidasi,
      id: "kartu-juli",
      laporanTerpilih: ["juli"],
      perawatanCombi: [],
    };
    d.konsolidasi = { ...kartuMaret, kartu: [kartuMaret, kartuJuli] };

    expect(hitungKonsolidasiKartu(d, "kartu-maret").saldoAkhirPerawatan).toBe(100000);
    expect(hitungKonsolidasiKartu(d, "kartu-juli")).toMatchObject({
      saldoAwalPerawatan: 100000,
      saldoAkhirPerawatan: 300000,
    });
    expect(() => hitungKonsolidasiKartu(d, "tidak-ada")).toThrow("tidak ditemukan");
  });

  it("arus kas konsolidasi memakai saldo awal dan berakhir sama dengan saldo rekap", () => {
    const d = data(["maret"]);
    d.konsolidasi.biayaOperasional = [tx(60000)];
    d.konsolidasi.pemasukanLainnya = [tx(40000)];
    d.konsolidasi.perawatanCombi = [tx(40000)];

    const operasional = hitungKonsolidasiArusKas(d, "operasional");
    const perawatan = hitungKonsolidasiArusKas(d, "perawatan");
    expect(operasional.saldoAwal).toBe(100000);
    expect(operasional.saldoAkhir).toBe(hitungKonsolidasi(d).saldoAkhir);
    expect(operasional.rows).toContainEqual(expect.objectContaining({
      kelompok: "Pemasukan Lainnya Konsolidasi",
      pemasukan: 40000,
      pengeluaran: 0,
    }));
    expect(perawatan.saldoAwal).toBe(0);
    expect(perawatan.saldoAkhir).toBe(hitungKonsolidasi(d).saldoAkhirPerawatan);
  });

  it("saldo tahun lalu otomatis memakai saldo akhir periode tepat sebelum pilihan paling awal", () => {
    const r = hitungKonsolidasi(data(["juli"]));
    expect(r.periodeSebelumnya?.id).toBe("p-maret");
    expect(r.saldoTahunLaluOtomatis).toBe(500000);
    expect(r.saldoTahunLalu).toBe(500000);
    expect(r.saldoAkhir).toBe(1300000);
  });

  it("saldo tahun lalu memakai isian manual bila tidak ada periode sebelumnya", () => {
    const r = hitungKonsolidasi(data(["maret"]));
    expect(r.saldoTahunLaluOtomatis).toBeNull();
    expect(r.saldoTahunLalu).toBe(100000);
  });

  it("migrasi mempertahankan pengeluaran lama sebagai Biaya Operasional konsolidasi", () => {
    const lama = { periode: [{ id: "p", bulan: 3, tahun: 2026, laporan: [kat([1000000], [200000], 20, 30)], pengeluaranGabungan: [tx(10000)] }], selectedId: "p" };
    const migrated = migrasiData(lama as unknown as LedgerData);
    expect(migrated.konsolidasi.laporanTerpilih).toEqual(["a"]);
    expect(migrated.konsolidasi.nama).toBe("Konsolidasi A");
    expect(migrated.konsolidasi.biayaOperasional).toEqual(lama.periode[0]!.pengeluaranGabungan);
    expect(migrated.konsolidasi.perawatanCombi).toEqual([]);
    expect(migrated.konsolidasi.kartu).toHaveLength(1);
    expect(migrated.konsolidasi.kartu[0]?.id).toBe(migrated.konsolidasi.id);
  });
});
