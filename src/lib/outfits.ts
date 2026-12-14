import type { WardrobeItem } from "./wardrobe.functions";

export type Outfit = { title: string; reason: string; items: WardrobeItem[] };

// Keep custom try-on choices within the current account's loaded wardrobe.
export function selectedTryOnItems(items: WardrobeItem[], ids: string[]): WardrobeItem[] {
  return items.filter((item) => ids.includes(item.id)).slice(0, 6);
}

// Placeholder stylist: deterministic combinations until the AI stylist is wired up.
export function suggestOutfits(items: WardrobeItem[]): Outfit[] {
  const by = (c: WardrobeItem["category"]) => items.filter((i) => i.category === c);
  const tops = by("top"), bottoms = by("bottom"), dresses = by("dress"), shoes = by("shoes"), outer = by("outerwear");
  const pick = <T,>(a: T[], n: number) => (a.length ? [a[n % a.length]!] : []);
  const titles = ["The Weekday Edit", "After Hours", "Sunday Slow"];
  const reasons = [
    "Clean lines and a grounded palette — polished without trying too hard.",
    "A contrast of textures and tones that reads confident after dark.",
    "Relaxed proportions with a single statement piece to anchor the look.",
  ];
  return [0, 1, 2].map((n) => {
    const base = n === 1 && dresses.length ? pick(dresses, n) : [...pick(tops, n), ...pick(bottoms, n)];
    const look = [...base, ...pick(shoes, n), ...(n !== 2 ? pick(outer, n) : [])];
    return { title: titles[n]!, reason: reasons[n]!, items: look };
  });
}
