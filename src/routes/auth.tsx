import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { claimDeviceItems } from "@/lib/wardrobe.functions";
import { passwordError, stretchPassword, usernameError, usernameToEmail } from "@/lib/username";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Styled" },
      { name: "description", content: "Sign in to Styled with your username and password." },
      { property: "og:title", content: "Sign in — Styled" },
      { property: "og:description", content: "Sign in to Styled with your username and password." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = usernameError(username) ?? passwordError(password);
    if (err) return setError(err);
    setBusy(true);
    setError(null);
    const email = usernameToEmail(username);
    const pw = stretchPassword(password);
    const res =
      mode === "up"
        ? await supabase.auth.signUp({ email, password: pw, options: { data: { username } } })
        : await supabase.auth.signInWithPassword({ email, password: pw });
    if (res.error || !res.data.session) {
      setBusy(false);
      const msg = res.error?.message ?? "";
      return setError(
        mode === "up"
          ? /registered|exists/i.test(msg) ? "That username is taken. Try signing in." : "Couldn't create the account."
          : "Wrong username or password.",
      );
    }
    // Bring over any pieces this device saved before accounts existed.
    const key = localStorage.getItem("styled-wardrobe-key");
    if (key) {
      try {
        await claimDeviceItems({ data: { key } });
        localStorage.removeItem("styled-wardrobe-key");
      } catch {
        /* nothing to move */
      }
    }
    navigate({ to: "/wardrobe", replace: true });
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-10">
      <Link to="/" className="font-display text-3xl">Styled<span className="text-accent">.</span></Link>
      <h1 className="mt-10 text-3xl">{mode === "in" ? "Sign in" : "Create account"}</h1>
      <form onSubmit={submit} className="mt-6 grid gap-4">
        <label className="grid gap-1 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
            placeholder="PRAJ"
            autoComplete="username"
            className="border border-foreground bg-background px-3 py-3 text-base tracking-[0.3em] text-foreground"
          />
          <span className="normal-case tracking-normal">First 4 letters of your name, in capitals.</span>
        </label>
        <label className="grid gap-1 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 4))}
            placeholder="ab12"
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            className="border border-foreground bg-background px-3 py-3 text-base text-foreground"
          />
          <span className="normal-case tracking-normal">4 characters: 2 letters and 2 numbers.</span>
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <button type="submit" disabled={busy}
          className="bg-primary py-4 text-xs uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-60">
          {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
        </button>
      </form>
      <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(null); }}
        className="mt-6 text-left text-xs uppercase tracking-[0.2em] underline underline-offset-4">
        {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
      </button>
    </main>
  );
}
