import { describe, expect, it } from "vitest";
import { hitungKategori, hitungLaporan, hitungPeriode, kategoriAwal, migrasiData, type Kategori, type Laporan, type LedgerData } from "@/lib/ledger";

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
    expect(migrasiData(data)).toEqual(data);
  });
  it("kategori laporan baru kosong tanpa nominal contoh", () => {
    const kategori = kategoriAwal();
    expect(kategori).toHaveLength(2);
    kategori.forEach((k) => expect(hitungKategori(k)).toEqual({ gross: 0, operasional: 0, helper: 0, after: 0, perawatan: 0, saldoAkhir: 0 }));
  });
});
