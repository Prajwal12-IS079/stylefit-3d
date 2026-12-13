import { Check } from "lucide-react";
import type { WardrobeItem } from "@/lib/wardrobe.functions";

type Props = { item: WardrobeItem; eager?: boolean; selected?: boolean; onToggle?: (id: string) => void };

export function ItemTile({ item, eager = false, selected = false, onToggle }: Props) {
  const name = `${item.colour} ${item.category}`;
  const body = (
    <>
      <div className={`relative aspect-[3/4] overflow-hidden bg-muted ${selected ? "ring-3 ring-foreground ring-offset-2 ring-offset-background" : ""}`}>
        <img src={item.imageUrl} alt={name} loading={eager ? "eager" : "lazy"} className={`h-full w-full object-cover ${selected ? "opacity-60" : ""}`} />
        {onToggle && (
          <span className={`absolute right-2 top-2 grid size-6 place-items-center border border-foreground ${selected ? "bg-foreground text-background" : "bg-background"}`}>
            {selected && <Check className="size-4" aria-hidden />}
          </span>
        )}
      </div>
      <figcaption className="mt-2 flex items-baseline justify-between gap-2 text-xs uppercase tracking-[0.15em]">
        <span>{item.category}</span>
        <span className="truncate text-muted-foreground">{item.colour}</span>
      </figcaption>
    </>
  );
  if (!onToggle) return <figure>{body}</figure>;
  return (
    <figure>
      <button type="button" aria-pressed={selected} aria-label={`Select ${name}`} onClick={() => onToggle(item.id)} className="block w-full text-left">
        {body}
      </button>
    </figure>
  );
}
