import { Fragment, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FileSpreadsheet, History, Printer } from "lucide-react";
import { ExportIdentitasDialog, RiwayatExportDialog } from "@/components/ExportIdentitas";
import { ambilStatistikExport, catatExport } from "@/lib/export-log";
import { teksStatistikExport, type ExportFormat, type IdentitasExport } from "@/lib/export-rules";
import { PageTitle } from "@/components/common";
import { Button } from "@/components/ui/button";
import { denganKartuKonsolidasi, hitungArusKas, hitungKategori, hitungKonsolidasi, hitungKonsolidasiArusKas, hitungPeriode, namaPeriode, rupiah, type Tx } from "@/lib/ledger";
import { denganIdentitasCsv, konsolidasiToCsv, reportCashGroups, reportToCsv, type CashGroup, type ConsolidationRecapType, type ReportFormat, type ReportType } from "@/lib/csv";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/export")({
  head: () => ({ meta: [{ title: "Export — CombiLedger" },
    { name: "description", content: "Cetak dan ekspor rekap laporan terpilih, Biaya Operasional, dan Khusus Perawatan Combi." },
    { property: "og:title", content: "Export — CombiLedger" },
    { property: "og:description", content: "Cetak dan ekspor rekap laporan terpilih, Biaya Operasional, dan Khusus Perawatan Combi." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ExportPage,
});

const tgl = (s: string) => new Date(s).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
type ExportMode = "detail" | "rekap-operasional" | "detail-rekap-operasional" | "rekap-perawatan" | "detail-rekap-perawatan";

function RupiahText({ value }: { value: number }) {
  const formatted = rupiah(value);
  const prefix = formatted.startsWith("-") ? "-Rp" : "Rp";
  return (
    <span className="flex w-full items-center justify-between gap-1 whitespace-nowrap tabular-nums">
      <span>{prefix}</span>
      <span className="text-right">{formatted.slice(prefix.length).trim()}</span>
    </span>
  );
}

function RupiahOrEmpty({ value }: { value: number }) {
  return value === 0 ? null : <RupiahText value={value} />;
}

function TxPrint({ title, txs, showDate = true, showSequence = true }: { title: string; txs: Tx[]; showDate?: boolean; showSequence?: boolean }) {
  const columns = (showSequence ? 1 : 0) + (showDate ? 1 : 0) + 2;
  return (
    <table className="mb-3 w-full border-collapse text-xs">
      <thead><tr className="bg-muted"><th className="border p-1.5 text-left" colSpan={columns}>{title}</th></tr>
        <tr>{showSequence && <th className="border p-1.5 text-left">No.</th>}{showDate && <th className="border p-1.5 text-left">Tanggal</th>}<th className="border p-1.5 text-left">Keterangan</th><th className="border p-1.5 text-left">Nominal</th></tr></thead>
      <tbody>
        {txs.length === 0 && <tr><td className="border p-1.5 text-muted-foreground" colSpan={columns}>Tidak ada data</td></tr>}
        {txs.map((t, i) => <tr key={t.id}>{showSequence && <td className="border p-1.5">{i + 1}</td>}{showDate && <td className="border p-1.5">{tgl(t.tanggal)}</td>}<td className="border p-1.5">{t.keterangan}</td><td className="border p-1.5"><RupiahText value={t.nominal} /></td></tr>)}
        <tr className="font-semibold"><td className="border p-1.5" colSpan={columns - 1}>Total</td><td className="border p-1.5"><RupiahText value={txs.reduce((a, t) => a + t.nominal, 0)} /></td></tr>
      </tbody>
    </table>
  );
}

function Rows({ rows }: { rows: [string, number, boolean?][] }) {
  return (
    <table className="mb-3 w-full border-collapse text-xs"><tbody>
      {rows.map(([k, v, b]) => <tr key={k} className={b ? "bg-muted font-bold" : ""}><td className="border p-1.5">{k}</td><td className="border p-1.5"><RupiahText value={v} /></td></tr>)}
    </tbody></table>
  );
}

type ConsolidationCashFlow = ReturnType<typeof hitungKonsolidasiArusKas>;

function CashMetric({ label, value, wide = false }: { label: string; value: number; wide?: boolean }) {
  return (
    <div className={`min-w-0 rounded-md bg-muted/60 p-2 ${wide ? "col-span-2" : ""}`}>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="break-words text-sm font-semibold tabular-nums">{rupiah(value)}</p>
    </div>
  );
}

function MobileRupiah({ value, negative = false }: { value: number; negative?: boolean }) {
  return (
    <span className={`preview-rupiah ${negative ? "has-sign" : ""}`}>
      {negative && <span className="preview-sign">−</span>}
      <span className="preview-currency">Rp</span>
      <span className="preview-digits">{rupiah(Math.abs(value)).slice(2).trim()}</span>
    </span>
  );
}

function ReportSummaryMobile({
  groups,
  showDate,
  entryCount,
  total,
}: {
  groups: CashGroup[];
  showDate: boolean;
  entryCount: number;
  total: ReturnType<typeof hitungArusKas>;
}) {
  if (entryCount === 0) {
    return (
      <div className="summary-preview-mobile">
        <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">Tidak ada data.</p>
      </div>
    );
  }

  return (
    <div className="summary-preview-mobile">
      {groups.map((group) => {
        const incomes = group.entries.filter((entry) =>
          entry.jenis === "dana-perawatan" || (entry.jenis === "transaksi" && entry.pemasukan > 0),
        );
        const expenses = group.entries.filter((entry) =>
          entry.jenis === "transaksi" && entry.pengeluaran > 0,
        );
        const helper = group.entries.find((entry) => entry.jenis === "helper");
        const perawatan = group.entries.find((entry) => entry.jenis === "perawatan");

        return (
          <section key={group.id} className="preview-group">
            <h2 className="preview-group-title">{group.nama}</h2>
            <div className="preview-list">
              {incomes.map((entry, index) => (
                <div key={entry.id} className="preview-entry income">
                  <div className="preview-entry-left">
                    <span className="preview-number">{index + 1}.</span>
                    <span className="preview-description">{entry.keterangan}
                      {showDate && entry.tanggal && <time className="preview-entry-note">{tgl(entry.tanggal)}</time>}
                    </span>
                  </div>
                  <div className="preview-entry-right">
                    <span className="preview-kind">Pemasukan</span>
                    <MobileRupiah value={entry.pemasukan} />
                  </div>
                </div>
              ))}
              {incomes.length === 0 && <p className="preview-empty">Tidak ada pemasukan.</p>}
              <div className="preview-subtotal income">
                <strong>Jumlah Pemasukan</strong>
                <MobileRupiah value={group.subtotal.pemasukan} />
              </div>

              {expenses.map((entry, index) => (
                <div key={entry.id} className="preview-entry expense">
                  <div className="preview-entry-left">
                    <span className="preview-number">{index + 1}.</span>
                    <span className="preview-description">{entry.keterangan}
                      {showDate && entry.tanggal && <time className="preview-entry-note">{tgl(entry.tanggal)}</time>}
                    </span>
                  </div>
                  <div className="preview-entry-right">
                    <span className="preview-kind">Pengeluaran</span>
                    <MobileRupiah value={entry.pengeluaran} />
                  </div>
                </div>
              ))}
              {helper && (
                <div className="preview-entry expense preview-helper">
                  <div className="preview-entry-left">
                    <span className="preview-number">–</span>
                    <span className="preview-description">
                      {helper.keterangan}
                      <small className="preview-entry-note">Dihitung dari jumlah pemasukan {rupiah(group.subtotal.pemasukan)}</small>
                    </span>
                  </div>
                  <div className="preview-entry-right">
                    <span className="preview-kind">Pengeluaran</span>
                    <MobileRupiah value={helper.pengeluaran} />
                  </div>
                </div>
              )}
              {expenses.length === 0 && !helper && <p className="preview-empty">Tidak ada pengeluaran.</p>}
              <div className="preview-subtotal expense">
                <strong>Jumlah Pengeluaran</strong>
                <MobileRupiah value={group.subtotal.pengeluaran} />
              </div>
            </div>
            <div className="preview-balance">
              <h3 className="preview-balance-heading">Perhitungan Saldo</h3>
              {perawatan && (
                <div className="preview-balance-line before">
                  <span>Saldo Sebelum Perawatan</span>
                  <MobileRupiah value={group.subtotal.saldo} />
                </div>
              )}
              {perawatan && (
                <div className="preview-balance-line adjustment">
                  <span className="preview-balance-label">
                    {perawatan.keterangan}
                    <small className="preview-entry-note">Dihitung dari saldo sebelum perawatan</small>
                  </span>
                  <MobileRupiah value={perawatan.pengeluaran} negative />
                </div>
              )}
              <div className="preview-balance-line final">
                <span>Saldo Akhir</span>
                <MobileRupiah value={group.saldoAkhir} />
              </div>
            </div>
          </section>
        );
      })}
      <section className="preview-total-report">
        <h2>TOTAL LAPORAN</h2>
        <div className="preview-total-grid">
          <div className="preview-total-cell">
            <span>Total Pemasukan</span>
            <MobileRupiah value={total.totalPemasukan} />
          </div>
          <div className="preview-total-cell">
            <span>Total Pengeluaran</span>
            <MobileRupiah value={total.totalPengeluaran} />
          </div>
          <div className="preview-total-cell">
            <span>Saldo Bersih</span>
            <MobileRupiah value={total.saldoAkhir} />
          </div>
        </div>
      </section>
    </div>
  );
}

function CashTableMobile({
  groups,
  showDate,
  entryCount,
  total,
}: {
  groups: CashGroup[];
  showDate: boolean;
  entryCount: number;
  total: ReturnType<typeof hitungArusKas>;
}) {
  return (
    <table className="cash-table-mobile">
      <colgroup>
        <col className="cash-mobile-number-column" />
        <col />
        <col className="cash-mobile-amount-column" />
      </colgroup>
      <thead>
        <tr>
          <th>No.</th>
          <th>Keterangan</th>
          <th>Nominal</th>
        </tr>
      </thead>
      <tbody>
        {entryCount === 0 && <tr><td colSpan={3} className="text-center text-muted-foreground">Tidak ada data.</td></tr>}
        {groups.map((group) => {
          let nomor = 0;
          const transactions = group.entries.filter((entry) => entry.jenis === "transaksi");
          const helper = group.entries.find((entry) => entry.jenis === "helper");
          const perawatan = group.entries.find((entry) => entry.jenis === "perawatan");
          const danaPerawatan = group.entries.filter((entry) => entry.jenis === "dana-perawatan");

          return (
            <Fragment key={group.id}>
              <tr className="cash-mobile-group">
                <th colSpan={3}>{group.nama}</th>
              </tr>
              {transactions.map((entry) => (
                <tr key={entry.id}>
                  <td className="cash-mobile-number">{++nomor}</td>
                  <td>
                    {entry.keterangan}
                    {showDate && entry.tanggal && <time className="cash-mobile-date">{tgl(entry.tanggal)}</time>}
                  </td>
                  <td className="cash-mobile-amount">{rupiah(entry.pemasukan || entry.pengeluaran)}</td>
                </tr>
              ))}
              {helper && (
                <tr>
                  <td></td>
                  <td>{helper.keterangan}</td>
                  <td className="cash-mobile-amount">{rupiah(helper.pengeluaran)}</td>
                </tr>
              )}
              {danaPerawatan.map((entry) => (
                <tr key={entry.id}>
                  <td></td>
                  <td>{entry.keterangan}</td>
                  <td className="cash-mobile-amount">{rupiah(entry.pemasukan)}</td>
                </tr>
              ))}
              <tr className="cash-mobile-total">
                <th colSpan={2}>Jumlah</th>
                <td>{rupiah(group.subtotal.saldo)}</td>
              </tr>
              {perawatan && (
                <>
                  <tr>
                    <td></td>
                    <td>{perawatan.keterangan}</td>
                    <td className="cash-mobile-amount">{rupiah(perawatan.pengeluaran)}</td>
                  </tr>
                  <tr className="cash-mobile-balance">
                    <th colSpan={2}>Saldo Akhir</th>
                    <td>{rupiah(group.saldoAkhir)}</td>
                  </tr>
                </>
              )}
              {!perawatan && (
                <tr className="cash-mobile-balance">
                  <th colSpan={2}>Saldo Akhir</th>
                  <td>{rupiah(group.saldoAkhir)}</td>
                </tr>
              )}
            </Fragment>
          );
        })}
        {entryCount > 0 && groups.length > 0 && (
          <tr className="cash-mobile-balance">
            <th colSpan={2}>TOTAL LAPORAN</th>
            <td>{rupiah(total.saldoAkhir)}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

function ConsolidationCashPrint({ flow, showDate }: { flow: ConsolidationCashFlow; showDate: boolean }) {
  const columnCount = showDate ? 6 : 5;
  const groups: { name: string; rows: ConsolidationCashFlow["rows"] }[] = [];
  for (const row of flow.rows) {
    const activeGroup = groups.at(-1);
    if (activeGroup?.name === row.kelompok) activeGroup.rows.push(row);
    else groups.push({ name: row.kelompok, rows: [row] });
  }

  return (
    <>
      <table className="cash-desktop-only cash-report-table mb-3 w-full table-fixed border-collapse text-xs">
      <colgroup>
        <col style={{ width: "5%" }} />
        {showDate && <col style={{ width: "13%" }} />}
        <col style={{ width: showDate ? "32%" : "45%" }} />
        <col style={{ width: "16.66%" }} />
        <col style={{ width: "16.66%" }} />
        <col style={{ width: "16.66%" }} />
      </colgroup>
      <thead><tr className="bg-muted">
        <th className="border p-1.5 text-center">No.</th>
        {showDate && <th className="border p-1.5 text-left">Tanggal</th>}
        <th className="border p-1.5 text-left">Keterangan</th>
        <th className="border p-1.5 text-left">Pemasukan</th>
        <th className="border p-1.5 text-left">Pengeluaran</th>
        <th className="border p-1.5 text-left">Saldo</th>
      </tr></thead>
      <tbody>
        {flow.saldoAwal !== 0 && (
          <tr className="font-semibold">
            <td className="border p-1.5"></td>
            {showDate && <td className="border p-1.5"></td>}
            <td className="border p-1.5">{flow.labelSaldoAwal}</td>
            <td className="border p-1.5"></td>
            <td className="border p-1.5"></td>
            <td className="border p-1.5"><RupiahText value={flow.saldoAwal} /></td>
          </tr>
        )}
        {flow.rows.map((entry, i) => (
          <Fragment key={`${entry.id}-${i}`}>
            {(i === 0 || flow.rows[i - 1]?.kelompok !== entry.kelompok) && (
              <tr className="border-t-2 border-primary/30 bg-muted font-semibold">
                <td className="border p-1.5" colSpan={showDate ? 2 : 1}></td>
                <td className="border p-1.5" colSpan={columnCount - (showDate ? 2 : 1)}>{entry.kelompok}</td>
              </tr>
            )}
            <tr>
              <td className="border p-1.5 text-center">{entry.nomor}</td>
              {showDate && <td className="border p-1.5">{entry.tanggal ? tgl(entry.tanggal) : ""}</td>}
              <td className="break-words border p-1.5">{entry.keterangan}</td>
              <td className="border p-1.5">{entry.pemasukan ? <RupiahText value={entry.pemasukan} /> : ""}</td>
              <td className="border p-1.5">{entry.pengeluaran ? <RupiahText value={entry.pengeluaran} /> : ""}</td>
              <td className="border p-1.5"></td>
            </tr>
          </Fragment>
        ))}
      </tbody>
      <tbody className="cash-report-final-summary">
        <tr className="border-t-2 font-semibold">
          <td className="border p-1.5" colSpan={showDate ? 3 : 2}>Jumlah</td>
          <td className="border p-1.5"><RupiahOrEmpty value={flow.totalPemasukan} /></td>
          <td className="border p-1.5"><RupiahOrEmpty value={flow.totalPengeluaran} /></td>
          <td className="border p-1.5"><RupiahOrEmpty value={flow.saldoPerubahan} /></td>
        </tr>
        <tr className="font-bold">
          <td className="border p-1.5" colSpan={showDate ? 5 : 4}>Saldo Akhir</td>
          <td className="border p-1.5"><RupiahText value={flow.saldoAkhir} /></td>
        </tr>
      </tbody>
      </table>
      <div className="cash-mobile-only">
        {flow.saldoAwal !== 0 && <CashMetric label={flow.labelSaldoAwal} value={flow.saldoAwal} wide />}
        {groups.map((group) => (
          <section key={group.name} className="overflow-hidden rounded-lg border bg-card shadow-xs">
            <h3 className="border-b bg-muted/60 p-3 text-sm font-semibold">{group.name}</h3>
            <div className="divide-y">
              {group.rows.map((row) => (
                <article key={`${row.id}-${row.nomor}`} className="space-y-2 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>No. {row.nomor}</span>
                    {showDate && row.tanggal && <time>{tgl(row.tanggal)}</time>}
                  </div>
                  <p className="break-words text-sm font-medium">{row.keterangan}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {row.pemasukan !== 0 && <CashMetric label="Pemasukan" value={row.pemasukan} wide={row.pengeluaran === 0} />}
                    {row.pengeluaran !== 0 && <CashMetric label="Pengeluaran" value={row.pengeluaran} wide={row.pemasukan === 0} />}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
        <section className="rounded-lg border bg-card p-3 shadow-xs">
          <h3 className="mb-2 font-semibold">Ringkasan Saldo</h3>
          <div className="grid grid-cols-2 gap-2">
            <CashMetric label="Total Pemasukan" value={flow.totalPemasukan} />
            <CashMetric label="Total Pengeluaran" value={flow.totalPengeluaran} />
            <CashMetric label="Saldo Perubahan" value={flow.saldoPerubahan} />
            <CashMetric label="Saldo Akhir" value={flow.saldoAkhir} />
          </div>
        </section>
      </div>
    </>
  );
}

function ExportPage() {
  const { data, canEdit } = useLedger();
  const isMobile = useIsMobile();
  const periodeList = [...data.periode].sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan);
  const [exportMode, setExportMode] = useState<ExportMode>("detail");
  const [periodeId, setPeriodeId] = useState(data.selectedId ?? periodeList[0]?.id ?? "");
  const [reportType, setReportType] = useState<ReportType>("periode");
  const [format, setFormat] = useState<ReportFormat>("detail");
  const [formatManuallySelected, setFormatManuallySelected] = useState(false);
  const [showDate, setShowDate] = useState(true);
  const [paperSize, setPaperSize] = useState<"a4" | "f4">("a4");
  const [reportSelection, setReportSelection] = useState<string[] | null>(null);
  const [kartuEksporId, setKartuEksporId] = useState(data.konsolidasi.id);
  const queryClient = useQueryClient();
  const [dialogFormat, setDialogFormat] = useState<ExportFormat | null>(null);
  const [riwayatOpen, setRiwayatOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [identitasDokumen, setIdentitasDokumen] = useState<(IdentitasExport & { waktu: string }) | null>(null);
  useEffect(() => {
    if (isMobile && !formatManuallySelected) setFormat("detail");
  }, [isMobile, formatManuallySelected]);
  const kartuTersedia = data.konsolidasi.kartu.length > 0
    ? data.konsolidasi.kartu
    : [data.konsolidasi];
  const kartuEkspor = kartuTersedia.find((kartu) => kartu.id === kartuEksporId)
    ?? kartuTersedia.find((kartu) => kartu.id === data.konsolidasi.id)
    ?? kartuTersedia[0]!;
  const dataKonsolidasiEkspor = denganKartuKonsolidasi(data, kartuEkspor.id);
  const periode = periodeList.find((p) => p.id === periodeId) ?? periodeList[0] ?? null;
  const r = periode ? hitungPeriode(periode) : null;
  const rekap = hitungKonsolidasi(dataKonsolidasiEkspor);
  const laporanTersedia = periodeList.flatMap((p) => p.laporan.map((laporan) => ({ periode: p, laporan })));
  const semuaLaporanId = laporanTersedia.map(({ laporan }) => laporan.id);
  const laporanIdDipilih = (reportSelection ?? semuaLaporanId).filter((id) => semuaLaporanId.includes(id));
  const idLaporanSet = new Set(laporanIdDipilih);
  const laporanDipilih = laporanTersedia.filter(({ laporan }) => idLaporanSet.has(laporan.id));
  const periodeDipilih = [...new Set(laporanDipilih.map(({ periode: p }) => namaPeriode(p)))];
  const toggleLaporan = (id: string) => setReportSelection((current) => {
    const dipilih = current ?? semuaLaporanId;
    return dipilih.includes(id) ? dipilih.filter((item) => item !== id) : [...dipilih, id];
  });

  const csv = (identitas: (IdentitasExport & { waktu: string }) | null) => {
    if (!canExport) return;
    const csvDasar = exportMode === "detail"
      ? reportToCsv(data, reportType === "periode" ? periode : null, reportType, format, showDate, laporanIdDipilih)
      : konsolidasiToCsv(dataKonsolidasiEkspor, includeDetails, showDate, recapType, format);
    const csvContent = identitas ? denganIdentitasCsv(csvDasar, identitas) : csvDasar;
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = exportMode === "detail"
      ? `CombiLedger-${reportType}${reportType === "periode" && periode ? `-${periode.bulan}-${periode.tahun}` : ""}.csv`
      : `CombiLedger-${kartuEkspor.nama.trim() || "Konsolidasi"}-${recapType}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const reportTitle = reportType === "periode" ? "Laporan Periode" : reportType === "operasional" ? "Laporan Operasional" : "Laporan Perawatan";
  const singleReportName = reportType === "periode" && periode?.laporan.length === 1 ? periode.laporan[0]?.nama : null;
  const isConsolidationExport = exportMode !== "detail";
  const recapType: ConsolidationRecapType = exportMode.includes("perawatan") ? "perawatan" : "operasional";
  const includeDetails = exportMode.startsWith("detail-rekap");
  const consolidationCashFlow = isConsolidationExport ? hitungKonsolidasiArusKas(dataKonsolidasiEkspor, recapType) : null;
  const documentTitle = isConsolidationExport
    ? `CombiLedger — ${kartuEkspor.nama.trim() || "Konsolidasi"}`
    : `CombiLedger — ${singleReportName ?? reportTitle}`;
  const documentSubtitle = isConsolidationExport
    ? recapType === "operasional" ? "Rekap Operasional / Saldo Umum" : "Rekap Perawatan"
    : reportType === "periode"
      ? `${reportTitle}${periode ? ` · ${namaPeriode(periode)}` : ""}`
      : `${reportTitle} · ${laporanDipilih.length} laporan dari ${periodeDipilih.length} periode`;

  const cashGroups = reportCashGroups(data, reportType === "periode" ? periode : null, reportType, laporanIdDipilih);
  const cashEntryCount = cashGroups.reduce((total, group) => total + group.entries.length, 0);
  const cashEntries = cashGroups.flatMap((group) => group.entries);
  const cashFlow = hitungArusKas(cashEntries);
  const canExport = isConsolidationExport
    ? rekap.per.length > 0
    : reportType === "periode" ? periode !== null : laporanDipilih.length > 0;

  const laporanKey = isConsolidationExport
    ? `${exportMode}:${kartuEkspor.id}`
    : `detail:${reportType}:${reportType === "periode" ? periode?.id ?? "kosong" : "lintas-periode"}`;
  const statistik = useQuery({
    queryKey: ["export-statistik", laporanKey],
    queryFn: () => ambilStatistikExport(laporanKey),
  });
  const jalankanExport = async (identitas: IdentitasExport) => {
    const formatExport = dialogFormat;
    if (!formatExport || !canExport) return;
    setExportBusy(true);
    setExportError(null);
    try {
      await catatExport({
        laporanKey,
        judul: `${documentTitle} · ${documentSubtitle}`,
        format: formatExport,
        identitas,
        olehAdmin: canEdit,
      });
    } catch (error) {
      console.error("Gagal mencatat riwayat export.", error);
      setExportError("Export belum dicatat sehingga dibatalkan. Periksa koneksi lalu coba lagi.");
      setExportBusy(false);
      return;
    }
    void queryClient.invalidateQueries({ queryKey: ["export-statistik"] });
    void queryClient.invalidateQueries({ queryKey: ["export-riwayat"] });
    const tercantum = identitas.cantumkan
      ? { ...identitas, waktu: new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" }) }
      : null;
    flushSync(() => {
      setIdentitasDokumen(tercantum);
      setDialogFormat(null);
      setExportBusy(false);
    });
    if (formatExport === "csv") csv(tercantum);
    else window.print();
  };
  const bukaDialog = (formatExport: ExportFormat) => {
    setExportError(null);
    setDialogFormat(formatExport);
  };

  return (
    <>
      <div className="no-print">
        <PageTitle
          title={canEdit ? "Export Laporan" : "Pratinjau Laporan"}
          sub={canEdit ? "Pilih export detail atau rekap konsolidasi." : "Lihat pratinjau dan unduh laporan publik."}
        />
        <div className="mb-5 grid gap-3 rounded-xl border bg-card p-4 shadow-xs md:grid-cols-2 lg:grid-cols-6">
          <label className="text-sm font-medium">Jenis export
            <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={exportMode} onChange={(e) => setExportMode(e.target.value as ExportMode)}>
              <option value="detail">Laporan Detail</option>
              <option value="rekap-operasional">Rekap Operasional / Saldo Umum</option>
              <option value="detail-rekap-operasional">Detail + Rekap Operasional</option>
              <option value="rekap-perawatan">Rekap Perawatan</option>
              <option value="detail-rekap-perawatan">Detail + Rekap Perawatan</option>
            </select>
          </label>
          {isConsolidationExport && (
            <label className="text-sm font-medium">Pilih kartu konsolidasi
              <select
                className="mt-1 block w-full rounded-md border bg-background px-3 py-2"
                value={kartuEkspor.id}
                onChange={(event) => setKartuEksporId(event.target.value)}
              >
                {kartuTersedia.map((kartu, index) => (
                  <option key={kartu.id} value={kartu.id}>
                    {kartu.nama.trim() || `Konsolidasi ${index + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          {exportMode === "detail" && <label className="text-sm font-medium">Jenis laporan
            <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)}>
              <option value="periode">Laporan Periode</option>
              <option value="operasional">Laporan Operasional</option>
              <option value="perawatan">Laporan Perawatan</option>
            </select>
          </label>}
          {exportMode === "detail" && reportType === "periode" && <label className="text-sm font-medium">Periode
            <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={periode?.id ?? ""} onChange={(e) => setPeriodeId(e.target.value)}>
              {periodeList.length === 0 && <option value="">Belum ada periode</option>}
              {periodeList.map((p) => <option key={p.id} value={p.id}>{namaPeriode(p)}</option>)}
            </select>
          </label>}
          {(exportMode === "detail" || isConsolidationExport) && <label className="text-sm font-medium">
            {isConsolidationExport ? "Format rekap" : "Format"}
            <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={format} onChange={(e) => {
              setFormat(e.target.value as ReportFormat);
              setFormatManuallySelected(true);
            }}>
              <option value="detail">Format Ringkasan</option>
              <option value="kas">Format Kas</option>
            </select>
          </label>}
          {<label className="text-sm font-medium">Ukuran kertas
            <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={paperSize} onChange={(e) => setPaperSize(e.target.value as "a4" | "f4")}>
              <option value="a4">A4 (21 × 29,7 cm)</option>
              <option value="f4">F4 / Folio (21 × 33 cm)</option>
            </select>
          </label>}
          <label className="flex items-center gap-2 self-end rounded-md border px-3 py-2 text-sm font-medium">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={showDate} onChange={(e) => setShowDate(e.target.checked)} />
            Tampilkan tanggal
          </label>
        </div>
        {exportMode === "detail" && reportType !== "periode" && (
          <section className="mb-5 rounded-xl border bg-card shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
              <div>
                <h2 className="font-semibold">Laporan yang disertakan</h2>
                <p className="text-sm text-muted-foreground">{laporanDipilih.length} dari {laporanTersedia.length} laporan dipilih</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={laporanDipilih.length === laporanTersedia.length}
                  onClick={() => setReportSelection(semuaLaporanId)}>Pilih semua</Button>
                <Button size="sm" variant="outline" disabled={laporanDipilih.length === 0}
                  onClick={() => setReportSelection([])}>Kosongkan</Button>
              </div>
            </div>
            {laporanTersedia.length === 0 ? <p className="p-4 text-sm text-muted-foreground">Belum ada laporan untuk dipilih.</p> : (
              <div className="grid gap-5 p-4 md:grid-cols-2">
                {periodeList.map((p) => (
                  <fieldset key={p.id} className="min-w-0">
                    <legend className="mb-2 font-semibold text-primary">{namaPeriode(p)}</legend>
                    {p.laporan.length === 0 ? <p className="text-sm text-muted-foreground">Tidak ada laporan.</p> : (
                      <ul className="space-y-2">
                        {p.laporan.map((laporan) => (
                          <li key={laporan.id}>
                            <label className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${idLaporanSet.has(laporan.id) ? "bg-accent" : "bg-background"}`}>
                              <input type="checkbox" className="h-4 w-4 accent-primary" checked={idLaporanSet.has(laporan.id)}
                                aria-label={`Sertakan ${laporan.nama} ${namaPeriode(p)}`} onChange={() => toggleLaporan(laporan.id)} />
                              <span className="min-w-0 truncate text-sm font-medium">{laporan.nama}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </fieldset>
                ))}
              </div>
            )}
          </section>
        )}
        <div className="mb-3 flex flex-wrap gap-2">
          <Button disabled={!canExport} onClick={() => bukaDialog("pdf")}><Printer className="h-4 w-4" /> Export PDF / Cetak</Button>
          <Button variant="outline" disabled={!canExport} onClick={() => bukaDialog("csv")}><FileSpreadsheet className="h-4 w-4" /> Export Excel (CSV)</Button>
          {canEdit && <Button variant="outline" onClick={() => setRiwayatOpen(true)}><History className="h-4 w-4" /> Riwayat Export</Button>}
        </div>
        <p className="mb-6 text-sm font-medium" aria-live="polite">
          {statistik.data ? teksStatistikExport(statistik.data.jumlah, statistik.data.terakhir)
            : statistik.isError ? "Jumlah export belum bisa dimuat." : "Memuat jumlah export…"}
        </p>
        <ExportIdentitasDialog format={dialogFormat} isAdmin={canEdit} busy={exportBusy} error={exportError}
          onClose={() => setDialogFormat(null)} onSubmit={(identitas) => void jalankanExport(identitas)} />
        {canEdit && <RiwayatExportDialog open={riwayatOpen} onClose={() => setRiwayatOpen(false)} />}
        <p className="mb-2 text-sm text-muted-foreground">
          {isConsolidationExport
            ? `${documentSubtitle} memakai kartu ${kartuEkspor.nama} dengan ${rekap.per.length} laporan terpilih.`
            : "Pada dialog cetak, pilih “Simpan sebagai PDF”. Setiap baris format Kas diberi nomor urut otomatis."}
        </p>
      </div>
      <style>{`@page {
        size: ${paperSize === "f4" ? "210mm 330mm" : "A4"};
        margin: 8mm;
        @bottom-center {
          content: "Halaman " counter(page) " dari " counter(pages);
          color: #666;
          font-size: 8pt;
        }
      }`}</style>
      <article className={`print-area report-print-area overflow-x-auto rounded-xl border bg-card shadow-xs ${exportMode === "detail" ? "p-0 sm:p-6" : "p-4 sm:p-6"}`}>
        <header className={`mb-4 border-b-2 border-primary pb-3 text-center ${exportMode === "detail" ? "px-3 pt-4 sm:px-0 sm:pt-0" : ""}`}>
          <h1 className="text-2xl font-bold text-primary">{documentTitle}</h1>
          <p className="mt-1 text-base font-medium">{documentSubtitle}</p>
          {isConsolidationExport && rekap.per.length > 0 && (
            <p className="mx-auto mt-1 max-w-4xl text-sm">
              {rekap.per.map(({ periode: p, laporan }) => `${laporan.nama} — ${namaPeriode(p)}`).join(" · ")}
            </p>
          )}
          {canEdit && (
            <p className="mt-1 text-xs text-muted-foreground">
              Dicetak {new Date().toLocaleDateString("id-ID", { dateStyle: "long" })}
            </p>
          )}
          {identitasDokumen && (
            <p className="mt-1 text-xs">
              Diunduh oleh: <strong>{identitasDokumen.nama}</strong> — {identitasDokumen.instansi} · {identitasDokumen.waktu}
              {identitasDokumen.catatan ? ` · Catatan: ${identitasDokumen.catatan}` : ""}
            </p>
          )}
        </header>
        {exportMode === "detail" && reportType === "periode" && !periode && <p className="text-sm">Belum ada periode.</p>}
        {exportMode === "detail" && reportType !== "periode" && laporanDipilih.length === 0 && <p className="text-sm text-muted-foreground">Pilih laporan yang ingin disertakan.</p>}
        {isConsolidationExport && rekap.per.length === 0 && <p className="text-sm text-muted-foreground">Pilih laporan pada kartu {kartuEkspor.nama} di menu Konsolidasi, atau pilih kartu lain.</p>}
        {exportMode === "detail" && format === "kas" && (
          <>
          <table className="cash-desktop-only cash-report-table w-full table-fixed border-collapse text-xs">
            <colgroup>
              <col style={{ width: "7%" }} />
              {showDate && <col style={{ width: "14%" }} />}
              <col style={{ width: showDate ? "34%" : "48%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "15%" }} />
            </colgroup>
            <thead><tr className="bg-muted">
              <th className="border p-1.5 text-left">No.</th>
              {showDate && <th className="border p-1.5 text-left">Tanggal</th>}
              <th className="border p-1.5 text-left">Keterangan</th>
              <th className="border p-1.5 text-left">Pemasukan</th>
              <th className="border p-1.5 text-left">Pengeluaran</th>
              <th className="border p-1.5 text-left">Saldo</th>
            </tr></thead>
              {cashEntryCount === 0 && (
                <tbody>
                  <tr><td className="border p-2 text-muted-foreground" colSpan={showDate ? 6 : 5}>Tidak ada data</td></tr>
                </tbody>
              )}
              {cashGroups.map((group) => {
                let nomor = 0;
                return (
                  <Fragment key={group.id}>
                    <tbody>
                    <tr className="border-t-2 border-primary/30 bg-muted font-semibold">
                      <td className="border p-1.5" colSpan={showDate ? 6 : 5}>{group.nama}</td>
                    </tr>
                    {group.entries.filter((entry) => entry.jenis !== "perawatan").map((entry) => {
                      const nomorBaris = entry.jenis === "transaksi" ? ++nomor : "";
                      return <tr key={`${group.id}-${entry.id}`}>
                        <td className="border p-1.5 text-center">{nomorBaris}</td>
                        {showDate && <td className="border p-1.5">{entry.tanggal ? tgl(entry.tanggal) : ""}</td>}
                        <td className={`break-words border p-1.5 ${entry.jenis === "transaksi" && entry.pengeluaran > 0 ? "pl-6" : ""}`}>{entry.keterangan}</td>
                        <td className="border p-1.5">{entry.pemasukan ? <RupiahText value={entry.pemasukan} /> : ""}</td>
                        <td className="border p-1.5">{entry.pengeluaran ? <RupiahText value={entry.pengeluaran} /> : ""}</td>
                        <td className="whitespace-nowrap border p-1.5 text-left"></td>
                      </tr>;
                    })}
                  </tbody>
                  <tbody className="cash-report-final-summary">
                    <tr className="border-t font-semibold">
                      <td className="border p-1.5" colSpan={showDate ? 3 : 2}>Jumlah</td>
                      <td className="border p-1.5"><RupiahText value={group.subtotal.pemasukan} /></td>
                      <td className="border p-1.5"><RupiahText value={group.subtotal.pengeluaran} /></td>
                      <td className="border p-1.5"><RupiahText value={group.subtotal.saldo} /></td>
                    </tr>
                    {group.entries.filter((entry) => entry.jenis === "perawatan").map((entry) => (
                      <Fragment key={`${group.id}-${entry.id}`}>
                        <tr>
                          <td className="border p-1.5"></td>
                          {showDate && <td className="border p-1.5"></td>}
                          <td className="border p-1.5">{entry.keterangan}</td>
                          <td className="border p-1.5 text-left"></td>
                          <td className="border p-1.5"><RupiahText value={entry.pengeluaran} /></td>
                          <td className="border p-1.5 text-left"></td>
                        </tr>
                        <tr className="font-bold">
                          <td className="border p-1.5" colSpan={showDate ? 5 : 4}>Saldo Akhir</td>
                          <td className="border p-1.5"><RupiahText value={group.saldoAkhir} /></td>
                        </tr>
                      </Fragment>
                    ))}
                  </tbody>
                </Fragment>
              );
            })}
            {cashEntryCount > 0 && cashGroups.length > 1 && (
              <tbody className="cash-report-final-summary">
                <tr className="border-t-2 font-bold"><td className="border p-1.5" colSpan={showDate ? 3 : 2}>TOTAL LAPORAN</td><td className="border p-1.5"><RupiahText value={cashFlow.totalPemasukan} /></td><td className="border p-1.5"><RupiahText value={cashFlow.totalPengeluaran} /></td><td className="border p-1.5"><RupiahText value={cashFlow.saldoAkhir} /></td></tr>
              </tbody>
            )}
          </table>
          <CashTableMobile
            groups={cashGroups}
            showDate={showDate}
            entryCount={cashEntryCount}
            total={cashFlow}
          />
          </>
        )}
        {exportMode === "detail" && periode && format === "detail" && reportType === "periode" && r && (
          r.per.map(({ laporan: l, hasil: h }) => (
            <section key={l.id} className="summary-desktop-only mb-5">
              <h2 className="mb-2 font-bold">{l.nama}</h2>
              {h.kategori.map(({ kategori: k, hasil: kh }) => (
                <section key={k.id} className="mb-4 break-inside-avoid-page">
                  <h3 className="mb-2 font-semibold">{k.nama} <span className="text-xs font-normal text-muted-foreground">(Helper {k.persenHelper}% · Perawatan {k.persenPerawatan}%)</span></h3>
                  <TxPrint title="Pemasukan" txs={k.pemasukan} showDate={showDate} />
                  <TxPrint title="Biaya Operasional Kategori" txs={k.operasional} showDate={showDate} />
                  <Rows rows={[["Gross", kh.gross], ["Biaya Operasional Kategori", kh.operasional], ["Helper", kh.helper], ["After", kh.after, true], ["Perawatan", kh.perawatan], ["Saldo Akhir Kategori", kh.saldoAkhir, true]]} />
                </section>
              ))}
              <h3 className="mb-2 font-semibold">Total {l.nama}</h3>
              <Rows rows={[["Gross", h.gross], ["Biaya Operasional Kategori", h.operasional], ["Helper", h.helper], ["After", h.after, true], ["Perawatan", h.perawatan], ["Saldo Akhir Laporan", h.saldoAkhir, true]]} />
            </section>
          ))
        )}
        {exportMode === "detail" && format === "detail" && reportType === "operasional" && (
          laporanDipilih.map(({ periode: p, laporan: l }) => (
            <section key={l.id} className="summary-desktop-only mb-5 break-inside-avoid-page">
              <h2 className="mb-2 font-bold">{l.nama} <span className="font-normal">— {namaPeriode(p)}</span></h2>
              {l.kategori.map((k) => (
                <div key={k.id}>
                  <h3 className="mb-2 font-semibold">{k.nama}</h3>
                  <TxPrint title="Pemasukan" txs={k.pemasukan} showDate={showDate} />
                  <TxPrint title="Biaya Operasional" txs={k.operasional} showDate={showDate} />
                </div>
              ))}
            </section>
          ))
        )}
        {exportMode === "detail" && format === "detail" && reportType === "perawatan" && (
          laporanDipilih.map(({ periode: p, laporan: l }) => (
            <section key={l.id} className="summary-desktop-only mb-5 break-inside-avoid-page">
              <h2 className="mb-2 font-bold">{l.nama} <span className="font-normal">— {namaPeriode(p)}</span></h2>
              <Rows rows={l.kategori.map((k) => [`Dana Perawatan ${k.nama}`, hitungKategori(k).perawatan])} />
            </section>
          ))
        )}
        {exportMode === "detail" && format === "detail" && canExport && (
          <ReportSummaryMobile
            groups={cashGroups}
            showDate={showDate}
            entryCount={cashEntryCount}
            total={cashFlow}
          />
        )}
        {includeDetails && rekap.per.map(({ periode: p, laporan, hasil }) => (
          <section key={laporan.id} className="mb-6 break-inside-avoid-page">
            <h2 className="mb-3 text-lg font-bold">{laporan.nama} <span className="font-normal">— {namaPeriode(p)}</span></h2>
            {hasil.kategori.map(({ kategori, hasil: kh }) => (
              <section key={kategori.id} className="mb-4">
                <h3 className="mb-2 font-semibold">{kategori.nama}</h3>
                <TxPrint title="Pemasukan" txs={kategori.pemasukan} showDate={showDate} />
                <TxPrint title="Biaya Operasional Kategori" txs={kategori.operasional} showDate={showDate} />
                <Rows rows={[
                  ["Gross", kh.gross], ["Biaya Operasional Kategori", kh.operasional], ["Helper", kh.helper],
                  ["After", kh.after, true], ["Perawatan", kh.perawatan], ["Saldo Akhir Kategori", kh.saldoAkhir, true],
                ]} />
              </section>
            ))}
            <Rows rows={[
              ["Gross Laporan", hasil.gross], ["Biaya Operasional Kategori", hasil.operasional],
              ["Helper", hasil.helper], ["Perawatan", hasil.perawatan], ["Saldo Akhir Laporan", hasil.saldoAkhir, true],
            ]} />
          </section>
        ))}
        {isConsolidationExport && rekap.per.length > 0 && (
          recapType === "operasional" ? (
            <section className="mb-6">
              <h2 className="mb-3 text-lg font-bold text-primary">Rekap Saldo Umum</h2>
              {format === "kas" && consolidationCashFlow ? (
                <ConsolidationCashPrint flow={consolidationCashFlow} showDate={showDate} />
              ) : (
                <>
                  <Rows rows={[
                    [rekap.sumberSaldoAwal === "master" ? "Saldo Awal" : "Saldo Tahun Lalu", rekap.saldoTahunLalu],
                    ...rekap.rincianSaldoLaporanPeriode.map(({ periode: p, laporan, kategori, nominal }) =>
                      [`${laporan.nama} — ${kategori.nama} — ${namaPeriode(p)}`, nominal] as [string, number]),
                    ["Saldo Laporan Terpilih", rekap.saldoLaporanPeriode, true],
                    ["Pemasukan Lainnya Konsolidasi", rekap.totalPemasukanLainnya],
                    ["Biaya Operasional Konsolidasi", rekap.totalBiayaOperasional],
                    ["Saldo Akhir Umum", rekap.saldoAkhir, true],
                  ]} />
                  <TxPrint title="Rincian Pemasukan Lainnya Konsolidasi" txs={dataKonsolidasiEkspor.konsolidasi.pemasukanLainnya ?? []} showDate={showDate} />
                  <TxPrint title="Rincian Biaya Operasional Konsolidasi" txs={dataKonsolidasiEkspor.konsolidasi.biayaOperasional} showDate={showDate} />
                </>
              )}
            </section>
          ) : (
            <section>
              <h2 className="mb-3 text-lg font-bold text-primary">Rekap Perawatan</h2>
              {format === "kas" && consolidationCashFlow ? (
                <ConsolidationCashPrint flow={consolidationCashFlow} showDate={showDate} />
              ) : (
                <>
                  <Rows rows={[
                    ...rekap.rincianPerawatan.map(({ periode: p, laporan, kategori, nominal }) =>
                      [`${laporan.nama} — ${kategori.nama} — ${namaPeriode(p)}`, nominal] as [string, number]),
                      ...(rekap.saldoAwalPerawatan !== 0 ? [["Saldo Awal Perawatan", rekap.saldoAwalPerawatan] as [string, number]] : []),
                    ["Total Dana Perawatan", rekap.totalPerawatanCombi, true],
                    ["Pengeluaran Khusus Perawatan Combi", rekap.totalPengeluaranPerawatan],
                    ["Saldo Akhir Khusus Perawatan", rekap.saldoAkhirPerawatan, true],
                  ]} />
                  <TxPrint title="Rincian Pengeluaran Khusus Perawatan Combi" txs={dataKonsolidasiEkspor.konsolidasi.perawatanCombi} showDate={showDate} />
                </>
              )}
            </section>
          )
        )}
      </article>
    </>
  );
}
