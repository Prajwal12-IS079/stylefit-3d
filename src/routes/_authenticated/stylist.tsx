import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { wardrobeQuery } from "@/lib/wardrobe-query";
import { suggestOutfits, type Outfit } from "@/lib/outfits";

export const Route = createFileRoute("/_authenticated/stylist")({
  head: () => ({
    meta: [
      { title: "Stylist — Styled" },
      { name: "description", content: "Three looks composed from your wardrobe." },
      { property: "og:title", content: "Stylist — Styled" },
      { property: "og:description", content: "Three looks composed from your wardrobe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(wardrobeQuery),
  errorComponent: ({ error }: ErrorComponentProps) => <p className="p-6 text-sm text-destructive">{error instanceof Error ? error.message : "Something went wrong"}</p>,
  notFoundComponent: () => <p className="p-6">Not found.</p>,
  component: StylistPage,
});

function StylistPage() {
  const { data: items } = useSuspenseQuery(wardrobeQuery);
  const [looks, setLooks] = useState<Outfit[] | null>(null);
  return (
    <section className="px-5 pt-8">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">The Edit</p>
      <h1 className="mt-2 text-5xl">Stylist</h1>
      <p className="mt-3 font-display italic text-muted-foreground">Three looks, composed from what you own.</p>
      <button
        type="button"
        onClick={() => setLooks(suggestOutfits(items))}
        disabled={items.length === 0}
        className="mt-6 w-full bg-primary py-4 text-xs uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-50"
      >
        Style me
      </button>
      {items.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Add a few pieces to your wardrobe first.</p>}
      {looks && (
        <ol className="mt-10 grid gap-12">
          {looks.map((l, i) => (
            <li key={l.title} className="border-t border-foreground pt-4">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-4xl text-accent">0{i + 1}</span>
                <h2 className="text-2xl">{l.title}</h2>
              </div>
              <p className="mt-2 font-display italic text-muted-foreground">{l.reason}</p>
              <div className="mt-4 grid grid-cols-4 gap-2">
                {l.items.map((it) => (
                  <img key={it.id} src={it.imageUrl} alt={`${it.colour} ${it.category}`} loading="lazy" className="aspect-[3/4] w-full bg-muted object-cover" />
                ))}
              </div>
              <Link to="/try-on" search={{ look: i }} className="mt-4 inline-block text-xs uppercase tracking-[0.2em] underline underline-offset-4">
                Try this look →
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
