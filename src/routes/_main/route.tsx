import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_main")({
  // The wardrobe key lives in browser storage, so these pages render in the browser.
  ssr: false,
  component: Layout,
});

const tabs = [
  { to: "/wardrobe", label: "Wardrobe" },
  { to: "/stylist", label: "Stylist" },
  { to: "/try-on", label: "Try-on" },
  { to: "/live", label: "Live" },
] as const;

function Layout() {
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="flex items-baseline justify-between border-b border-foreground px-5 py-4">
        <Link to="/" className="font-display text-3xl">Styled<span className="text-accent">.</span></Link>
      </header>
      <Outlet />
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-foreground bg-background">
        <div className="mx-auto grid max-w-3xl grid-cols-4">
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
