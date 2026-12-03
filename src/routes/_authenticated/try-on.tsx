import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { wardrobeQuery } from "@/lib/wardrobe-query";
import { suggestOutfits } from "@/lib/outfits";

export const Route = createFileRoute("/_authenticated/try-on")({
  validateSearch: (s: Record<string, unknown>): { look?: number } => {
    const n = Number(s["look"]);
    return Number.isFinite(n) ? { look: n } : {};
  },
  head: () => ({
    meta: [
      { title: "Try-on — Styled" },
      { name: "description", content: "See the suggested look beside your live camera." },
      { property: "og:title", content: "Try-on — Styled" },
      { property: "og:description", content: "See the suggested look beside your live camera." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(wardrobeQuery),
  errorComponent: ({ error }: ErrorComponentProps) => <p className="p-6 text-sm text-destructive">{error instanceof Error ? error.message : "Something went wrong"}</p>,
  notFoundComponent: () => <p className="p-6">Not found.</p>,
  component: TryOnPage,
});

function TryOnPage() {
  const { data: items } = useSuspenseQuery(wardrobeQuery);
  const { look } = Route.useSearch();
  const looks = suggestOutfits(items);
  const idx = Math.min(Math.max(look ?? 0, 0), 2);
  const outfit = looks[idx];
  const video = useRef<HTMLVideoElement>(null);
  const [camError, setCamError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((s) => {
        stream = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch(() => setCamError("Camera unavailable — allow camera access to see yourself here."));
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  return (
    <section className="px-5 pt-8">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">The Fitting Room</p>
      <h1 className="mt-2 text-5xl">Try-on</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-[3fr_2fr]">
        <div className="relative aspect-[3/4] overflow-hidden bg-primary">
          <video ref={video} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
          {camError && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-primary-foreground">{camError}</p>}
        </div>
        <aside>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Look 0{idx + 1}</p>
          <h2 className="text-2xl">{outfit?.title}</h2>
          <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-2">
            {outfit?.items.map((it) => (
              <img key={it.id} src={it.imageUrl} alt={`${it.colour} ${it.category}`} className="aspect-[3/4] w-full bg-muted object-cover" />
            ))}
          </div>
          {outfit?.items.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Add pieces to your wardrobe to build a look.</p>}
          <button
            type="button"
            onClick={() => toast("Virtual try-on is coming soon.")}
            className="mt-4 w-full bg-accent py-4 text-xs uppercase tracking-[0.2em] text-accent-foreground"
          >
            Try it on
          </button>
        </aside>
      </div>
    </section>
  );
}
