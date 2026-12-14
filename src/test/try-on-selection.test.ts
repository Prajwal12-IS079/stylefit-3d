import { describe, expect, it } from "vitest";
import { selectedTryOnItems } from "@/lib/outfits";
import type { WardrobeItem } from "@/lib/wardrobe.functions";

const items: WardrobeItem[] = Array.from({ length: 8 }, (_, i) => ({
  id: `piece-${i}`, category: i === 7 ? "dress" : "top", colour: "blue",
  garmentType: i === 7 ? "dress" : "shirt", imageUrl: "", createdAt: "",
}));

describe("Custom wardrobe try-on", () => {
  it("allows any wardrobe piece, including one outside the stylist suggestions", () => {
    expect(selectedTryOnItems(items, ["piece-7"])).toEqual([items[7]]);
  });
  it("combines selected clothes without adding unselected pieces", () => {
    expect(selectedTryOnItems(items, ["piece-0", "piece-7"]).map((item) => item.id)).toEqual(["piece-0", "piece-7"]);
    expect(selectedTryOnItems(items, [])).toEqual([]);
  });
  it("uses only pieces still in the current wardrobe", () => {
    expect(selectedTryOnItems(items, ["someone-elses-piece", "piece-7", "piece-7"]).map((item) => item.id)).toEqual(["piece-7"]);
  });
  it("respects the existing six-piece try-on limit", () => {
    expect(selectedTryOnItems(items, items.map((item) => item.id))).toHaveLength(6);
  });
});