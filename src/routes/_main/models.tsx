import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { wardrobeQuery } from "@/lib/wardrobe-query";
import { dressModel } from "@/lib/wardrobe.functions";
import { MODELS } from "@/lib/models";

export const Route = createFileRoute("/_main/models")({
  head: () => ({
    meta: [
      { title: "Models — Styled" },
      { name: "description", content: "Dress a model in pieces from your wardrobe." },
      { property: "og:title", content: "Models — Styled" },
      { property: "og:description", content: "Dress a model in pieces from your wardrobe." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(wardrobeQuery),
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p className="p-6 text-sm text-destructive">{error instanceof Error ? error.message : "Something went wrong"}</p>
  ),
  notFoundComponent: () => <p className="p-6">Not found.</p>,
  component: ModelsPage,
});

function ModelsPage() {
  const { data: items } = useSuspenseQuery(wardrobeQuery);
  const [model, setModel] = useState<string>(MODELS[0].id);
  const [picked, setPicked] = useState<string[]>([]);
  const dress = useServerFn(dressModel);
  const current = MODELS.find((m) => m.id === model) ?? MODELS[0];

  const gen = useMutation({
    mutationFn: async () => {
      const res = await dress({ data: { model, ids: picked } });
      if ("error" in res) throw new Error(res.error);
      return res.image;
    },
  });
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 6 ? [...p, id] : p));

  return (
    <section className="px-5 pt-8">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">The Casting</p>
      <h1 className="mt-2 text-4xl">Models</h1>

      {(["Women", "Men"] as const).map((g) => (
        <div key={g} className="mt-6">
          <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{g}</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {MODELS.filter((m) => m.group === g).map((m) => (
              <button key={m.id} type="button" aria-pressed={m.id === model} onClick={() => { setModel(m.id); gen.reset(); }}
                className={`border-2 ${m.id === model ? "border-foreground" : "border-transparent"}`}>
                <img src={m.url} alt={`Model ${m.name}`} loading="lazy" className="aspect-[2/3] w-full bg-muted object-cover" />
                <span className="block py-1 text-[11px] uppercase tracking-[0.2em]">{m.name}</span>
              </button>
            ))}
          </div>
        </div>
      ))}

      <p className="mt-8 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Pick pieces from your wardrobe</p>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Upload pieces in your wardrobe first.</p>
      ) : (
        <div className="mt-2 grid grid-cols-4 gap-2">
          {items.map((it) => (
            <button key={it.id} type="button" aria-pressed={picked.includes(it.id)} onClick={() => toggle(it.id)}
              className={`border-2 ${picked.includes(it.id) ? "border-foreground" : "border-transparent"}`}>
              <img src={it.imageUrl} alt={`${it.colour} ${it.category}`} className="aspect-[3/4] w-full bg-muted object-cover" />
            </button>
          ))}
        </div>
      )}

      <button type="button" onClick={() => gen.mutate()} disabled={gen.isPending || picked.length === 0}
        className="mt-6 w-full bg-primary py-4 text-xs uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-50">
        {gen.isPending ? "Dressing the model…" : `Dress ${current.name}`}
      </button>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <img src={current.url} alt={`Model ${current.name}`} className="aspect-[2/3] w-full bg-muted object-cover" />
        <div className="relative aspect-[2/3] bg-muted">
          {gen.isPending ? (
            <p className="absolute inset-0 grid animate-pulse place-items-center p-4 text-center text-sm">This can take up to a minute.</p>
          ) : gen.data ? (
            <img src={gen.data} alt={`${current.name} wearing your pieces`} className="h-full w-full object-cover" />
          ) : (
            <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted-foreground">
              {gen.error ? gen.error.message : "The dressed look appears here."}
            </p>
          )}
        </div>
      </div>
      {gen.data && !gen.isPending && (
        <a href={gen.data} download={`styled-${current.name.toLowerCase()}.jpg`}
          className="mt-3 block bg-accent py-4 text-center text-xs uppercase tracking-[0.2em] text-accent-foreground">Save image</a>
      )}
    </section>
  );
}
