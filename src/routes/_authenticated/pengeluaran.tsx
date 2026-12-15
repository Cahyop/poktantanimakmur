import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { NeedPeriode, PageTitle, StatCard, TxTable } from "@/components/common";
import { Button } from "@/components/ui/button";
import { hitungKonsolidasi } from "@/lib/ledger";
import { useLedger } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/pengeluaran")({
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || data.user?.app_metadata["role"] !== "admin") throw redirect({ to: "/" });
  },
  head: () => ({ meta: [{ title: "Pengeluaran Konsolidasi — CombiLedger" },
    { name: "description", content: "Catat Biaya Operasional dan pengeluaran Khusus Perawatan Combi untuk laporan terpilih." },
    { property: "og:title", content: "Pengeluaran Konsolidasi — CombiLedger" },
    { property: "og:description", content: "Catat Biaya Operasional dan pengeluaran Khusus Perawatan Combi untuk laporan terpilih." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <NeedPeriode><Pengeluaran /></NeedPeriode>,
});

function Pengeluaran() {
  const { data, updateKonsolidasi } = useLedger();
  const r = hitungKonsolidasi(data);
  return (
    <>
      <PageTitle title="Pengeluaran Konsolidasi" sub={`Untuk ${r.per.length} laporan yang dipilih di Konsolidasi.`}
        action={<Button asChild variant="outline"><Link to="/konsolidasi">Pilih Laporan</Link></Button>} />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Biaya Operasional" value={r.totalBiayaOperasional} />
        <StatCard label="Saldo Akhir Umum" value={r.saldoAkhir} />
        <StatCard label="Pengeluaran Perawatan" value={r.totalPengeluaranPerawatan} />
        <StatCard tone="main" label="Sisa Khusus Perawatan" value={r.saldoAkhirPerawatan} />
      </div>
      <div className="space-y-5">
        <TxTable title="Biaya Operasional" items={data.konsolidasi.biayaOperasional}
          onChange={(t) => updateKonsolidasi((k) => ({ ...k, biayaOperasional: t }))} />
        <TxTable title="Pengeluaran Khusus Perawatan Combi" items={data.konsolidasi.perawatanCombi}
          onChange={(t) => updateKonsolidasi((k) => ({ ...k, perawatanCombi: t }))} />
      </div>
    </>
  );
}
