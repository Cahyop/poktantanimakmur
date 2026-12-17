import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, CalendarRange, FileDown, Layers, LogIn, LogOut, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useLedger } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { namaPeriode } from "@/lib/ledger";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const MENU = [
  { to: "/", label: "Dashboard", icon: BarChart3 },
  { to: "/periode", label: "Periode & Laporan", icon: CalendarRange },
  { to: "/konsolidasi", label: "Konsolidasi", icon: Layers },
  { to: "/export", label: "Export", icon: FileDown },
] as const;

export function Shell() {
  const { data, update, ready, loaded, storageError, retryStorage, canEdit, dataBaru, muatDataBaru } = useLedger();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hidePeriodeSwitcher = ["/", "/periode", "/konsolidasi", "/export"].includes(location.pathname);
  const isAuthPage = location.pathname === "/auth" || location.pathname === "/reset-password";

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Gagal keluar dari akun. Silakan coba lagi.");
      return;
    }
    await navigate({ to: "/auth", replace: true });
  };

  if (isAuthPage) return <Outlet />;

  return (
    <div className="min-h-screen bg-background text-foreground md:flex">
      <aside className="no-print hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex md:min-h-screen md:sticky md:top-0 md:h-screen">
        <div className="px-6 py-6">
          <div className="text-xl font-bold tracking-tight">CombiLedger</div>
          <div className="text-xs opacity-70">Laporan Keuangan Combi</div>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {MENU.map((m) => (
            <Link key={m.to} to={m.to} activeOptions={{ exact: m.to === "/" }}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium opacity-80 hover:bg-sidebar-accent hover:opacity-100"
              activeProps={{ className: "bg-sidebar-primary !opacity-100 text-sidebar-primary-foreground" }}>
              <m.icon className="h-4 w-4" /> {m.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-sidebar-border p-4">
          {canEdit ? (
            <>
              <p className="truncate text-xs opacity-70" title={user?.email}>{user?.email}</p>
              <Button variant="ghost" size="sm" className="mt-2 w-full justify-start hover:bg-sidebar-accent hover:text-sidebar-foreground" onClick={signOut}>
                <LogOut className="h-4 w-4" /> Keluar
              </Button>
            </>
          ) : (
            <Button asChild variant="ghost" size="sm" className="w-full justify-start hover:bg-sidebar-accent hover:text-sidebar-foreground">
              <Link to="/auth"><LogIn className="h-4 w-4" /> Masuk Panel Admin</Link>
            </Button>
          )}
        </div>
      </aside>
      <div className="min-w-0 flex-1 pb-36 md:pb-8">
        <header className={`no-print sticky top-0 z-20 border-b bg-card/95 backdrop-blur ${hidePeriodeSwitcher ? "md:hidden" : ""}`}>
          <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-8">
            <div className="min-w-0 font-bold text-primary md:hidden">CombiLedger</div>
            {!hidePeriodeSwitcher && (
              <div className="ml-auto flex min-w-0 items-center gap-2">
                <label htmlFor="pilih-periode" className="hidden text-sm text-muted-foreground sm:block">Periode aktif</label>
                <select id="pilih-periode" aria-label="Periode aktif"
                  className="min-w-0 rounded-md border bg-background px-3 py-2 text-sm font-medium"
                  value={data.selectedId ?? ""}
                  onChange={(e) => update((d) => ({ ...d, selectedId: e.target.value || null }))}>
                  {data.periode.length === 0 && <option value="">Belum ada periode</option>}
                  {[...data.periode].sort((a, b) => a.tahun - b.tahun || a.bulan - b.bulan).map((p) => (
                    <option key={p.id} value={p.id}>{namaPeriode(p)}</option>
                  ))}
                </select>
              </div>
            )}
            {canEdit ? (
              <Button variant="ghost" size="icon" aria-label="Keluar dari akun" className="ml-auto shrink-0 md:hidden" onClick={signOut}>
                <LogOut className="h-4 w-4" />
              </Button>
            ) : (
              <Button asChild variant="ghost" size="sm" className="ml-auto shrink-0 md:hidden">
                <Link to="/auth"><LogIn className="h-4 w-4" /> Masuk Admin</Link>
              </Button>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 md:px-8">
          {!ready ? (
            <p className="text-muted-foreground">Memuat data…</p>
          ) : !loaded ? (
            <div role="alert" className="rounded-xl border border-destructive/40 bg-card p-6 text-center">
              <p className="mb-3 text-sm text-destructive">{storageError ?? "Data belum dapat dimuat."}</p>
              <Button variant="outline" onClick={retryStorage}>Coba lagi</Button>
            </div>
          ) : (
            <>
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
            </>
          )}
        </main>
      </div>
      <nav className="no-print fixed inset-x-0 bottom-12 z-30 grid grid-cols-4 border-t bg-sidebar text-sidebar-foreground md:hidden">
        {MENU.map((m) => (
          <Link key={m.to} to={m.to} activeOptions={{ exact: m.to === "/" }}
            className="flex flex-col items-center gap-1 px-1 py-2 text-[10px] opacity-70"
            activeProps={{ className: "!opacity-100 text-sidebar-primary-foreground bg-sidebar-primary" }}>
            <m.icon className="h-5 w-5" /> <span className="truncate">{m.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
