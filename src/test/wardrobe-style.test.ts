import { describe, expect, it } from "vitest";
import { groupWardrobe, type GarmentType } from "@/lib/wardrobe-style";

const item = (garmentType: GarmentType | null, category = "top") => ({ garmentType, category });

describe("wardrobe sections by preference", () => {
  it("His Style shows Shirts, T-Shirts, Pants / Trousers", () => {
    expect(groupWardrobe([], "his").map((s) => s.label)).toEqual(["Shirts", "T-Shirts", "Pants / Trousers"]);
  });
  it("Her Style shows Shirts, T-Shirts, Kurtis, Pants / Trousers, Dresses", () => {
    expect(groupWardrobe([], "her").map((s) => s.label)).toEqual([
      "Shirts", "T-Shirts", "Kurtis", "Pants / Trousers", "Dresses",
    ]);
  });
  it("is a preference, not a restriction: no item is ever hidden", () => {
    const items = [item("dress", "dress"), item("kurti"), item("shirt"), item(null, "shoes")];
    const shown = groupWardrobe(items, "his").flatMap((s) => s.items);
    expect(shown).toHaveLength(items.length);
  });
});
