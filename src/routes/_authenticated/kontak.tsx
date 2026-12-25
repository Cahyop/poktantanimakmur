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
function Halaman() { return <><PageTitle title="Kontak" sub="Hubungi pengurus Poktan Tani Makmur." /><section className="max-w-3xl rounded-2xl border bg-card p-6 sm:p-8"><h2 className="text-xl font-semibold">Poktan Tani Makmur</h2><dl className="mt-6 space-y-6"><div><dt className="text-sm font-semibold">Alamat</dt><dd className="mt-2 leading-relaxed text-muted-foreground">Dusun Plumpun, Desa Bakung Pringgodani, Kec. Balongbendo, Kab. Sidoarjo 61263</dd></div><div><dt className="text-sm font-semibold">Ketua Kelompok</dt><dd className="mt-2 text-muted-foreground">Driyono · Ketua Poktan Tani Makmur</dd></div><div><dt className="text-sm font-semibold">Nomor Kontak</dt><dd className="mt-2"><a href="tel:+6285731355534" className="font-medium text-primary underline underline-offset-4">085731355534</a></dd></div><div><dt className="text-sm font-semibold">Informasi Layanan</dt><dd className="mt-2 leading-relaxed text-muted-foreground">Belum ada jam layanan tetap. Jika ada keperluan, silakan hubungi Driyono melalui nomor tersebut.</dd></div></dl><Link to="/laporan" className="mt-8 inline-block text-sm font-medium text-primary underline">Buka pusat laporan</Link></section></>; }
