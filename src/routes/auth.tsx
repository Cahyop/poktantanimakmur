import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { BarChart3, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type AuthSearch = { redirect?: string };
type Mode = "login" | "signup" | "forgot";

const safeRedirect = (value: string | undefined) =>
  value && value.startsWith("/") && !value.startsWith("//") ? value : "/";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch =>
    typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {},
  head: () => ({
    meta: [
      { title: "Masuk — CombiLedger" },
      { name: "description", content: "Masuk ke akun CombiLedger untuk membuka laporan keuangan pribadi Anda." },
      { property: "og:title", content: "Masuk — CombiLedger" },
      { property: "og:description", content: "Masuk ke akun CombiLedger untuk membuka laporan keuangan pribadi Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const changeMode = (next: Mode) => {
    setMode(next);
    setError("");
    setMessage("");
    setPassword("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!email.trim()) return setError("Masukkan alamat email.");
    if (mode !== "forgot" && password.length < 6) return setError("Kata sandi minimal 6 karakter.");
    setBusy(true);
    try {
      if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        await navigate({ to: safeRedirect(search.redirect) });
      } else if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (authError) throw authError;
        if (data.session) {
          await navigate({ to: safeRedirect(search.redirect) });
        } else {
          setMessage("Pendaftaran berhasil. Buka email Anda dan klik tautan konfirmasi sebelum masuk.");
        }
      } else {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (authError) throw authError;
        setMessage("Tautan atur ulang kata sandi telah dikirim. Periksa email Anda, termasuk folder spam.");
      }
    } catch (caught) {
      const text = caught instanceof Error ? caught.message : "Terjadi kesalahan. Silakan coba lagi.";
      if (mode === "login" && /invalid login credentials/i.test(text)) {
        setError("Email atau kata sandi salah, atau akun belum dikonfirmasi.");
      } else {
        setError(text);
      }
      toast.error("Permintaan belum berhasil.");
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "login" ? "Masuk ke CombiLedger" : mode === "signup" ? "Buat akun baru" : "Atur ulang kata sandi";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <BarChart3 className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">CombiLedger</h1>
          <p className="mt-1 text-sm text-muted-foreground">Laporan keuangan Combi yang aman dan pribadi.</p>
        </div>
        <section className="rounded-2xl border bg-card p-6 shadow-sm" aria-labelledby="auth-title">
          <div className="mb-5 flex items-start gap-3">
            <LockKeyhole className="mt-1 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h2 id="auth-title" className="text-lg font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {mode === "forgot" ? "Kami akan mengirim tautan ke email Anda." : "Hanya Anda yang dapat membuka data keuangan akun ini."}
              </p>
            </div>
          </div>
          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" required value={email}
                onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-2">
                <Label htmlFor="password">Kata sandi</Label>
                <Input id="password" type="password" required minLength={6}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password} onChange={(event) => setPassword(event.target.value)} />
              </div>
            )}
            {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            {message && <p role="status" className="rounded-md bg-primary/10 p-3 text-sm text-primary">{message}</p>}
            <Button className="w-full" type="submit" disabled={busy}>
              {busy ? "Memproses…" : mode === "login" ? "Masuk" : mode === "signup" ? "Daftar" : "Kirim Tautan"}
            </Button>
          </form>
          <div className="mt-5 space-y-3 text-center text-sm">
            {mode === "login" && (
              <button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => changeMode("forgot")}>
                Lupa kata sandi?
              </button>
            )}
            <div>
              {mode === "login" ? "Belum punya akun?" : mode === "signup" ? "Sudah punya akun?" : "Sudah ingat kata sandi?"}{" "}
              <button type="button" className="font-medium text-primary underline-offset-4 hover:underline"
                onClick={() => changeMode(mode === "login" ? "signup" : "login")}>
                {mode === "login" ? "Daftar" : "Masuk"}
              </button>
            </div>
          </div>
        </section>
        <p className="mt-5 text-center text-xs text-muted-foreground">
          Data LocalStorage lama akan diimpor otomatis setelah login pertama dan tetap disimpan sebagai cadangan di browser ini.
        </p>
      </div>
    </main>
  );
}
