import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { rupiah, sum, uid, type Tx } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-primary">{title}</h1>
        {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, tone }: { label: string; value: number; tone?: "main" }) {
  return (
    <div className={`rounded-xl border p-4 shadow-xs ${tone === "main" ? "bg-primary text-primary-foreground" : "bg-card"}`}>
      <div className={`text-xs font-medium ${tone === "main" ? "opacity-80" : "text-muted-foreground"}`}>{label}</div>
      <div className={`mt-1 break-words text-lg font-bold sm:text-xl ${value < 0 ? "text-destructive" : ""}`}>{rupiah(value)}</div>
    </div>
  );
}

export function NeedPeriode({ children }: { children: ReactNode }) {
  const { selected, canEdit } = useLedger();
  if (!selected)
    return (
      <div className="rounded-xl border bg-card p-8 text-center">
        <p className={canEdit ? "mb-4 text-muted-foreground" : "text-muted-foreground"}>
          {canEdit ? "Belum ada periode yang dipilih." : "Belum ada data periode yang dipublikasikan."}
        </p>
        {canEdit && <Button asChild><Link to="/periode">Buat Periode</Link></Button>}
      </div>
    );
  return <>{children}</>;
}

export function ConfirmDelete({ what, onConfirm, trigger }: { what: string; onConfirm: () => void; trigger?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span onClick={() => setOpen(true)}>
        {trigger ?? (
          <Button size="icon" variant="ghost" aria-label={`Hapus ${what}`} className="text-destructive">
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </span>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus data?</AlertDialogTitle>
            <AlertDialogDescription>“{what}” akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onConfirm}>Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

const formatNominal = (value: string) => {
  const cleaned = value.replace(/[^\d,]/g, "");
  const commaIndex = cleaned.indexOf(",");
  const integer = commaIndex === -1 ? cleaned : cleaned.slice(0, commaIndex);
  const decimal = commaIndex === -1 ? "" : `,${cleaned.slice(commaIndex + 1).replace(/,/g, "")}`;
  return `${integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${decimal}`;
};

function TxForm({ open, onOpenChange, initial, title, onSave }: {
  open: boolean; onOpenChange: (o: boolean) => void; initial: Tx | null; title: string; onSave: (t: Tx) => void;
}) {
  const [tanggal, setTanggal] = useState(initial?.tanggal ?? today());
  const [ket, setKet] = useState(initial?.keterangan ?? "");
  const [nom, setNom] = useState(initial ? formatNominal(String(initial.nominal).replace(".", ",")) : "");
  const [err, setErr] = useState("");
  const nominalInput = useRef<HTMLInputElement>(null);
  const cursorDigits = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (cursorDigits.current === null || !nominalInput.current) return;
    let position = 0;
    let digits = 0;
    while (position < nom.length && digits < cursorDigits.current) {
      if (/\d/.test(nom[position] ?? "")) digits++;
      position++;
    }
    nominalInput.current.setSelectionRange(position, position);
    cursorDigits.current = null;
  }, [nom]);
  const submit = () => {
    const n = Number(nom.replace(/\./g, "").replace(",", "."));
    if (!tanggal) return setErr("Tanggal wajib diisi.");
    if (!ket.trim()) return setErr("Keterangan wajib diisi.");
    if (nom.trim() === "" || !Number.isFinite(n) || n < 0) return setErr("Nominal harus angka dan tidak boleh negatif.");
    onSave({ id: initial?.id ?? uid(), tanggal, keterangan: ket.trim(), nominal: n });
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <label className="block text-sm font-medium">Tanggal
            <Input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="mt-1" />
          </label>
          <label className="block text-sm font-medium">Keterangan
            <Input value={ket} onChange={(e) => setKet(e.target.value)} className="mt-1" placeholder="Contoh: Solar" />
          </label>
          <label className="block text-sm font-medium">Nominal (Rp)
            <Input ref={nominalInput} type="text" inputMode="decimal" value={nom} onChange={(e) => {
              const input = e.currentTarget;
              cursorDigits.current = (input.value.slice(0, input.selectionStart ?? input.value.length).match(/\d/g) ?? []).length;
              setNom(formatNominal(input.value));
            }} className="mt-1" placeholder="0" />
          </label>
          {err && <p className="text-sm text-destructive">{err}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TxTable({ title, items, onChange }: { title: string; items: Tx[]; onChange: (txs: Tx[]) => void }) {
  const { canEdit } = useLedger();
  const [editing, setEditing] = useState<Tx | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  const openForm = (t: Tx | null) => { setEditing(t); setKey((k) => k + 1); setOpen(true); };
  const sorted = [...items].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  return (
    <section className="rounded-xl border bg-card shadow-xs">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b p-4">
        <h3 className="truncate font-semibold">{title}</h3>
        {canEdit && <Button size="sm" onClick={() => openForm(null)}><Plus className="h-4 w-4" /> Tambah</Button>}
      </div>
      {items.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Belum ada transaksi.</p>
      ) : (
        <ul className="divide-y">
          {sorted.map((t) => (
            <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{t.keterangan}</div>
                <div className="text-xs text-muted-foreground">{new Date(t.tanggal).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</div>
              </div>
              <div className="flex items-center gap-1">
                <span className="mr-2 text-sm font-semibold tabular-nums">{rupiah(t.nominal)}</span>
                {canEdit && <>
                  <Button size="icon" variant="ghost" aria-label={`Edit ${t.keterangan}`} onClick={() => openForm(t)}><Pencil className="h-4 w-4" /></Button>
                  <ConfirmDelete what={t.keterangan} onConfirm={() => onChange(items.filter((x) => x.id !== t.id))} />
                </>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-between border-t bg-muted/50 px-4 py-3 text-sm font-semibold">
        <span>Total</span><span className="tabular-nums">{rupiah(sum(items))}</span>
      </div>
      {canEdit && <TxForm key={key} open={open} onOpenChange={setOpen} initial={editing}
        title={editing ? `Edit ${title}` : `Tambah ${title}`}
        onSave={(t) => onChange(editing ? items.map((x) => (x.id === t.id ? t : x)) : [...items, t])} />}
    </section>
  );
}
