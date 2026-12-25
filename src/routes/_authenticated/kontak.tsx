import { createFileRoute, Link } from "@tanstack/react-router";
import { PageTitle } from "@/components/common";
export const Route = createFileRoute("/_authenticated/kontak")({
  head: () => ({ meta: [
    { title: "Kontak — Poktan Tani Makmur" },
    { name: "description", content: "Informasi kontak Poktan Tani Makmur." },
    { property: "og:title", content: "Kontak — Poktan Tani Makmur" },
    { property: "og:description", content: "Informasi kontak Poktan Tani Makmur." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: Halaman,
});
function Halaman() { return <><PageTitle title="Kontak" sub="Informasi kontak Poktan Tani Makmur." /><section className="max-w-3xl rounded-2xl border bg-card p-6 sm:p-8"><h2 className="text-xl font-semibold">Informasi kontak belum tersedia</h2><p className="mt-4 leading-relaxed text-muted-foreground">Alamat dan nomor kontak pengurus belum dicantumkan.</p><p className="mt-3 text-sm text-muted-foreground">Informasi kontak resmi akan ditambahkan setelah diberikan oleh pengurus.</p><Link to="/laporan" className="mt-6 inline-block text-sm font-medium text-primary underline">Buka pusat laporan</Link></section></>; }
