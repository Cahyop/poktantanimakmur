import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LogIn, LogOut, Menu, X, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useLedger } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const MENU = [
  { to: "/", label: "Beranda" }, { to: "/profil", label: "Profil" },
  { to: "/laporan", label: "Laporan" }, { to: "/pengumuman", label: "Pengumuman" },
  { to: "/kontak", label: "Kontak" },
] as const;
const COMBI = [
  { to: "/combi", label: "Ringkasan" }, { to: "/periode", label: "Periode & Laporan" },
  { to: "/konsolidasi", label: "Konsolidasi" }, { to: "/export", label: "Export" },
] as const;

export function Shell() {
  const { ready, loaded, storageError, retryStorage, canEdit, dataBaru, muatDataBaru } = useLedger();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [menuTerbuka, setMenuTerbuka] = useState(false);
  const isCombi = ["/combi", "/periode", "/konsolidasi", "/export", "/pengeluaran"].includes(location.pathname);
  const isAuthPage = location.pathname === "/auth" || location.pathname === "/reset-password";
  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) { toast.error("Gagal keluar dari akun. Silakan coba lagi."); return; }
    await navigate({ to: "/auth", replace: true });
  };
  if (isAuthPage) return <Outlet />;
  return <div className="flex min-h-screen flex-col bg-background text-foreground">
    <header className="no-print sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <Link to="/" onClick={() => setMenuTerbuka(false)} className="min-w-0 shrink text-base font-bold leading-tight text-primary sm:text-lg">Poktan Tani Makmur<span className="mt-1 block text-[10px] font-medium uppercase tracking-widest text-muted-foreground">Portal Kelompok Tani</span></Link>
        <nav aria-label="Menu utama" className="hidden items-center gap-1 lg:flex">{MENU.map(m => <Link key={m.to} to={m.to} activeOptions={{ exact: true }} className={`rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent ${m.to === "/laporan" && isCombi ? "bg-secondary text-primary" : ""}`} activeProps={{ className: "bg-secondary text-primary" }}>{m.label}</Link>)}</nav>
        <div className="flex shrink-0 items-center gap-2">{canEdit ? <Button variant="outline" size="sm" onClick={signOut}><LogOut className="h-4 w-4" /> Keluar</Button> : <Button asChild variant="outline" size="sm"><Link to="/auth"><LogIn className="h-4 w-4" /> Admin</Link></Button>}
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label={menuTerbuka ? "Tutup menu" : "Buka menu"} aria-expanded={menuTerbuka} aria-controls="menu-hp" onClick={() => setMenuTerbuka(!menuTerbuka)}>{menuTerbuka ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</Button>
        </div>
      </div>
      {menuTerbuka && <nav id="menu-hp" aria-label="Menu utama HP" className="grid gap-1 border-t px-4 py-3 lg:hidden">{MENU.map(m => <Link key={m.to} to={m.to} onClick={() => setMenuTerbuka(false)} activeOptions={{ exact: true }} className="rounded-lg px-3 py-3 text-sm font-medium hover:bg-accent" activeProps={{ className: "bg-secondary text-primary" }}>{m.label}</Link>)}</nav>}
    </header>
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-10">
      {isCombi && <div className="no-print mb-7"><Link to="/laporan" className="text-xs text-muted-foreground hover:text-primary">← Pusat Laporan</Link><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Keuangan Combi</h2><span className="text-xs text-muted-foreground">{canEdit ? "Pengelolaan admin" : "Laporan publik · hanya baca"}</span></div><nav aria-label="Menu Keuangan Combi" className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted p-2 sm:grid-cols-4">{COMBI.map(m => <Link key={m.to} to={m.to} className="rounded-lg px-2 py-2.5 text-center text-xs font-medium hover:bg-card sm:text-sm" activeProps={{ className: "bg-card text-primary shadow-xs" }}>{m.label}</Link>)}</nav></div>}
      {isCombi && !ready ? <p className="text-muted-foreground">Memuat data…</p> : isCombi && !loaded ? <div role="alert" className="rounded-xl border border-destructive/40 bg-card p-6 text-center"><p className="mb-3 text-sm text-destructive">{storageError ?? "Data belum dapat dimuat."}</p><Button variant="outline" onClick={retryStorage}>Coba lagi</Button></div> : <>
              {storageError && (
                <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-card p-4">
                  <p className="text-sm text-destructive">{storageError}</p>
                  <Button size="sm" variant="outline" onClick={retryStorage}>Coba lagi</Button>
                </div>
              )}
              {dataBaru && (
                <div role="status" className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sidebar-primary/40 bg-card p-4">
                  <p className="text-sm font-medium">Ada data baru dari admin.</p>
                  <Button size="sm" onClick={muatDataBaru}>
                    <RefreshCw className="h-4 w-4" /> Tampilkan data terbaru
                  </Button>
                </div>
              )}
      <Outlet />
      </>}
    </main>
    <footer className="no-print mt-6 border-t bg-card"><div className="mx-auto grid max-w-6xl gap-4 px-4 py-7 sm:grid-cols-2 sm:px-8"><div><p className="font-semibold text-primary">Poktan Tani Makmur</p><p className="mt-1 text-xs text-muted-foreground">Informasi kelompok dan laporan kegiatan pertanian.</p></div><div className="flex flex-wrap gap-5 text-sm sm:justify-end"><Link to="/profil" className="hover:underline">Profil</Link><Link to="/laporan" className="hover:underline">Laporan</Link><Link to="/kontak" className="hover:underline">Kontak</Link></div></div></footer>
  </div>;
}
