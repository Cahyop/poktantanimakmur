import { createFileRoute, Link } from "@tanstack/react-router";
import { PageTitle } from "@/components/common";
export const Route = createFileRoute("/_authenticated/profil")({
  head: () => ({ meta: [
    { title: "Profil Kelompok — Poktan Tani Makmur" },
    { name: "description", content: "Mengenal Poktan Tani Makmur." },
    { property: "og:title", content: "Profil Kelompok — Poktan Tani Makmur" },
    { property: "og:description", content: "Mengenal Poktan Tani Makmur." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: Halaman,
});
function Halaman() { return <><PageTitle title="Profil Kelompok" sub="Mengenal Poktan Tani Makmur." /><section className="max-w-3xl rounded-2xl border bg-card p-6 sm:p-8"><h2 className="text-xl font-semibold">Poktan Tani Makmur</h2><p className="mt-4 leading-relaxed text-muted-foreground">Portal ini menjadi tempat informasi kelompok serta penyajian laporan kegiatan. Saat ini, laporan keuangan Combi tersedia melalui menu Laporan.</p><p className="mt-3 text-sm text-muted-foreground">Profil lengkap, susunan pengurus, dan informasi wilayah kelompok belum dicantumkan.</p><Link to="/laporan" className="mt-6 inline-block text-sm font-medium text-primary underline">Buka pusat laporan</Link></section></>; }
