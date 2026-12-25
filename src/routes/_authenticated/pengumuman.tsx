import { createFileRoute, Link } from "@tanstack/react-router";
import { PageTitle } from "@/components/common";
export const Route = createFileRoute("/_authenticated/pengumuman")({
  head: () => ({ meta: [
    { title: "Pengumuman — Poktan Tani Makmur" },
    { name: "description", content: "Informasi dan kegiatan kelompok tani." },
    { property: "og:title", content: "Pengumuman — Poktan Tani Makmur" },
    { property: "og:description", content: "Informasi dan kegiatan kelompok tani." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: Halaman,
});
function Halaman() { return <><PageTitle title="Pengumuman" sub="Informasi dan kegiatan kelompok tani." /><section className="max-w-3xl rounded-2xl border bg-card p-6 sm:p-8"><h2 className="text-xl font-semibold">Belum ada pengumuman</h2><p className="mt-4 leading-relaxed text-muted-foreground">Pengumuman kegiatan kelompok akan ditampilkan di halaman ini setelah informasi resmi tersedia.</p><p className="mt-3 text-sm text-muted-foreground"></p><Link to="/laporan" className="mt-6 inline-block text-sm font-medium text-primary underline">Buka pusat laporan</Link></section></>; }
