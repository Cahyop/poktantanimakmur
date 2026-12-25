import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { PageTitle, StatCard } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { bacaSaldoAwal, hitungSaldoBerjalan, namaPeriode, rupiah, type SaldoAwal } from "@/lib/ledger";
import { formatNominal, parseNominal } from "@/lib/number-format";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/combi")({
  head: () => ({ meta: [{ title: "Ringkasan Combi — Poktan Tani Makmur" },
    { name: "description", content: "Saldo terkini operasional dan Perawatan dari seluruh laporan dan transaksi." },
    { property: "og:title", content: "Ringkasan Combi — Poktan Tani Makmur" },
    { property: "og:description", content: "Saldo terkini operasional dan Perawatan dari seluruh laporan dan transaksi." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function useSaldoAwalInput(value: number) {
  const [nominal, setNominal] = useState(() => formatNominal(String(value).replace(".", ",")));
  const inputRef = useRef<HTMLInputElement>(null);
  const cursorDigits = useRef<number | null>(null);

  useEffect(() => {
    setNominal(formatNominal(String(value).replace(".", ",")));
  }, [value]);

  useLayoutEffect(() => {
    if (cursorDigits.current === null || !inputRef.current) return;
    let position = 0;
    let digits = 0;
    while (position < nominal.length && digits < cursorDigits.current) {
      if (/\d/.test(nominal[position] ?? "")) digits++;
      position++;
    }
    inputRef.current.setSelectionRange(position, position);
    cursorDigits.current = null;
  }, [nominal]);

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    cursorDigits.current = (input.value.slice(0, input.selectionStart ?? input.value.length).match(/\d/g) ?? []).length;
    setNominal(formatNominal(input.value));
  };

  return { nominal, inputRef, onChange };
}

function SaldoAwalForm({
  value,
  onSave,
}: {
  value: SaldoAwal;
  onSave: (saldo: SaldoAwal) => void;
}) {
  const operasional = useSaldoAwalInput(value.operasional);
  const perawatan = useSaldoAwalInput(value.perawatan);
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const saldoOperasional = parseNominal(operasional.nominal);
    const saldoPerawatan = parseNominal(perawatan.nominal);
    if (
      operasional.nominal.trim() === "" || perawatan.nominal.trim() === ""
      || !Number.isFinite(saldoOperasional) || !Number.isFinite(saldoPerawatan)
    ) {
      setError("Isi kedua saldo dengan angka yang valid.");
      return;
    }
    setError("");
    onSave({ operasional: saldoOperasional, perawatan: saldoPerawatan });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Saldo Awal Operasional (Rp)
          <Input
            ref={operasional.inputRef}
            type="text"
            inputMode="decimal"
            value={operasional.nominal}
            onChange={operasional.onChange}
            className="mt-1"
            required
          />
        </label>
        <label className="block text-sm font-medium">
          Saldo Awal Perawatan (Rp)
          <Input
            ref={perawatan.inputRef}
            type="text"
            inputMode="decimal"
            value={perawatan.nominal}
            onChange={perawatan.onChange}
            className="mt-1"
            required
          />
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit">Simpan Saldo Awal</Button>
    </form>
  );
}

function Dashboard() {
  const { data, canEdit, updateSaldoAwal } = useLedger();
  const saldoAwal = bacaSaldoAwal(data);
  const hasil = hitungSaldoBerjalan(data);
  const kartuTerbaru = data.konsolidasi.kartu.at(-1);
  const laporanKartuTerbaru = new Set(kartuTerbaru?.laporanTerpilih ?? []);
  const laporanTerpilihTerbaru = data.periode.flatMap((periode) =>
    periode.laporan.filter((laporan) => laporanKartuTerbaru.has(laporan.id)).map((laporan) => ({ periode, laporan })),
  );
  const periodeUnik = [...new Set(laporanTerpilihTerbaru.map(({ periode }) => namaPeriode(periode)))];
  const pengeluaranTerbaru = [
    ...hasil.per.flatMap(({ periode }) =>
      periode.laporan.flatMap((laporan) => laporan.kategori.flatMap((kategori) =>
        kategori.operasional.map((tx) => ({
          ...tx,
          jenis: "Operasional Kategori",
          sumber: `${laporan.nama} · ${namaPeriode(periode)}`,
        })),
      )),
    ),
    ...hasil.biayaOperasional.map((tx) => ({
      ...tx,
      jenis: "Operasional Konsolidasi",
      sumber: "Seluruh kartu konsolidasi",
    })),
    ...hasil.pengeluaranPerawatan.map((tx) => ({
      ...tx,
      jenis: "Pengeluaran Perawatan",
      sumber: "Seluruh kartu konsolidasi",
    })),
  ].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 5);

  return (
    <>
      <PageTitle
        title="Ringkasan Combi"
        sub="Saldo berjalan menghitung saldo awal, seluruh laporan, pemasukan lainnya, biaya operasional, dan pengeluaran perawatan."
      />

      {canEdit && (
        <section className="mb-6 rounded-xl border bg-card p-4 shadow-xs" aria-labelledby="saldo-awal-dashboard">
          <div className="mb-4">
            <h2 id="saldo-awal-dashboard" className="font-semibold">Saldo Awal</h2>
            <p className="text-sm text-muted-foreground">
              Saldo ini tersimpan di akun dan dapat dipilih sebagai sumber saldo awal di Konsolidasi.
            </p>
          </div>
          <SaldoAwalForm value={saldoAwal} onSave={updateSaldoAwal} />
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard tone="main" label="Saldo Operasional Saat Ini" value={hasil.saldoOperasional} />
        <StatCard tone="main" label="Saldo Perawatan Saat Ini" value={hasil.saldoPerawatan} />
      </div>

      <section className="mt-6 grid gap-4 lg:grid-cols-2" aria-label="Rincian saldo berjalan">
        <div className="rounded-xl border bg-card shadow-xs">
          <h2 className="border-b p-4 font-semibold">Rincian Saldo Operasional</h2>
          <dl className="divide-y">
            <BalanceRow label="Saldo Awal Operasional" value={hasil.saldoAwal.operasional} />
            <BalanceRow label="Saldo Laporan Seluruh Periode" value={hasil.totalSaldoLaporan} />
            <BalanceRow label="Pemasukan Lainnya" value={hasil.totalPemasukanLainnya} />
            <BalanceRow label="Biaya Operasional" value={hasil.totalBiayaOperasional} />
            <BalanceRow label="Saldo Operasional Saat Ini" value={hasil.saldoOperasional} bold />
          </dl>
        </div>
        <div className="rounded-xl border bg-card shadow-xs">
          <h2 className="border-b p-4 font-semibold">Rincian Saldo Perawatan</h2>
          <dl className="divide-y">
            <BalanceRow label="Saldo Awal Perawatan" value={hasil.saldoAwal.perawatan} />
            <BalanceRow label="Dana Perawatan dari Seluruh Laporan" value={hasil.totalDanaPerawatan} />
            <BalanceRow label="Pengeluaran Perawatan" value={hasil.totalPengeluaranPerawatan} />
            <BalanceRow label="Saldo Perawatan Saat Ini" value={hasil.saldoPerawatan} bold />
          </dl>
        </div>
      </section>

      {kartuTerbaru ? (
        <section className="mt-6 rounded-xl border bg-card p-4 shadow-xs" aria-labelledby="kartu-dashboard">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="kartu-dashboard" className="font-semibold">Kartu Konsolidasi Terbaru · {kartuTerbaru.nama}</h2>
              <p className="text-sm text-muted-foreground">
                {laporanTerpilihTerbaru.length} laporan
                {periodeUnik.length ? ` · ${periodeUnik.join(", ")}` : " · Belum memilih laporan"}
              </p>
            </div>
            <Link to="/konsolidasi" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              Buka Konsolidasi
            </Link>
          </div>
        </section>
      ) : (
        <p className="mt-6 rounded-xl border bg-card p-4 text-sm text-muted-foreground">
          Belum ada kartu Konsolidasi. Saldo berjalan tetap mencakup saldo awal dan laporan yang tersedia.
        </p>
      )}

      <section className="mt-6 rounded-xl border bg-card shadow-xs" aria-labelledby="pengeluaran-terbaru">
        <div className="border-b p-4">
          <h2 id="pengeluaran-terbaru" className="font-semibold">Pengeluaran Terbaru</h2>
          <p className="text-sm text-muted-foreground">Maksimal 5 transaksi dari seluruh laporan dan kartu Konsolidasi.</p>
        </div>
        {pengeluaranTerbaru.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Belum ada pengeluaran.</p>
        ) : (
          <ul className="divide-y">
            {pengeluaranTerbaru.map((tx) => (
              <li key={`${tx.jenis}-${tx.id}`} className="grid gap-1 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate font-medium">{tx.keterangan}</p>
                  <p className="text-xs text-muted-foreground">{tx.jenis} · {tx.sumber}</p>
                </div>
                <div className="text-sm sm:text-right">
                  <p className="font-semibold tabular-nums">{rupiah(tx.nominal)}</p>
                  <p className="text-xs text-muted-foreground">
                    {tx.tanggal ? new Date(`${tx.tanggal}T00:00:00`).toLocaleDateString("id-ID") : "Tanggal tidak tersedia"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function BalanceRow({ label, value, bold = false }: { label: string; value: number; bold?: boolean }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3 text-sm ${bold ? "bg-muted/50 font-bold" : ""}`}>
      <dt>{label}</dt>
      <dd className={`tabular-nums ${value < 0 && bold ? "text-destructive" : ""}`}>{rupiah(value)}</dd>
    </div>
  );
}
