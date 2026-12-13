import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { readStyleChoice } from "@/lib/wardrobe-style";

export const Route = createFileRoute("/_main")({
  // The wardrobe key lives in browser storage, so these pages render in the browser.
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    // First visit: choose a wardrobe preference (or skip) before the app opens.
    const style = readStyleChoice(data.user.user_metadata);
    if (!style) throw redirect({ to: "/welcome" });
    return { style, username: (data.user.user_metadata["username"] as string | undefined) ?? "" };
  },
  component: Layout,
});

const tabs = [
  { to: "/wardrobe", label: "Wardrobe" },
  { to: "/stylist", label: "Stylist" },
  { to: "/try-on", label: "Try-on" },
] as const;

function Layout() {
  const { username } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="flex items-baseline justify-between border-b border-foreground px-5 py-4">
        <Link to="/" className="font-display text-3xl">Styled<span className="text-accent">.</span></Link>
        <div className="flex items-center gap-4 text-[11px] uppercase tracking-[0.2em]">
          <Link to="/profile" className="text-muted-foreground underline-offset-4 hover:underline" activeProps={{ className: "text-foreground underline" }}>{username || "Profile"}</Link>
          <button type="button" onClick={signOut} className="underline underline-offset-4">Sign out</button>
        </div>
      </header>
      <Outlet />
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-foreground bg-background">
        <div className="mx-auto grid max-w-3xl grid-cols-3">
          {tabs.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              className="py-4 text-center text-xs uppercase tracking-[0.2em] text-muted-foreground"
              activeProps={{ className: "text-foreground underline underline-offset-8" }}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
