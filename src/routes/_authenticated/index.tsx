import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, FileText, Layers, Megaphone, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/common";
import { hitungSaldoBerjalan } from "@/lib/ledger";
import { useLedger } from "@/lib/store";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({ meta: [
    { title: "Beranda — Poktan Tani Makmur" },
    { name: "description", content: "Portal informasi kelompok tani dan laporan keuangan Combi Poktan Tani Makmur." },
    { property: "og:title", content: "Beranda — Poktan Tani Makmur" },
    { property: "og:description", content: "Informasi kelompok tani dan laporan keuangan Combi dalam satu tempat." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Beranda,
});

function Beranda() {
  const { data, loaded, ready } = useLedger();
  const saldo = loaded ? hitungSaldoBerjalan(data) : null;
  return <div className="space-y-10">
    <section className="relative overflow-hidden rounded-3xl bg-sidebar px-6 py-12 text-sidebar-foreground sm:px-10 sm:py-16">
      <Sprout aria-hidden="true" className="pointer-events-none absolute -right-8 bottom-0 h-72 w-72 opacity-10" />
      <div className="relative max-w-2xl">
        <p className="mb-5 text-xs font-semibold uppercase tracking-[0.2em] opacity-75">Portal Kelompok Tani</p>
        <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Poktan<br />Tani Makmur</h1>
        <p className="mt-5 max-w-lg text-base leading-relaxed opacity-80">Informasi kelompok dan laporan kegiatan pertanian dalam satu tempat. Lebih mudah dipantau, lebih jelas disampaikan.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild variant="secondary" size="lg"><Link to="/combi">Buka Laporan Combi <ArrowRight className="h-4 w-4" /></Link></Button>
          <Button asChild variant="ghost" size="lg" className="border border-sidebar-foreground/30 hover:bg-sidebar-accent hover:text-sidebar-foreground"><Link to="/profil">Profil Kelompok</Link></Button>
        </div>
      </div>
    </section>
    <section aria-labelledby="ringkasan-beranda">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Keuangan Combi</p><h2 id="ringkasan-beranda" className="mt-1 text-2xl font-semibold">Ringkasan saldo terkini</h2></div>
        <Link to="/combi" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Lihat rincian →</Link>
      </div>
      {saldo ? <div className="grid gap-4 sm:grid-cols-2"><StatCard tone="main" label="Saldo Operasional Saat Ini" value={saldo.saldoOperasional} /><StatCard tone="main" label="Saldo Perawatan Saat Ini" value={saldo.saldoPerawatan} /></div>
        : <p role="status" className="rounded-xl border bg-card p-5 text-muted-foreground">{ready ? "Ringkasan belum dapat ditampilkan. Buka Laporan Combi untuk memeriksa data." : "Memuat ringkasan saldo…"}</p>}
      <p className="mt-3 text-xs text-muted-foreground">Saldo berjalan dari pembukuan Combi, bukan saldo seluruh kegiatan kelompok.</p>
    </section>
    <section aria-labelledby="akses-cepat"><h2 id="akses-cepat" className="mb-4 text-2xl font-semibold">Akses cepat</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <Link to="/laporan" className="group rounded-2xl border bg-card p-6 transition-colors hover:border-primary"><FileText className="mb-5 h-6 w-6 text-primary" /><h3 className="text-lg font-semibold">Pusat Laporan</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Telusuri laporan kegiatan kelompok. Saat ini tersedia laporan keuangan Combi.</p><span className="mt-5 inline-block text-sm font-medium text-primary">Lihat laporan →</span></Link>
        <Link to="/konsolidasi" className="rounded-2xl border bg-card p-6 transition-colors hover:border-primary"><Layers className="mb-5 h-6 w-6 text-primary" /><h3 className="text-lg font-semibold">Konsolidasi Combi</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Lihat rekap gabungan laporan pilihan beserta rincian saldo dan perawatan.</p><span className="mt-5 inline-block text-sm font-medium text-primary">Buka rekap →</span></Link>
        <Link to="/pengumuman" className="rounded-2xl border bg-card p-6 transition-colors hover:border-primary"><Megaphone className="mb-5 h-6 w-6 text-primary" /><h3 className="text-lg font-semibold">Pengumuman</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Tempat informasi kegiatan dan kabar kelompok. Belum ada pengumuman diterbitkan.</p><span className="mt-5 inline-block text-sm font-medium text-primary">Lihat pengumuman →</span></Link>
      </div>
    </section>
  </div>;
}
