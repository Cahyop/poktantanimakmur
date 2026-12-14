import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { dataAwal, type KonsolidasiData, type KonsolidasiKartu, type LedgerData, type Periode } from "./ledger";
import { localStorageLedgerRepository, type LedgerRepository } from "./ledger-repository";

const kartuAwal: KonsolidasiKartu = {
  id: "loading",
  nama: "Konsolidasi A",
  laporanTerpilih: [],
  saldoTahunLaluManual: 0,
  biayaOperasional: [],
  perawatanCombi: [],
};
type Ctx = {
  data: LedgerData;
  ready: boolean;
  loaded: boolean;
  storageError: string | null;
  retryStorage: () => void;
  update: (fn: (d: LedgerData) => LedgerData) => void;
  updatePeriode: (id: string, fn: (p: Periode) => Periode) => void;
  updateKonsolidasi: (fn: (k: KonsolidasiData) => KonsolidasiData) => void;
  selected: Periode | null;
};
const LedgerCtx = createContext<Ctx | null>(null);

export function LedgerProvider({
  children,
  repository = localStorageLedgerRepository,
}: {
  children: ReactNode;
  repository?: LedgerRepository;
}) {
  const [data, setData] = useState<LedgerData>({ periode: [], selectedId: null,
    konsolidasi: { ...kartuAwal, kartu: [kartuAwal] } });
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const saveQueue = useRef(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setLoaded(false);
    setStorageError(null);
    const load = async () => {
      try {
        const saved = await repository.load();
        if (cancelled) return;
        setData(saved ?? dataAwal());
        setLoaded(true);
      } catch (error) {
        console.error("Gagal memuat data Ledger dari penyimpanan.", error);
        if (!cancelled) setStorageError("Data gagal dimuat dari penyimpanan. Data tidak diubah; silakan coba lagi.");
      } finally {
        if (!cancelled) setReady(true);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [repository, loadAttempt]);

  useEffect(() => {
    if (!ready || !loaded) return;
    const snapshot = data;
    const save = saveQueue.current.catch(() => undefined).then(() => repository.save(snapshot));
    saveQueue.current = save;
    void save.then(
      () => setStorageError(null),
      (error: unknown) => {
        console.error("Gagal menyimpan data Ledger.", error);
        setStorageError("Data gagal disimpan. Perubahan terakhir belum terjamin tersimpan; silakan coba lagi.");
      },
    );
  }, [data, ready, loaded, repository, saveAttempt]);

  const retryStorage = useCallback(() => {
    if (loaded) setSaveAttempt((attempt) => attempt + 1);
    else setLoadAttempt((attempt) => attempt + 1);
  }, [loaded]);

  const update = useCallback((fn: (d: LedgerData) => LedgerData) => setData(fn), []);
  const updatePeriode = useCallback(
    (id: string, fn: (p: Periode) => Periode) =>
      setData((d) => ({ ...d, periode: d.periode.map((p) => (p.id === id ? fn(p) : p)) })),
    [],
  );
  const updateKonsolidasi = useCallback(
    (fn: (k: KonsolidasiData) => KonsolidasiData) => setData((d) => {
      const konsolidasi = fn(d.konsolidasi);
      const aktif: KonsolidasiKartu = {
        id: konsolidasi.id,
        nama: konsolidasi.nama,
        laporanTerpilih: konsolidasi.laporanTerpilih,
        saldoTahunLaluManual: konsolidasi.saldoTahunLaluManual,
        biayaOperasional: konsolidasi.biayaOperasional,
        perawatanCombi: konsolidasi.perawatanCombi,
      };
      const kartu = konsolidasi.kartu.some((item) => item.id === aktif.id)
        ? konsolidasi.kartu.map((item) => item.id === aktif.id ? aktif : item)
        : [...konsolidasi.kartu, aktif];
      return { ...d, konsolidasi: { ...konsolidasi, kartu } };
    }),
    [],
  );
  const selected = data.periode.find((p) => p.id === data.selectedId) ?? null;

  return (
    <LedgerCtx.Provider value={{ data, ready, loaded, storageError, retryStorage, update, updatePeriode, updateKonsolidasi, selected }}>
      {children}
    </LedgerCtx.Provider>
  );
}

export function useLedger() {
  const c = useContext(LedgerCtx);
  if (!c) throw new Error("useLedger di luar LedgerProvider");
  return c;
}
