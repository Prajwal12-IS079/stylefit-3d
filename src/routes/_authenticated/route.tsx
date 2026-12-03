import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Layout,
});

const tabs = [
  { to: "/wardrobe", label: "Wardrobe" },
  { to: "/stylist", label: "Stylist" },
  { to: "/try-on", label: "Try-on" },
] as const;

function Layout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="flex items-baseline justify-between border-b border-foreground px-5 py-4">
        <Link to="/" className="font-display text-3xl">Styled<span className="text-accent">.</span></Link>
        <button type="button" onClick={signOut} className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Sign out
        </button>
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
