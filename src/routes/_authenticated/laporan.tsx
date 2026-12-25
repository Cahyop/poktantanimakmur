import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, FileText } from "lucide-react";
import { PageTitle } from "@/components/common";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/laporan")({
  head: () => ({ meta: [
    { title: "Pusat Laporan — Poktan Tani Makmur" },
    { name: "description", content: "Pusat laporan kegiatan dan keuangan Poktan Tani Makmur." },
    { property: "og:title", content: "Pusat Laporan — Poktan Tani Makmur" },
    { property: "og:description", content: "Telusuri laporan kegiatan kelompok, dimulai dari laporan Combi." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: PusatLaporan,
});
function PusatLaporan() {
  return <><PageTitle title="Pusat Laporan" sub="Laporan kegiatan dan keuangan kelompok tani dalam satu tempat." />
    <section className="max-w-3xl rounded-2xl border bg-card p-6 sm:p-8">
      <div className="mb-5 flex items-center gap-3"><FileText className="h-8 w-8 text-primary" /><span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">Tersedia</span></div>
      <h2 className="text-2xl font-semibold">Laporan Combi</h2>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Pembukuan pekerjaan Combi: pemasukan, biaya operasional, Helper, dana perawatan, serta rekap laporan lintas periode.</p>
      <ul className="my-6 grid gap-2 text-sm sm:grid-cols-2"><li>Ringkasan saldo berjalan</li><li>Periode & laporan pekerjaan</li><li>Konsolidasi laporan</li><li>Cetak & unduh laporan</li></ul>
      <Button asChild><Link to="/combi">Buka Laporan Combi <ArrowRight className="h-4 w-4" /></Link></Button>
    </section>
    <p className="mt-6 text-sm text-muted-foreground">Jenis laporan lainnya akan ditambahkan ketika kegiatan tersebut sudah siap dikelola melalui aplikasi.</p>
  </>;
}
