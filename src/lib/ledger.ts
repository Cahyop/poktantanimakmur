export type Tx = { id: string; tanggal: string; keterangan: string; nominal: number };
export type Laporan = {
  id: string;
  nama: string;
  persenHelper: number;
  persenPerawatan: number;
  pemasukan: Tx[];
  operasional: Tx[];
};
export type Periode = {
  id: string;
  bulan: number; // 1-12
  tahun: number;
  laporan: Laporan[];
  pengeluaranGabungan: Tx[];
};
export type LedgerData = { periode: Periode[]; selectedId: string | null };

export const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const namaPeriode = (p: Periode) => `${BULAN[p.bulan - 1] ?? ""} ${p.tahun}`;

export const sum = (txs: Tx[]) => txs.reduce((a, t) => a + t.nominal, 0);

export function hitungLaporan(l: Laporan) {
  const gross = sum(l.pemasukan);
  const operasional = sum(l.operasional);
  const helper = (l.persenHelper / 100) * gross;
  const after = gross - operasional - helper;
  const perawatan = (l.persenPerawatan / 100) * after;
  const saldoAkhir = after - perawatan;
  return { gross, operasional, helper, after, perawatan, saldoAkhir };
}

export function hitungPeriode(p: Periode) {
  const per = p.laporan.map((l) => ({ laporan: l, hasil: hitungLaporan(l) }));
  const t = (k: keyof ReturnType<typeof hitungLaporan>) => per.reduce((a, x) => a + x.hasil[k], 0);
  const saldoGabungan = t("saldoAkhir");
  const totalPengeluaranGabungan = sum(p.pengeluaranGabungan);
  return {
    per,
    gross: t("gross"),
    operasional: t("operasional"),
    helper: t("helper"),
    perawatan: t("perawatan"),
    saldoGabungan,
    totalPengeluaranGabungan,
    saldoAkhirKeseluruhan: saldoGabungan - totalPengeluaranGabungan,
  };
}

const fmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
export const rupiah = (n: number) => `${n < 0 ? "-" : ""}Rp ${fmt.format(Math.abs(Math.round(n)))}`;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function dataAwal(): LedgerData {
  const mk = (bulan: number, tahun: number): Periode => ({
    id: uid(), bulan, tahun, laporan: [], pengeluaranGabungan: [],
  });
  const periode = [mk(3, 2026), mk(7, 2026)];
  return { periode, selectedId: periode[0]?.id ?? null };
}
