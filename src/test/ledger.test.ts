import { describe, expect, it } from "vitest";
import { hitungLaporan, hitungPeriode, type Laporan } from "@/lib/ledger";

const tx = (n: number) => ({ id: String(n), tanggal: "2026-03-01", keterangan: "x", nominal: n });
const lap = (p: number[], o: number[], h: number, r: number): Laporan => ({
  id: "a", nama: "A", persenHelper: h, persenPerawatan: r, pemasukan: p.map(tx), operasional: o.map(tx),
});

describe("perhitungan", () => {
  it("helper dari gross, perawatan dari after", () => {
    const h = hitungLaporan(lap([1000000], [200000], 10, 20));
    expect(h.helper).toBe(100000);
    expect(h.after).toBe(700000);
    expect(h.perawatan).toBe(140000);
    expect(h.saldoAkhir).toBe(560000);
  });
  it("after boleh negatif", () => {
    expect(hitungLaporan(lap([100], [500], 10, 10)).after).toBe(-410);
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
});
