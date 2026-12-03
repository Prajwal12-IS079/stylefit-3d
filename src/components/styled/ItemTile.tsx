import type { WardrobeItem } from "@/lib/wardrobe.functions";

export function ItemTile({ item, eager = false }: { item: WardrobeItem; eager?: boolean }) {
  return (
    <figure>
      <div className="aspect-[3/4] overflow-hidden bg-muted">
        <img src={item.imageUrl} alt={`${item.colour} ${item.category}`} loading={eager ? "eager" : "lazy"} className="h-full w-full object-cover" />
      </div>
      <figcaption className="mt-2 flex items-baseline justify-between gap-2 text-xs uppercase tracking-[0.15em]">
        <span>{item.category}</span>
        <span className="truncate text-muted-foreground">{item.colour}</span>
      </figcaption>
    </figure>
  );
}
