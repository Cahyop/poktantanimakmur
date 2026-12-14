export type Tx = { id: string; tanggal: string; keterangan: string; nominal: number };
export type Kategori = {
  id: string;
  nama: string;
  persenHelper: number;
  persenPerawatan: number;
  pemasukan: Tx[];
  operasional: Tx[];
};
export type Laporan = { id: string; nama: string; kategori: Kategori[] };
export type Periode = {
  id: string;
  bulan: number; // 1-12
  tahun: number;
  laporan: Laporan[];
  pengeluaranGabungan: Tx[];
};
export type KonsolidasiData = {
  laporanTerpilih: string[];
  saldoTahunLaluManual: number;
  biayaOperasional: Tx[];
  perawatanCombi: Tx[];
};
export type LedgerData = { periode: Periode[]; selectedId: string | null; konsolidasi: KonsolidasiData };

export const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const namaPeriode = (p: Periode) => `${BULAN[p.bulan - 1] ?? ""} ${p.tahun}`;
const bandingPeriode = (a: Periode, b: Periode) => a.tahun - b.tahun || a.bulan - b.bulan;

export const sum = (txs: Tx[]) => txs.reduce((a, t) => a + t.nominal, 0);

export function hitungKategori(l: Kategori) {
  const gross = sum(l.pemasukan);
  const operasional = sum(l.operasional);
  const helper = (l.persenHelper / 100) * gross;
  const after = gross - operasional - helper;
  const perawatan = (l.persenPerawatan / 100) * after;
  const saldoAkhir = after - perawatan;
  return { gross, operasional, helper, after, perawatan, saldoAkhir };
}

export function hitungLaporan(l: Laporan) {
  const kategori = l.kategori.map((k) => ({ kategori: k, hasil: hitungKategori(k) }));
  const t = (key: keyof ReturnType<typeof hitungKategori>) => kategori.reduce((a, k) => a + k.hasil[key], 0);
  return { kategori, gross: t("gross"), operasional: t("operasional"), helper: t("helper"),
    after: t("after"), perawatan: t("perawatan"), saldoAkhir: t("saldoAkhir") };
}

export function hitungPeriode(p: Periode) {
  const per = p.laporan.map((l) => ({ laporan: l, hasil: hitungLaporan(l) }));
  const t = (k: keyof ReturnType<typeof hitungKategori>) => per.reduce((a, x) => a + x.hasil[k], 0);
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

export function hitungKonsolidasi(data: LedgerData) {
  const dipilih = new Set(data.konsolidasi.laporanTerpilih);
  const per = [...data.periode].sort(bandingPeriode).flatMap((periode) =>
    periode.laporan.filter((laporan) => dipilih.has(laporan.id))
      .map((laporan) => ({ periode, laporan, hasil: hitungLaporan(laporan) })),
  );
  const total = (key: "gross" | "operasional" | "helper" | "perawatan" | "saldoAkhir") =>
    per.reduce((a, x) => a + x.hasil[key], 0);
  const periodeAwal = per[0]?.periode ?? null;
  const periodeSebelumnya = periodeAwal
    ? [...data.periode].filter((p) => bandingPeriode(p, periodeAwal) < 0).sort(bandingPeriode).at(-1) ?? null
    : null;
  const saldoTahunLaluOtomatis = periodeSebelumnya ? hitungPeriode(periodeSebelumnya).saldoAkhirKeseluruhan : null;
  const manual = Number.isFinite(data.konsolidasi.saldoTahunLaluManual) ? data.konsolidasi.saldoTahunLaluManual : 0;
  const saldoTahunLalu = saldoTahunLaluOtomatis ?? manual;
  const saldoLaporanPeriode = total("saldoAkhir");
  const totalBiayaOperasional = sum(data.konsolidasi.biayaOperasional);
  const totalPerawatanCombi = total("perawatan");
  const totalPengeluaranPerawatan = sum(data.konsolidasi.perawatanCombi);
  const rincianPerawatan = per.flatMap(({ periode, laporan, hasil }) =>
    hasil.kategori.map(({ kategori, hasil: kh }) => ({ periode, laporan, kategori, nominal: kh.perawatan })),
  );
  return {
    per,
    rincianPerawatan,
    periodeSebelumnya,
    saldoTahunLaluOtomatis,
    saldoTahunLalu,
    saldoLaporanPeriode,
    gross: total("gross"),
    operasional: total("operasional"),
    helper: total("helper"),
    totalBiayaOperasional,
    totalPerawatanCombi,
    totalPengeluaranPerawatan,
    saldoAkhir: saldoTahunLalu + saldoLaporanPeriode - totalBiayaOperasional,
    saldoAkhirPerawatan: totalPerawatanCombi - totalPengeluaranPerawatan,
  };
}

const fmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
export const rupiah = (n: number) => `${n < 0 ? "-" : ""}Rp ${fmt.format(Math.abs(Math.round(n)))}`;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const kategoriAwal = (): Kategori[] => ["Dalam Desa", "Luar Desa"].map((nama) => ({
  id: uid(), nama, persenHelper: 0, persenPerawatan: 0, pemasukan: [], operasional: [],
}));

const konsolidasiAwal = (periode: Periode[]): KonsolidasiData => ({
  laporanTerpilih: periode.flatMap((p) => p.laporan.map((l) => l.id)),
  saldoTahunLaluManual: 0,
  biayaOperasional: periode.flatMap((p) => p.pengeluaranGabungan),
  perawatanCombi: [],
});

// Keep the existing storage key and preserve every old transaction and percentage.
export function migrasiData(data: LedgerData): LedgerData {
  const periode = data.periode.map((p) => ({ ...p, laporan: p.laporan.map((l) => {
    if (Array.isArray(l.kategori)) return l;
    const lama = l as unknown as Kategori;
    const kategori = kategoriAwal();
    return { id: l.id, nama: l.nama, kategori: kategori.map((k, i) => i === 0 ? {
      ...k, persenHelper: lama.persenHelper, persenPerawatan: lama.persenPerawatan,
      pemasukan: lama.pemasukan, operasional: lama.operasional,
    } : k) };
  }) }));
  const konsolidasi = (data as Partial<LedgerData>).konsolidasi ?? konsolidasiAwal(periode);
  return { ...data, periode, konsolidasi };
}

export function dataAwal(): LedgerData {
  const mk = (bulan: number, tahun: number): Periode => ({
    id: uid(), bulan, tahun, laporan: [], pengeluaranGabungan: [],
  });
  const periode = [mk(3, 2026), mk(7, 2026)];
  return { periode, selectedId: periode[0]?.id ?? null, konsolidasi: konsolidasiAwal(periode) };
}
