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
export type SumberSaldoAwal = "otomatis" | "master" | "manual";
export type SaldoAwal = { operasional: number; perawatan: number };
export type KonsolidasiKartu = {
  id: string;
  nama: string;
  laporanTerpilih: string[];
  saldoTahunLaluManual: number;
  sumberSaldoAwal?: SumberSaldoAwal;
  biayaOperasional: Tx[];
  pemasukanLainnya?: Tx[];
  perawatanCombi: Tx[];
};
export type KonsolidasiData = KonsolidasiKartu & { kartu: KonsolidasiKartu[] };
export type LedgerData = {
  periode: Periode[];
  selectedId: string | null;
  konsolidasi: KonsolidasiData;
  saldoAwal?: SaldoAwal;
};

const angka = (n: unknown) => typeof n === "number" && Number.isFinite(n) ? n : 0;
export const bacaSaldoAwal = (data: Pick<LedgerData, "saldoAwal">): SaldoAwal => ({
  operasional: angka(data.saldoAwal?.operasional),
  perawatan: angka(data.saldoAwal?.perawatan),
});

export const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const namaPeriode = (p: Periode) => `${BULAN[p.bulan - 1] ?? ""} ${p.tahun}`;
const bandingPeriode = (a: Periode, b: Periode) => a.tahun - b.tahun || a.bulan - b.bulan;

export const sum = (txs: Tx[]) => txs.reduce((a, t) => a + t.nominal, 0);

export function hitungArusKas<T extends { pemasukan: number; pengeluaran: number }>(entries: T[], saldoAwal = 0) {
  let saldo = saldoAwal;
  let totalPemasukan = 0;
  let totalPengeluaran = 0;
  const rows = entries.map((entry) => {
    totalPemasukan += entry.pemasukan;
    totalPengeluaran += entry.pengeluaran;
    saldo += entry.pemasukan - entry.pengeluaran;
    return { ...entry, saldo };
  });
  return {
    rows,
    saldoAwal,
    totalPemasukan,
    totalPengeluaran,
    saldoPerubahan: totalPemasukan - totalPengeluaran,
    saldoAkhir: saldo,
  };
}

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
  const sumberSaldoAwal: SumberSaldoAwal = data.konsolidasi.sumberSaldoAwal ?? "otomatis";
  const master = bacaSaldoAwal(data);
  const saldoTahunLalu = sumberSaldoAwal === "master" ? master.operasional
    : sumberSaldoAwal === "manual" ? manual
    : saldoTahunLaluOtomatis ?? manual;
  const saldoLaporanPeriode = total("saldoAkhir");
  const totalPemasukanLainnya = sum(data.konsolidasi.pemasukanLainnya ?? []);
  const totalBiayaOperasional = sum(data.konsolidasi.biayaOperasional);
  const totalPerawatanCombi = total("perawatan");
  const totalPengeluaranPerawatan = sum(data.konsolidasi.perawatanCombi);
  const kartuAktifIndex = data.konsolidasi.kartu.findIndex((kartu) => kartu.id === data.konsolidasi.id);
  const kartuSebelumnya = kartuAktifIndex > 0 ? data.konsolidasi.kartu.slice(0, kartuAktifIndex) : [];
  const saldoAwalPerawatan = sumberSaldoAwal === "master" ? master.perawatan : kartuSebelumnya.reduce((saldo, kartu) => {
    const idsLaporan = new Set(kartu.laporanTerpilih);
    const dana = data.periode
      .flatMap((periode) => periode.laporan.filter((laporan) => idsLaporan.has(laporan.id)))
      .reduce((totalDana, laporan) => totalDana + hitungLaporan(laporan).perawatan, 0);
    return saldo + dana - sum(kartu.perawatanCombi);
  }, 0);
  const rincianSaldoLaporanPeriode = per.flatMap(({ periode, laporan, hasil }) =>
    hasil.kategori.map(({ kategori, hasil: kh }) => ({ periode, laporan, kategori, nominal: kh.saldoAkhir })),
  );
  const rincianPerawatan = per.flatMap(({ periode, laporan, hasil }) =>
    hasil.kategori.map(({ kategori, hasil: kh }) => ({ periode, laporan, kategori, nominal: kh.perawatan })),
  );
  return {
    per,
    rincianSaldoLaporanPeriode,
    rincianPerawatan,
    periodeSebelumnya,
    sumberSaldoAwal,
    saldoTahunLaluOtomatis,
    saldoTahunLalu,
    saldoLaporanPeriode,
    totalPemasukanLainnya,
    gross: total("gross"),
    operasional: total("operasional"),
    helper: total("helper"),
    totalBiayaOperasional,
    totalPerawatanCombi,
    totalPengeluaranPerawatan,
    saldoAwalPerawatan,
    saldoAkhir: saldoTahunLalu + saldoLaporanPeriode + totalPemasukanLainnya - totalBiayaOperasional,
    saldoAkhirPerawatan: saldoAwalPerawatan + totalPerawatanCombi - totalPengeluaranPerawatan,
  };
}

export function denganKartuKonsolidasi(data: LedgerData, kartuId: string): LedgerData {
  const kartu = data.konsolidasi.kartu.find((item) => item.id === kartuId)
    ?? (data.konsolidasi.id === kartuId ? data.konsolidasi : undefined);
  if (!kartu) throw new Error(`Kartu konsolidasi ${kartuId} tidak ditemukan.`);
  return {
    ...data,
    konsolidasi: { ...kartu, kartu: data.konsolidasi.kartu },
  };
}

export function hitungKonsolidasiKartu(data: LedgerData, kartuId: string) {
  return hitungKonsolidasi(denganKartuKonsolidasi(data, kartuId));
}

// Saldo berjalan: seluruh laporan semua periode, bukan hanya yang dipilih di satu kartu konsolidasi.
export function hitungSaldoBerjalan(data: LedgerData) {
  const saldoAwal = bacaSaldoAwal(data);
  const per = [...data.periode].sort(bandingPeriode).map((periode) => {
    const hasil = hitungPeriode(periode);
    return { periode, saldoLaporan: hasil.saldoGabungan, danaPerawatan: hasil.perawatan };
  });
  const kartu = data.konsolidasi.kartu.some((item) => item.id === data.konsolidasi.id)
    ? data.konsolidasi.kartu
    : [...data.konsolidasi.kartu, data.konsolidasi];
  // Satu transaksi yang tercatat di lebih dari satu kartu hanya dihitung sekali.
  const unik = (ambil: (kartu: KonsolidasiKartu) => Tx[]) => {
    const peta = new Map<string, Tx>();
    kartu.forEach((item) => ambil(item).forEach((tx) => peta.set(tx.id, tx)));
    return [...peta.values()];
  };
  const biayaOperasional = unik((kartu) => kartu.biayaOperasional);
  const pemasukanLainnya = unik((kartu) => kartu.pemasukanLainnya ?? []);
  const pengeluaranPerawatan = unik((kartu) => kartu.perawatanCombi);
  const totalSaldoLaporan = per.reduce((a, x) => a + x.saldoLaporan, 0);
  const totalDanaPerawatan = per.reduce((a, x) => a + x.danaPerawatan, 0);
  const totalBiayaOperasional = sum(biayaOperasional);
  const totalPemasukanLainnya = sum(pemasukanLainnya);
  const totalPengeluaranPerawatan = sum(pengeluaranPerawatan);
  return {
    saldoAwal,
    per,
    biayaOperasional,
    pemasukanLainnya,
    pengeluaranPerawatan,
    totalSaldoLaporan,
    totalDanaPerawatan,
    totalBiayaOperasional,
    totalPemasukanLainnya,
    totalPengeluaranPerawatan,
    saldoOperasional: saldoAwal.operasional + totalSaldoLaporan + totalPemasukanLainnya - totalBiayaOperasional,
    saldoPerawatan: saldoAwal.perawatan + totalDanaPerawatan - totalPengeluaranPerawatan,
  };
}

export type ConsolidationCashType = "operasional" | "perawatan";

export function hitungKonsolidasiArusKas(data: LedgerData, type: ConsolidationCashType) {
  const konsolidasi = hitungKonsolidasi(data);
  const rincian = type === "operasional"
    ? konsolidasi.rincianSaldoLaporanPeriode
    : konsolidasi.rincianPerawatan;
  const entries = [
    ...rincian.filter(({ nominal }) => nominal !== 0).map(({ periode, laporan, kategori, nominal }) => ({
      id: `${laporan.id}-${kategori.id}`,
      tanggal: "",
      kelompok: `${laporan.nama} — ${namaPeriode(periode)}`,
      keterangan: kategori.nama,
      pemasukan: Math.max(nominal, 0),
      pengeluaran: Math.max(-nominal, 0),
    })),
    ...(type === "operasional" ? data.konsolidasi.pemasukanLainnya ?? [] : [])
      .filter((tx) => tx.nominal !== 0)
      .map((tx) => ({
        id: tx.id,
        tanggal: tx.tanggal,
        kelompok: "Pemasukan Lainnya Konsolidasi",
        keterangan: tx.keterangan,
        pemasukan: tx.nominal,
        pengeluaran: 0,
      })),
    ...(type === "operasional" ? data.konsolidasi.biayaOperasional : data.konsolidasi.perawatanCombi)
      .filter((tx) => tx.nominal !== 0)
      .map((tx) => ({
        id: tx.id,
        tanggal: tx.tanggal,
        kelompok: type === "operasional" ? "Biaya Operasional Konsolidasi" : "Pengeluaran Khusus Perawatan Combi",
        keterangan: tx.keterangan,
        pemasukan: 0,
        pengeluaran: tx.nominal,
      })),
  ];
  let kelompokAktif = "";
  let nomor = 0;
  const entriesBernomor = entries.map((entry) => {
    if (entry.kelompok !== kelompokAktif) {
      kelompokAktif = entry.kelompok;
      nomor = 1;
    } else {
      nomor += 1;
    }
    return { ...entry, nomor };
  });
  return {
    ...hitungArusKas(entriesBernomor, type === "operasional" ? konsolidasi.saldoTahunLalu : konsolidasi.saldoAwalPerawatan),
    labelSaldoAwal: type === "operasional"
      ? konsolidasi.sumberSaldoAwal === "master" ? "Saldo Awal" : "Saldo Tahun Lalu"
      : "Saldo Awal",
  };
}

const fmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
export const rupiah = (n: number) => `${n < 0 ? "-" : ""}Rp ${fmt.format(Math.abs(Math.round(n)))}`;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const kategoriAwal = (): Kategori[] => ["Dalam Desa", "Luar Desa"].map((nama) => ({
  id: uid(), nama, persenHelper: 0, persenPerawatan: 0, pemasukan: [], operasional: [],
}));

const kartuKonsolidasiAwal = (periode: Periode[]): KonsolidasiKartu => ({
  id: uid(),
  nama: "Konsolidasi A",
  laporanTerpilih: periode.flatMap((p) => p.laporan.map((l) => l.id)),
  saldoTahunLaluManual: 0,
  biayaOperasional: periode.flatMap((p) => p.pengeluaranGabungan),
  pemasukanLainnya: [],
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
  const konsolidasiLama = ((data as Partial<LedgerData>).konsolidasi ?? {}) as Partial<KonsolidasiData>;
  const fallback = kartuKonsolidasiAwal(periode);
  const id = typeof konsolidasiLama?.id === "string" && konsolidasiLama.id
    ? konsolidasiLama.id
    : uid();
  const kartuAktif: KonsolidasiKartu = {
    id,
    nama: typeof konsolidasiLama?.nama === "string" && konsolidasiLama.nama.trim()
      ? konsolidasiLama.nama
      : "Konsolidasi A",
    laporanTerpilih: Array.isArray(konsolidasiLama?.laporanTerpilih)
      ? konsolidasiLama.laporanTerpilih
      : fallback.laporanTerpilih,
    saldoTahunLaluManual: Number.isFinite(konsolidasiLama?.saldoTahunLaluManual)
      ? konsolidasiLama.saldoTahunLaluManual!
      : fallback.saldoTahunLaluManual,
    biayaOperasional: Array.isArray(konsolidasiLama?.biayaOperasional)
      ? konsolidasiLama.biayaOperasional
      : fallback.biayaOperasional,
    pemasukanLainnya: Array.isArray(konsolidasiLama?.pemasukanLainnya)
      ? konsolidasiLama.pemasukanLainnya
      : [],
    perawatanCombi: Array.isArray(konsolidasiLama?.perawatanCombi)
      ? konsolidasiLama.perawatanCombi
      : fallback.perawatanCombi,
    ...(konsolidasiLama?.sumberSaldoAwal === "master" || konsolidasiLama?.sumberSaldoAwal === "manual"
      || konsolidasiLama?.sumberSaldoAwal === "otomatis"
      ? { sumberSaldoAwal: konsolidasiLama.sumberSaldoAwal } : {}),
  };
  const daftarKartuLama = konsolidasiLama?.kartu;
  const kartuLama = Array.isArray(daftarKartuLama)
    ? daftarKartuLama.filter((kartu): kartu is KonsolidasiKartu =>
      typeof kartu.id === "string" && typeof kartu.nama === "string"
      && Array.isArray(kartu.laporanTerpilih) && Array.isArray(kartu.biayaOperasional)
      && Array.isArray(kartu.perawatanCombi),
    ).map((kartu) => ({
      ...kartu,
      pemasukanLainnya: Array.isArray(kartu.pemasukanLainnya) ? kartu.pemasukanLainnya : [],
    }))
    : [];
  const kartu = kartuLama.some((kartu) => kartu.id === id)
    ? kartuLama.map((kartu) => kartu.id === id ? kartuAktif : kartu)
    : [...kartuLama, kartuAktif];
  const konsolidasi: KonsolidasiData = { ...kartuAktif, kartu };
  return { ...data, periode, konsolidasi };
}

export function dataAwal(): LedgerData {
  const mk = (bulan: number, tahun: number): Periode => ({
    id: uid(), bulan, tahun, laporan: [], pengeluaranGabungan: [],
  });
  const periode = [mk(3, 2026), mk(7, 2026)];
  const kartu = kartuKonsolidasiAwal(periode);
  return { periode, selectedId: periode[0]?.id ?? null, konsolidasi: { ...kartu, kartu: [kartu] },
    saldoAwal: { operasional: 0, perawatan: 0 } };
}
