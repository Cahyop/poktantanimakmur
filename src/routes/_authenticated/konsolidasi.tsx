import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { ConfirmDelete, NeedPeriode, PageTitle, StatCard, TxTable } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  hitungKonsolidasi,
  hitungLaporan,
  namaPeriode,
  rupiah,
  uid,
  type KonsolidasiKartu,
  type SumberSaldoAwal,
} from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/konsolidasi")({
  head: () => ({
    meta: [
      { title: "Konsolidasi Laporan — CombiLedger" },
      {
        name: "description",
        content: "Pilih laporan lintas periode dan hitung saldo umum serta Khusus Perawatan Combi.",
      },
      { property: "og:title", content: "Konsolidasi Laporan — CombiLedger" },
      {
        property: "og:description",
        content: "Pilih laporan lintas periode dan hitung saldo umum serta Khusus Perawatan Combi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <NeedPeriode>
      <Konsolidasi />
    </NeedPeriode>
  ),
});

function SaldoTahunLaluManual({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  const [v, setV] = useState(String(value));
  const [err, setErr] = useState("");
  return (
    <label className="block text-sm font-medium">
      Saldo Tahun Lalu (Rp)
      <Input
        type="number"
        step="any"
        inputMode="numeric"
        value={v}
        className="mt-1"
        onChange={(e) => {
          setV(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value === "" || !Number.isFinite(n))
            return setErr("Masukkan angka yang valid.");
          setErr("");
          onChange(n);
        }}
        onBlur={() => {
          if (v === "") {
            setV(String(value));
            setErr("");
          }
        }}
      />
      {err && <span className="mt-1 block text-xs text-destructive">{err}</span>}
    </label>
  );
}

function Baris({ label, value, bold = false }: { label: string; value: number; bold?: boolean }) {
  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3 text-sm ${bold ? "bg-muted/50 font-bold" : ""}`}
    >
      <span>{label}</span>
      <span className={`tabular-nums ${value < 0 && bold ? "text-destructive" : ""}`}>
        {rupiah(value)}
      </span>
    </div>
  );
}

function Konsolidasi() {
  const { data, update, updateKonsolidasi, canEdit } = useLedger();
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const r = hitungKonsolidasi(data);
  const cards = data.konsolidasi.kartu;
  const laporanTersedia = data.periode.flatMap((p) =>
    p.laporan.map((laporan) => ({ periode: p, laporan })),
  );
  const semuaId = data.periode.flatMap((p) => p.laporan.map((l) => l.id));
  const periode = [...data.periode].sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan);
  const ringkasanKartu = cards.map((kartu) => {
    const dipilih = laporanTersedia.filter(({ laporan }) =>
      kartu.laporanTerpilih.includes(laporan.id),
    );
    const periodeTerpilih = [...new Set(dipilih.map(({ periode: p }) => namaPeriode(p)))];
    return { kartu, jumlah: dipilih.length, periode: periodeTerpilih };
  });
  const bukaKartu = (kartu: KonsolidasiKartu) => {
    if (kartu.id === data.konsolidasi.id) {
      setExpandedCardId((current) => (current === kartu.id ? null : kartu.id));
      return;
    }
    update((d) => ({ ...d, konsolidasi: { ...kartu, kartu: d.konsolidasi.kartu } }));
    setExpandedCardId(kartu.id);
  };
  const tambahKartu = () => {
    let nomor = 1;
    while (cards.some((kartu) => kartu.nama === `Konsolidasi ${nomor}`)) nomor++;
    const kartu: KonsolidasiKartu = {
      id: uid(),
      nama: `Konsolidasi ${nomor}`,
      laporanTerpilih: [],
      saldoTahunLaluManual: 0,
      biayaOperasional: [],
      pemasukanLainnya: [],
      perawatanCombi: [],
    };
    update((d) => ({ ...d, konsolidasi: { ...kartu, kartu: [...d.konsolidasi.kartu, kartu] } }));
    setExpandedCardId(kartu.id);
  };
  const hapusKartu = (id: string) => {
    const kartuTersisa = cards.filter((kartu) => kartu.id !== id);
    const indeksAktif = cards.findIndex((kartu) => kartu.id === id);
    const kartuAktifBerikutnya = kartuTersisa[Math.min(indeksAktif, kartuTersisa.length - 1)]!;
    update((d) => ({ ...d, konsolidasi: { ...kartuAktifBerikutnya, kartu: kartuTersisa } }));
    setExpandedCardId(kartuAktifBerikutnya.id);
  };
  const toggle = (id: string) =>
    updateKonsolidasi((k) => ({
      ...k,
      laporanTerpilih: k.laporanTerpilih.includes(id)
        ? k.laporanTerpilih.filter((x) => x !== id)
        : [...k.laporanTerpilih, id],
    }));

  return (
    <>
      <PageTitle
        title="Konsolidasi"
        sub={canEdit
          ? "Simpan pilihan laporan dan biaya dalam kartu konsolidasi yang terpisah."
          : "Lihat ringkasan laporan lintas periode dan saldo konsolidasi."}
        action={canEdit ? (
          <Button onClick={tambahKartu}>
            <Plus className="h-4 w-4" />
            Konsolidasi Baru
          </Button>
        ) : undefined}
      />

      <section className="mb-6 grid gap-3 md:grid-cols-2">
        {ringkasanKartu.map(({ kartu, jumlah, periode: periodeKartu }) => {
          const aktif = kartu.id === data.konsolidasi.id;
          const terbuka = expandedCardId === kartu.id;
          return (
            <button
              key={kartu.id}
              type="button"
              aria-expanded={terbuka}
              onClick={() => bukaKartu(kartu)}
              className={`rounded-xl border p-4 text-left shadow-xs transition-colors hover:bg-accent ${aktif ? "border-primary bg-accent/70" : "bg-card"}`}
            >
              <span className="flex items-center justify-between gap-3">
                <span className="truncate font-semibold">{kartu.nama}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {terbuka ? "Tutup detail" : "Buka detail"}
                </span>
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {jumlah} laporan
                {periodeKartu.length > 0
                  ? ` · ${periodeKartu.join(", ")}`
                  : " · Belum memilih laporan"}
              </span>
            </button>
          );
        })}
      </section>
      <p className="-mt-3 mb-5 text-sm text-muted-foreground">
        Saldo awal Perawatan berasal dari sisa saldo kartu-kartu yang dibuat sebelumnya.
      </p>

      {expandedCardId === data.konsolidasi.id && (
        <div>
          <section className="mb-5 rounded-xl border bg-card p-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              {canEdit ? (
                <label className="block min-w-0 flex-1 text-sm font-medium">
                  Nama konsolidasi
                  <Input
                    className="mt-1 max-w-md"
                    value={data.konsolidasi.nama}
                    onChange={(e) => updateKonsolidasi((k) => ({ ...k, nama: e.target.value }))}
                    onBlur={() =>
                      updateKonsolidasi((k) => ({
                        ...k,
                        nama:
                          k.nama.trim() ||
                          `Konsolidasi ${cards.findIndex((card) => card.id === k.id) + 1}`,
                      }))
                    }
                  />
                </label>
              ) : (
                <div>
                  <p className="text-sm text-muted-foreground">Nama konsolidasi</p>
                  <p className="font-semibold">{data.konsolidasi.nama}</p>
                </div>
              )}
              {canEdit && cards.length > 1 && (
                <ConfirmDelete
                  what={`Konsolidasi ${data.konsolidasi.nama}`}
                  onConfirm={() => hapusKartu(data.konsolidasi.id)}
                  trigger={
                    <Button variant="outline" size="sm" className="text-destructive">
                      Hapus kartu
                    </Button>
                  }
                />
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Nama ini menjadi judul rekap saat diekspor. Daftar laporan dan periode pada rekap
              mengikuti pilihan di bawah.
            </p>
            {canEdit && <p className="mt-1 text-xs text-muted-foreground">
              Perubahan tersimpan otomatis di akun dan dapat dibuka dari perangkat lain.
            </p>}
          </section>

          <section className="mb-5 rounded-xl border bg-card shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
              <div>
                <h2 className="font-semibold">Laporan yang digabung</h2>
                <p className="text-sm text-muted-foreground">
                  {r.per.length} dari {semuaId.length} laporan dipilih
                </p>
              </div>
              {canEdit && <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={semuaId.length === 0 || r.per.length === semuaId.length}
                  onClick={() => updateKonsolidasi((k) => ({ ...k, laporanTerpilih: semuaId }))}
                >
                  Pilih semua
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={r.per.length === 0}
                  onClick={() => updateKonsolidasi((k) => ({ ...k, laporanTerpilih: [] }))}
                >
                  Kosongkan
                </Button>
              </div>}
            </div>
            {semuaId.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">
                Belum ada laporan. Buat laporan terlebih dahulu di menu Periode & Laporan.
              </p>
            ) : (
              <div className="grid gap-5 p-4 md:grid-cols-2">
                {periode.map((p) => (
                  <fieldset key={p.id} className="min-w-0">
                    <legend className="mb-2 font-semibold text-primary">{namaPeriode(p)}</legend>
                    {p.laporan.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Tidak ada laporan.</p>
                    ) : (
                      <ul className="space-y-2">
                        {p.laporan.map((l) => {
                          const hasil = hitungLaporan(l);
                          const checked = data.konsolidasi.laporanTerpilih.includes(l.id);
                          return (
                            <li key={l.id}>
                              <label
                                className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border p-3 ${canEdit ? "cursor-pointer" : ""} ${checked ? "bg-accent" : "bg-background"}`}
                              >
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 accent-primary"
                                  checked={checked}
                                  aria-label={`Gabungkan ${l.nama} ${namaPeriode(p)}`}
                                  disabled={!canEdit}
                                  onChange={() => toggle(l.id)}
                                />
                                <span className="truncate text-sm font-medium">{l.nama}</span>
                                <span className="text-sm font-semibold tabular-nums">
                                  {rupiah(hasil.saldoAkhir)}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </fieldset>
                ))}
              </div>
            )}
          </section>

          <section className="mb-6 space-y-4" aria-labelledby="judul-saldo-umum">
            <h2 id="judul-saldo-umum" className="text-lg font-bold text-primary">
              Saldo Umum
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border bg-card p-4 shadow-xs">
                <h3 className="mb-3 font-semibold">Saldo Tahun Lalu</h3>
                {canEdit && (
                  <label className="mb-3 block text-sm font-medium">
                    Sumber saldo awal
                    <select
                      className="mt-1 block w-full rounded-md border bg-background px-3 py-2"
                      value={r.sumberSaldoAwal}
                      onChange={(e) => {
                        const sumber = e.target.value as SumberSaldoAwal;
                        updateKonsolidasi((k) => ({ ...k, sumberSaldoAwal: sumber }));
                      }}
                    >
                      <option value="otomatis">Otomatis dari periode sebelumnya</option>
                      <option value="master">Saldo Awal dari Dashboard</option>
                      <option value="manual">Isi manual</option>
                    </select>
                  </label>
                )}
                {r.sumberSaldoAwal === "master" ? (
                  <>
                    <p className="text-2xl font-bold tabular-nums">{rupiah(r.saldoTahunLalu)}</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Memakai Saldo Awal Operasional dari Dashboard. Saldo Awal Perawatan kartu ini
                      juga memakai Saldo Awal Perawatan dari Dashboard.
                    </p>
                  </>
                ) : r.sumberSaldoAwal === "otomatis" && r.saldoTahunLaluOtomatis !== null && r.periodeSebelumnya ? (
                  <>
                    <p className="text-2xl font-bold tabular-nums">
                      {rupiah(r.saldoTahunLaluOtomatis)}
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Otomatis dari saldo akhir keseluruhan {namaPeriode(r.periodeSebelumnya)}.
                    </p>
                  </>
                ) : (
                  canEdit ? (
                    <>
                      <SaldoTahunLaluManual
                        key={data.konsolidasi.id}
                        value={data.konsolidasi.saldoTahunLaluManual}
                        onChange={(n) =>
                          updateKonsolidasi((k) => ({ ...k, saldoTahunLaluManual: n }))
                        }
                      />
                      <p className="mt-2 text-sm text-muted-foreground">
                        {r.sumberSaldoAwal === "manual"
                          ? "Saldo diisi manual khusus untuk kartu ini."
                          : "Belum ada periode sebelum laporan terpilih paling awal, jadi saldo diisi manual."}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-2xl font-bold tabular-nums">{rupiah(data.konsolidasi.saldoTahunLaluManual)}</p>
                      <p className="mt-2 text-sm text-muted-foreground">Saldo tahun lalu yang tercatat untuk kartu ini.</p>
                    </>
                  )
                )}
              </div>
              <div className="rounded-xl border bg-card shadow-xs">
                <h3 className="border-b p-4 font-semibold">Saldo Laporan Periode</h3>
                <div className="divide-y">
                  {r.per.length === 0 && (
                    <p className="p-4 text-sm text-muted-foreground">
                      Pilih sedikitnya satu laporan.
                    </p>
                  )}
                  {r.rincianSaldoLaporanPeriode.map(
                    ({ periode: p, laporan: l, kategori: k, nominal }) => (
                      <Baris
                        key={`${l.id}-${k.id}`}
                        label={`${l.nama} · ${k.nama} · ${namaPeriode(p)}`}
                        value={nominal}
                      />
                    ),
                  )}
                  <Baris label="Total Saldo Laporan Periode" value={r.saldoLaporanPeriode} bold />
                </div>
              </div>
            </div>
            <TxTable
              title="Pemasukan Lainnya"
              items={data.konsolidasi.pemasukanLainnya ?? []}
              onChange={(t) => updateKonsolidasi((k) => ({ ...k, pemasukanLainnya: t }))}
            />
            <TxTable
              title="Biaya Operasional"
              items={data.konsolidasi.biayaOperasional}
              onChange={(t) => updateKonsolidasi((k) => ({ ...k, biayaOperasional: t }))}
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <StatCard label="Saldo Tahun Lalu" value={r.saldoTahunLalu} />
              <StatCard label="Saldo Laporan Periode" value={r.saldoLaporanPeriode} />
              <StatCard label="Pemasukan Lainnya" value={r.totalPemasukanLainnya} />
              <StatCard label="Biaya Operasional" value={r.totalBiayaOperasional} />
              <StatCard tone="main" label="Saldo Akhir Umum" value={r.saldoAkhir} />
            </div>
            <p className="text-sm text-muted-foreground">
              Saldo Akhir Umum = Saldo Tahun Lalu + Saldo Laporan Periode + Pemasukan Lainnya − Biaya Operasional.
            </p>
          </section>

          <section className="space-y-4" aria-labelledby="judul-perawatan-khusus">
            <h2 id="judul-perawatan-khusus" className="text-lg font-bold text-primary">
              Khusus Perawatan Combi
            </h2>
            <div className="rounded-xl border bg-card shadow-xs">
              <h3 className="border-b p-4 font-semibold">Dana Perawatan dari Laporan Terpilih</h3>
              <div className="divide-y">
                {r.rincianPerawatan.length === 0 && (
                  <p className="p-4 text-sm text-muted-foreground">
                    Belum ada dana Perawatan dari laporan terpilih.
                  </p>
                )}
                {r.rincianPerawatan.map(({ periode: p, laporan: l, kategori: k, nominal }) => (
                  <Baris
                    key={k.id}
                    label={`${l.nama} · ${k.nama} · ${namaPeriode(p)}`}
                    value={nominal}
                  />
                ))}
                <Baris
                  label="Total Dana Khusus Perawatan Combi"
                  value={r.totalPerawatanCombi}
                  bold
                />
              </div>
            </div>
            <TxTable
              title="Pengeluaran Khusus Perawatan Combi"
              items={data.konsolidasi.perawatanCombi}
              onChange={(t) => updateKonsolidasi((k) => ({ ...k, perawatanCombi: t }))}
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Saldo Awal Perawatan" value={r.saldoAwalPerawatan} />
              <StatCard label="Total Dana Perawatan" value={r.totalPerawatanCombi} />
              <StatCard label="Pengeluaran Perawatan" value={r.totalPengeluaranPerawatan} />
              <StatCard
                tone="main"
                label="Saldo Akhir Khusus Perawatan"
                value={r.saldoAkhirPerawatan}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Saldo Awal Perawatan otomatis memakai saldo akhir kartu sebelumnya; jika belum ada
              kartu sebelumnya, nilainya Rp 0.
            </p>
          </section>
        </div>
      )}
    </>
  );
}
