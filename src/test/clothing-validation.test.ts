import { describe, expect, it } from "vitest";
import { matchesImageSignature, parsePublicUrl, validateClothingFile } from "@/lib/clothing-validation";
import { verifyTransparentPng } from "@/lib/clothing-extraction.server";
import { encode } from "fast-png";

describe("Clothing image validation", () => {
  it("accepts JPG, PNG and WEBP but rejects other formats", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(() => validateClothingFile({ type, size: 100 })).not.toThrow();
    expect(() => validateClothingFile({ type: "image/svg+xml", size: 100 })).toThrow();
  });
  it("rejects empty images and images over 10 MB", () => {
    expect(() => validateClothingFile({ type: "image/png", size: 0 })).toThrow();
    expect(() => validateClothingFile({ type: "image/png", size: 10_000_001 })).toThrow();
  });
  it("checks image bytes rather than trusting the declared type", () => {
    expect(matchesImageSignature(new Uint8Array([137,80,78,71,13,10,26,10]), "image/png")).toBe(true);
    expect(matchesImageSignature(new Uint8Array([60,115,99,114,105,112,116]), "image/png")).toBe(false);
  });
  it("requires real transparency and a visible garment in the output PNG", () => {
    const opaque = encode({ width: 2, height: 2, channels: 4, data: new Uint8Array([255,0,0,255,255,0,0,255,255,0,0,255,255,0,0,255]) });
    expect(() => verifyTransparentPng(opaque)).toThrow();
    const isolated = encode({ width: 2, height: 2, channels: 4, data: new Uint8Array([0,0,0,0,255,0,0,255,255,0,0,255,0,0,0,0]) });
    expect(() => verifyTransparentPng(isolated)).not.toThrow();
  });
  it("accepts public product links and rejects local, numeric or non-web addresses", () => {
    expect(parsePublicUrl(" https://shop.example.com/blue-shirt ")).toBe("https://shop.example.com/blue-shirt");
    for (const bad of ["blue shirt", "ftp://shop.example.com/a", "http://localhost/a", "http://127.0.0.1/a", "https://printer.local/a", "https://[::1]/a", "https://user:pw@shop.example.com/a"])
      expect(() => parsePublicUrl(bad)).toThrow();
    expect(() => parsePublicUrl("http://shop.example.com/a.jpg", true)).toThrow();
  });
});
