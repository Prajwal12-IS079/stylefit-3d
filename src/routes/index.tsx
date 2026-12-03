import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Styled — your wardrobe, edited" },
      { name: "description", content: "Your personal fashion editor: wardrobe, AI stylist and camera try-on." },
      { property: "og:title", content: "Styled — your wardrobe, edited" },
      { property: "og:description", content: "Your personal fashion editor: wardrobe, AI stylist and camera try-on." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-between px-6 py-10">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Issue No. 01 — Your Closet</p>
      <div>
        <h1 className="text-7xl leading-none sm:text-8xl">Styled<span className="text-accent">.</span></h1>
        <p className="mt-6 max-w-sm font-display text-xl italic text-muted-foreground">
          Your wardrobe, edited. Catalogue every piece, let a stylist compose the looks, then try them on.
        </p>
      </div>
      <div className="border-t border-foreground pt-6">
        <Link
          to="/wardrobe"
          className="inline-flex w-full items-center justify-center bg-primary px-6 py-4 text-sm uppercase tracking-[0.2em] text-primary-foreground"
        >
          Open my wardrobe
        </Link>
      </div>
    </main>
  );
}
