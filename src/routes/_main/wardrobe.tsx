import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef } from "react";
import { toast } from "sonner";
import { getDeviceKey } from "@/lib/device-key";
import { addWardrobeItem } from "@/lib/wardrobe.functions";
import { wardrobeQuery } from "@/lib/wardrobe-query";
import { groupWardrobe, STYLE_NAME } from "@/lib/wardrobe-style";
import { ItemTile } from "@/components/styled/ItemTile";
import { ClothingExtraction } from "@/components/styled/ClothingExtraction";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_main/wardrobe")({
  head: () => ({
    meta: [
      { title: "Wardrobe — Styled" },
      { name: "description", content: "Every piece you own, catalogued." },
      { property: "og:title", content: "Wardrobe — Styled" },
      { property: "og:description", content: "Every piece you own, catalogued." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(wardrobeQuery),
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p className="p-6 text-sm text-destructive">{error instanceof Error ? error.message : "Something went wrong"}</p>
  ),
  notFoundComponent: () => <p className="p-6">Not found.</p>,
  component: WardrobePage,
});

function WardrobePage() {
  const { data: items } = useSuspenseQuery(wardrobeQuery);
  const { style } = Route.useRouteContext();
  const qc = useQueryClient();
  const add = useServerFn(addWardrobeItem);
  const input = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("key", getDeviceKey());
      fd.append("file", file);
      return add({ data: fd });
    },
    onSuccess: (d) => {
      toast.success(`Added: ${d.colour} ${d.category}`);
      qc.invalidateQueries({ queryKey: wardrobeQuery.queryKey });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong"),
  });

  return (
    <section className="px-5 pt-8">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">{style === "later" ? "The Collection" : `The Collection — ${STYLE_NAME[style]}`}</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-5xl">Wardrobe</h1>
        <div className="flex flex-wrap gap-2"><ClothingExtraction />
        <Button
          type="button"
          disabled={upload.isPending}
          onClick={() => input.current?.click()}
          className="rounded-none px-5 text-xs uppercase tracking-[0.2em]"
        >
          {upload.isPending ? "Analysing…" : "+ Upload"}
        </Button></div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Upload clothing photo"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload.mutate(f);
          e.target.value = "";
        }}
      />
      <p className="mt-3 font-display italic text-muted-foreground">
        {items.length} {items.length === 1 ? "piece" : "pieces"}, newest first.
      </p>
      {style === "later" && (
        <Link to="/profile" className="mt-2 inline-block text-xs uppercase tracking-[0.2em] underline underline-offset-4">
          Personalize your wardrobe →
        </Link>
      )}
      {style !== "later" ? (
        <div className="mt-8 grid gap-10">
          {groupWardrobe(items, style).map((s) => (
            <section key={s.label} aria-label={s.label} className="border-t border-foreground pt-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-2xl">{s.label}</h2>
                <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{s.items.length}</span>
              </div>
              {s.items.length === 0 ? (
                <p className="mt-3 font-display italic text-muted-foreground">Nothing here yet — upload a photo to start this rail.</p>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
                  {s.items.map((it) => <ItemTile key={it.id} item={it} />)}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 border border-dashed border-border p-10 text-center">
          <p className="font-display text-2xl">An empty closet.</p>
          <p className="mt-2 text-sm text-muted-foreground">Upload a photo of a piece — we'll tag its category and colour.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
          {items.map((it, i) => <ItemTile key={it.id} item={it} eager={i < 4} />)}
        </div>
      )}
    </section>
  );
}
