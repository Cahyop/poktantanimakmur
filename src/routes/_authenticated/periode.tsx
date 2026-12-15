import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { ConfirmDelete, PageTitle } from "@/components/common";
import { LaporanWorkspace } from "@/components/LaporanWorkspace";
import { Button } from "@/components/ui/button";
import { BULAN, namaPeriode, uid } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/periode")({
  head: () => ({ meta: [{ title: "Periode & Laporan — CombiLedger" },
    { name: "description", content: "Kelola periode serta laporan pekerjaan dan transaksi di dalamnya." },
    { property: "og:title", content: "Periode & Laporan — CombiLedger" },
    { property: "og:description", content: "Kelola periode serta laporan pekerjaan dan transaksi di dalamnya." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PeriodePage,
});

function PeriodePage() {
  const { data, update, canEdit } = useLedger();
  const now = new Date();
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(String(now.getFullYear()));
  const [err, setErr] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editBulan, setEditBulan] = useState(1);
  const [editTahun, setEditTahun] = useState("");
  const [editErr, setEditErr] = useState("");
  const [detailTerbuka, setDetailTerbuka] = useState(true);
  const list = [...data.periode].sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan);
  const periodeDipilih = data.periode.find((p) => p.id === data.selectedId) ?? null;

  const tambah = () => {
    const tahunAngka = Number(tahun);
    if (!/^\d{4}$/.test(tahun) || !Number.isInteger(tahunAngka) || tahunAngka < 2000 || tahunAngka > 2100) {
      return setErr("Tahun harus berupa angka antara 2000 dan 2100.");
    }
    if (data.periode.some((p) => p.bulan === bulan && p.tahun === tahunAngka)) return setErr("Periode tersebut sudah ada.");
    const id = uid();
    update((d) => ({ ...d, periode: [...d.periode, { id, bulan, tahun: tahunAngka, laporan: [], pengeluaranGabungan: [] }], selectedId: id }));
    setDetailTerbuka(true);
    setErr("");
  };

  const mulaiEdit = (p: (typeof data.periode)[number]) => {
    setEditId(p.id);
    setEditBulan(p.bulan);
    setEditTahun(String(p.tahun));
    setEditErr("");
  };

  const simpanEdit = (p: (typeof data.periode)[number]) => {
    const tahunAngka = Number(editTahun);
    if (!/^\d{4}$/.test(editTahun) || !Number.isInteger(tahunAngka) || tahunAngka < 2000 || tahunAngka > 2100) {
      return setEditErr("Tahun harus berupa angka antara 2000 dan 2100.");
    }
    if (data.periode.some((item) => item.id !== p.id && item.bulan === editBulan && item.tahun === tahunAngka)) {
      return setEditErr("Periode tersebut sudah ada.");
    }
    update((d) => ({
      ...d,
      periode: d.periode.map((item) => item.id === p.id ? { ...item, bulan: editBulan, tahun: tahunAngka } : item),
    }));
    setEditId(null);
    setEditErr("");
  };

  return (
    <>
      <PageTitle title="Periode & Laporan" sub={canEdit
        ? "Pilih kartu periode untuk melihat dan mengelola laporan pekerjaan di dalamnya."
        : "Pilih periode untuk melihat laporan pekerjaan di dalamnya."} />
      {canEdit && <div className="mb-6 rounded-xl border bg-card p-4 shadow-xs">
        <h2 className="mb-3 font-semibold">Buat Periode Baru</h2>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
          <label className="text-sm font-medium">Bulan
            <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={bulan} onChange={(e) => setBulan(Number(e.target.value))}>
              {BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Tahun
            <input type="text" inputMode="numeric" maxLength={4} className="mt-1 block w-full rounded-md border bg-background px-3 py-2 sm:w-28" value={tahun}
              onChange={(e) => {
                if (/^\d{0,4}$/.test(e.target.value)) {
                  setTahun(e.target.value);
                  setErr("");
                }
              }} />
          </label>
          <Button className="col-span-2" onClick={tambah}>Tambah Periode</Button>
        </div>
        {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      </div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => {
          const aktif = p.id === data.selectedId;
          return (
            <div key={p.id} className={`rounded-xl border bg-card p-4 shadow-xs ${aktif ? "ring-2 ring-primary" : ""}`}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <div className="truncate text-lg font-semibold">{namaPeriode(p)}</div>
                  <div className="text-xs text-muted-foreground">{p.laporan.length} laporan · {p.pengeluaranGabungan.length} pengeluaran gabungan</div>
                </div>
                <div className="flex gap-1">
                  {canEdit && <Button size="sm" variant="outline" onClick={() => mulaiEdit(p)}>Ubah</Button>}
                  {canEdit && <ConfirmDelete what={`Periode ${namaPeriode(p)}`} onConfirm={() => update((d) => {
                    const periode = d.periode.filter((x) => x.id !== p.id);
                    const ids = new Set(periode.flatMap((x) => x.laporan.map((l) => l.id)));
                    return { ...d, periode, selectedId: d.selectedId === p.id ? (periode[0]?.id ?? null) : d.selectedId,
                      konsolidasi: { ...d.konsolidasi, laporanTerpilih: d.konsolidasi.laporanTerpilih.filter((id) => ids.has(id)) } };
                  })} />}
                </div>
              </div>
              {canEdit && editId === p.id && (
                <div className="mt-3 rounded-lg bg-muted/50 p-3">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-sm font-medium">Bulan
                      <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={editBulan} onChange={(e) => setEditBulan(Number(e.target.value))}>
                        {BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
                      </select>
                    </label>
                    <label className="text-sm font-medium">Tahun
                      <input type="text" inputMode="numeric" maxLength={4} className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={editTahun}
                        onChange={(e) => {
                          if (/^\d{0,4}$/.test(e.target.value)) {
                            setEditTahun(e.target.value);
                            setEditErr("");
                          }
                        }} />
                    </label>
                  </div>
                  {editErr && <p className="mt-2 text-sm text-destructive">{editErr}</p>}
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" onClick={() => simpanEdit(p)}>Simpan</Button>
                    <Button size="sm" variant="outline" onClick={() => { setEditId(null); setEditErr(""); }}>Batal</Button>
                  </div>
                </div>
              )}
              <Button className="mt-3 w-full" variant={aktif && detailTerbuka ? "secondary" : "outline"}
                aria-expanded={aktif ? detailTerbuka : false}
                onClick={() => {
                  if (aktif) {
                    setDetailTerbuka((open) => !open);
                  } else {
                    update((d) => ({ ...d, selectedId: p.id }));
                    setDetailTerbuka(true);
                  }
                }}>
                {aktif && detailTerbuka
                  ? <><ChevronUp className="h-4 w-4" /> Tutup Detail</>
                  : <><ChevronDown className="h-4 w-4" /> {aktif ? "Buka Detail" : "Lihat Detail"}</>}
              </Button>
            </div>
          );
        })}
      </div>
      {list.length === 0 && (
        <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">
          {canEdit ? "Belum ada periode. Tambahkan periode baru untuk mulai mencatat laporan." : "Belum ada periode yang dipublikasikan."}
        </p>
      )}
      {periodeDipilih && detailTerbuka ? (
        <LaporanWorkspace key={periodeDipilih.id} periode={periodeDipilih} />
      ) : data.periode.length > 0 ? (
        <p className="mt-6 rounded-xl border bg-card p-6 text-center text-muted-foreground">
          {periodeDipilih ? `Detail ${namaPeriode(periodeDipilih)} ditutup.` : "Pilih kartu periode untuk membuka laporan pekerjaan."}
        </p>
      ) : null}
    </>
  );
}
