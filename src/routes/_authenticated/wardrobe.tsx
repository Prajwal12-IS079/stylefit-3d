import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { addWardrobeItem } from "@/lib/wardrobe.functions";
import { wardrobeQuery } from "@/lib/wardrobe-query";
import { ItemTile } from "@/components/styled/ItemTile";

export const Route = createFileRoute("/_authenticated/wardrobe")({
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
  const qc = useQueryClient();
  const add = useServerFn(addWardrobeItem);
  const input = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Please sign in again.");
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${u.user.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("wardrobe").upload(path, file, { contentType: file.type });
      if (error) throw new Error("Upload failed. Please try another photo.");
      return add({ data: { path } });
    },
    onSuccess: (d) => {
      toast.success(`Added: ${d.colour} ${d.category}`);
      qc.invalidateQueries({ queryKey: wardrobeQuery.queryKey });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong"),
  });

  return (
    <section className="px-5 pt-8">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">The Collection</p>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <h1 className="text-5xl">Wardrobe</h1>
        <button
          type="button"
          disabled={upload.isPending}
          onClick={() => input.current?.click()}
          className="bg-primary px-5 py-3 text-xs uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-60"
        >
          {upload.isPending ? "Analysing…" : "+ Upload"}
        </button>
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
      {items.length === 0 ? (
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
