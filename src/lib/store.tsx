import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { dataAwal, migrasiData, type KonsolidasiData, type LedgerData, type Periode } from "./ledger";

const KEY = "combiledger:v1";
type Ctx = {
  data: LedgerData;
  ready: boolean;
  update: (fn: (d: LedgerData) => LedgerData) => void;
  updatePeriode: (id: string, fn: (p: Periode) => Periode) => void;
  updateKonsolidasi: (fn: (k: KonsolidasiData) => KonsolidasiData) => void;
  selected: Periode | null;
};
const LedgerCtx = createContext<Ctx | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LedgerData>({ periode: [], selectedId: null,
    konsolidasi: { laporanTerpilih: [], saldoTahunLaluManual: 0, biayaOperasional: [], perawatanCombi: [] } });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      setData(raw ? migrasiData(JSON.parse(raw) as LedgerData) : dataAwal());
    } catch {
      setData(dataAwal());
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(data));
  }, [data, ready]);

  const update = useCallback((fn: (d: LedgerData) => LedgerData) => setData(fn), []);
  const updatePeriode = useCallback(
    (id: string, fn: (p: Periode) => Periode) =>
      setData((d) => ({ ...d, periode: d.periode.map((p) => (p.id === id ? fn(p) : p)) })),
    [],
  );
  const updateKonsolidasi = useCallback(
    (fn: (k: KonsolidasiData) => KonsolidasiData) => setData((d) => ({ ...d, konsolidasi: fn(d.konsolidasi) })),
    [],
  );
  const selected = data.periode.find((p) => p.id === data.selectedId) ?? null;

  return (
    <LedgerCtx.Provider value={{ data, ready, update, updatePeriode, updateKonsolidasi, selected }}>
      {children}
    </LedgerCtx.Provider>
  );
}

export function useLedger() {
  const c = useContext(LedgerCtx);
  if (!c) throw new Error("useLedger di luar LedgerProvider");
  return c;
}
