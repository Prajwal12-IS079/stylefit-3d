// The wardrobe preference chosen on the welcome screen. It only changes how the
// wardrobe is sorted: every item stays visible whatever the choice.
export type WardrobeStyle = "his" | "her";
export type StyleChoice = WardrobeStyle | "later";

export const GARMENT_TYPES = ["shirt", "tshirt", "kurti", "pants", "dress", "other"] as const;
export type GarmentType = (typeof GARMENT_TYPES)[number];

export const SECTION_LABEL: Record<GarmentType, string> = {
  shirt: "Shirts",
  tshirt: "T-Shirts",
  kurti: "Kurtis",
  pants: "Pants / Trousers",
  dress: "Dresses",
  other: "More pieces",
};

export const STYLE_SECTIONS: Record<WardrobeStyle, GarmentType[]> = {
  his: ["shirt", "tshirt", "pants"],
  her: ["shirt", "tshirt", "kurti", "pants", "dress"],
};

export const STYLE_NAME: Record<WardrobeStyle, string> = { his: "His Style", her: "Her Style" };

export function readStyleChoice(meta: Record<string, unknown> | undefined): StyleChoice | undefined {
  const v = meta?.["wardrobeStyle"];
  return v === "his" || v === "her" || v === "later" ? v : undefined;
}

type Sortable = { category: string; garmentType: GarmentType | null };

// Items saved before garment types existed fall back on their broad category.
export function garmentTypeOf(item: Sortable): GarmentType {
  if (item.garmentType) return item.garmentType;
  if (item.category === "bottom") return "pants";
  if (item.category === "dress") return "dress";
  return "other";
}

export type Section<T> = { type: GarmentType; label: string; items: T[] };

// The style's sections in order (shown even when empty), then anything else under "More pieces".
export function groupWardrobe<T extends Sortable>(items: T[], style: WardrobeStyle): Section<T>[] {
  const order = STYLE_SECTIONS[style];
  const sections: Section<T>[] = order.map((type) => ({
    type,
    label: SECTION_LABEL[type],
    items: items.filter((i) => garmentTypeOf(i) === type),
  }));
  const rest = items.filter((i) => !order.includes(garmentTypeOf(i)));
  if (rest.length) sections.push({ type: "other", label: SECTION_LABEL.other, items: rest });
  return sections;
}
