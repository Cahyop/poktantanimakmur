import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Atur Ulang Kata Sandi — CombiLedger" },
      { name: "description", content: "Buat kata sandi baru untuk akun CombiLedger Anda." },
      { property: "og:title", content: "Atur Ulang Kata Sandi — CombiLedger" },
      { property: "og:description", content: "Buat kata sandi baru untuk akun CombiLedger Anda." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const isRecovery = hash.get("type") === "recovery" || new URLSearchParams(window.location.search).has("code");
    if (!isRecovery) {
      setChecking(false);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setValid(Boolean(data.session));
      setChecking(false);
      if (!data.session) setError("Sesi pemulihan tidak ditemukan. Minta tautan baru.");
    });
    return () => { active = false; };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (password.length < 6) return setError("Kata sandi minimal 6 karakter.");
    if (password !== confirmation) return setError("Konfirmasi kata sandi tidak sama.");
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) return setError(updateError.message);
    await navigate({ to: "/", replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-sm" aria-labelledby="reset-title">
        <LockKeyhole className="mb-4 h-7 w-7 text-primary" />
        <h1 id="reset-title" className="text-xl font-bold">Atur ulang kata sandi</h1>
        <p className="mt-1 text-sm text-muted-foreground">Buat kata sandi baru untuk melindungi laporan Anda.</p>
        {checking ? (
          <p className="mt-6 text-sm text-muted-foreground">Memeriksa tautan pemulihan…</p>
        ) : !valid ? (
          <div className="mt-6">
            <p role="alert" className="mb-4 text-sm text-destructive">
              {error || "Tautan pemulihan tidak valid atau sudah kedaluwarsa."}
            </p>
            <Button variant="outline" onClick={() => navigate({ to: "/auth" })}>Kembali ke halaman masuk</Button>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <Label htmlFor="new-password">Kata sandi baru</Label>
              <Input id="new-password" type="password" minLength={6} required autoComplete="new-password"
                value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Ulangi kata sandi baru</Label>
              <Input id="confirm-password" type="password" minLength={6} required autoComplete="new-password"
                value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button className="w-full" type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan Kata Sandi Baru"}</Button>
          </form>
        )}
      </section>
    </main>
  );
}
