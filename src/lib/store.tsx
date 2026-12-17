import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { bacaSaldoAwal, dataAwal, type KonsolidasiData, type KonsolidasiKartu, type LedgerData, type Periode, type SaldoAwal } from "./ledger";
import type { LedgerRepository } from "./ledger-repository";
import { CloudLedgerRepository } from "./cloud-ledger-repository";
import { PublicLedgerRepository } from "./public-ledger-repository";
import { useAuth } from "./auth";

const kartuAwal: KonsolidasiKartu = {
  id: "loading",
  nama: "Konsolidasi A",
  laporanTerpilih: [],
  saldoTahunLaluManual: 0,
  biayaOperasional: [],
  pemasukanLainnya: [],
  perawatanCombi: [],
};
const dataKosong = (): LedgerData => ({
  periode: [],
  selectedId: null,
  konsolidasi: { ...kartuAwal, kartu: [] },
});
type Ctx = {
  data: LedgerData;
  ready: boolean;
  loaded: boolean;
  storageError: string | null;
  canEdit: boolean;
  retryStorage: () => void;
  dataBaru: boolean;
  muatDataBaru: () => void;
  update: (fn: (d: LedgerData) => LedgerData) => void;
  updatePeriode: (id: string, fn: (p: Periode) => Periode) => void;
  updateKonsolidasi: (fn: (k: KonsolidasiData) => KonsolidasiData) => void;
  updateSaldoAwal: (saldoAwal: Partial<SaldoAwal>) => void;
  selected: Periode | null;
};
const LedgerCtx = createContext<Ctx | null>(null);

export function LedgerProvider({
  children,
  repository: injectedRepository,
}: {
  children: ReactNode;
  repository?: LedgerRepository;
}) {
  const { user, loading: authLoading } = useAuth();
  const canEdit = user?.app_metadata["role"] === "admin";
  const cloudRepository = useMemo(
    () => user ? new CloudLedgerRepository(user.id) : null,
    [user],
  );
  const publicRepository = useMemo(() => new PublicLedgerRepository(), []);
  const repository: LedgerRepository | null = injectedRepository ?? (
    authLoading ? null : canEdit ? cloudRepository : publicRepository
  );
  const [data, setData] = useState<LedgerData>(dataKosong);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const saveQueue = useRef(Promise.resolve());
  const [dataBaru, setDataBaru] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setLoaded(false);
    setStorageError(null);
    setDataBaru(false);
    if (!repository) {
      setData(dataKosong());
      setReady(!authLoading);
      return () => { cancelled = true; };
    }
    const load = async () => {
      try {
        const saved = await repository.load();
        if (cancelled) return;
        setData(saved ?? (canEdit ? dataAwal() : dataKosong()));
        setLoaded(true);
      } catch (error) {
        console.error("Gagal memuat data Ledger dari penyimpanan.", error);
        if (!cancelled) setStorageError("Data gagal dimuat dari akun online. Data tidak diubah; periksa koneksi lalu coba lagi.");
      } finally {
        if (!cancelled) setReady(true);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [repository, loadAttempt, authLoading, canEdit]);

  useEffect(() => {
    if (!ready || !loaded || !repository || !canEdit) return;
    const snapshot = data;
    const save = saveQueue.current.catch(() => undefined).then(() => repository.save(snapshot));
    saveQueue.current = save;
    void save.then(
      () => setStorageError(null),
      (error: unknown) => {
        console.error("Gagal menyimpan data Ledger.", error);
        setStorageError("Perubahan belum tersimpan online. Cache perangkat sudah diperbarui; periksa koneksi lalu tekan Coba lagi.");
      },
    );
  }, [data, ready, loaded, repository, saveAttempt, canEdit]);

  // Pengunjung (hanya-baca): periksa berkala apakah admin sudah memperbarui data.
  useEffect(() => {
    if (canEdit || !loaded || dataBaru || !repository?.adaDataBaru) return;
    let cancelled = false;
    const periksa = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const baru = await repository.adaDataBaru?.();
        if (baru && !cancelled) setDataBaru(true);
      } catch (error) {
        console.warn("Pemeriksaan data baru gagal; akan dicoba lagi.", error);
      }
    };
    const timer = window.setInterval(() => void periksa(), 60_000);
    const saatTerlihat = () => void periksa();
    document.addEventListener("visibilitychange", saatTerlihat);
    window.addEventListener("focus", saatTerlihat);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", saatTerlihat);
      window.removeEventListener("focus", saatTerlihat);
    };
  }, [canEdit, loaded, dataBaru, repository]);

  const muatDataBaru = useCallback(() => setLoadAttempt((attempt) => attempt + 1), []);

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
  const updateSaldoAwal = useCallback(
    (saldoAwal: Partial<SaldoAwal>) =>
      setData((d) => ({ ...d, saldoAwal: { ...bacaSaldoAwal(d), ...saldoAwal } })),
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
        pemasukanLainnya: konsolidasi.pemasukanLainnya ?? [],
        perawatanCombi: konsolidasi.perawatanCombi,
        ...(konsolidasi.sumberSaldoAwal ? { sumberSaldoAwal: konsolidasi.sumberSaldoAwal } : {}),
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
    <LedgerCtx.Provider value={{ data, ready, loaded, storageError, canEdit, retryStorage, dataBaru, muatDataBaru, update, updatePeriode, updateKonsolidasi, updateSaldoAwal, selected }}>
      {children}
    </LedgerCtx.Provider>
  );
}

export function useLedger() {
  const c = useContext(LedgerCtx);
  if (!c) throw new Error("useLedger di luar LedgerProvider");
  return c;
}
