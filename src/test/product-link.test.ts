import { afterEach, describe, expect, it, vi } from "vitest";
import { productLinkError } from "@/lib/product-link-errors";
import { fetchProductPhoto } from "@/lib/product-link.server";

vi.mock("@/lib/clothing-extraction.server", () => ({ pickGarmentPhotos: vi.fn().mockResolvedValue([1]) }));
vi.mock("@/lib/wardrobe.server", () => ({ blobToDataUrl: vi.fn().mockResolvedValue("data:image/png;base64,test") }));

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("Product-link failures", () => {
  it("explains an unsupported website without claiming all links are paused", () => {
    const message = productLinkError(403, JSON.stringify({ success: false, error: "We do not support this site." }));
    expect(message).toContain("Try a link from another shop");
    expect(message).not.toContain("paused");
    expect(message).not.toContain("credits");
  });
  it("distinguishes a workspace limit from authentication", () => {
    expect(productLinkError(403, '{"message":"Credit limit reached"}')).toContain("workspace admin");
    expect(productLinkError(403, '{"error":"Unauthorized"}')).toContain("check the Firecrawl connection");
  });
  it("explains insufficient workspace credits", () => {
    expect(productLinkError(402, '{"type":"payment_required","message":"Not enough credits"}')).toContain("Plans & credits");
  });
  it("handles non-JSON errors without leaking provider details", () => {
    expect(productLinkError(500, "private provider diagnostic")).toContain("Check the link");
    expect(productLinkError(500, "private provider diagnostic")).not.toContain("private provider");
  });
  it("returns the actionable site error from the actual import helper", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-key");
    vi.stubEnv("FIRECRAWL_API_KEY", "test-connection");
    const request = vi.fn().mockResolvedValue(new Response('{"success":false,"error":"We do not support this site."}', { status: 403 }));
    vi.stubGlobal("fetch", request);
    await expect(fetchProductPhoto("https://shop.example.com/shirt")).rejects.toThrow("Try a link from another shop");
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("also handles provider failures reported in a successful HTTP response", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-key");
    vi.stubEnv("FIRECRAWL_API_KEY", "test-connection");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"success":false,"error":"We do not support this site."}')));
    await expect(fetchProductPhoto("https://shop.example.com/shirt")).rejects.toThrow("Try a link from another shop");
  });
  it("still downloads the product photo from supported pages", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-key");
    vi.stubEnv("FIRECRAWL_API_KEY", "test-connection");
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: { json: { productName: "Blue shirt", imageUrl: "https://shop.example.com/shirt.png" } } })))
      .mockResolvedValueOnce(new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])));
    vi.stubGlobal("fetch", request);
    await expect(fetchProductPhoto("https://shop.example.com/shirt")).resolves.toEqual({ name: "Blue shirt", photos: [{ image: "data:image/png;base64,test", type: "image/png" }] });
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("checks the gallery and keeps one best photo per garment, not every view", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "test-key");
    vi.stubEnv("FIRECRAWL_API_KEY", "test-connection");
    const png = () => new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: { json: { productName: "Blue shirt", imageUrl: "https://shop.example.com/a.png", imageUrls: ["https://shop.example.com/a.png", "https://shop.example.com/b.png", "https://shop.example.com/c.png"] } } })))
      .mockImplementation(async () => png());
    vi.stubGlobal("fetch", request);
    const result = await fetchProductPhoto("https://shop.example.com/shirt");
    expect(request).toHaveBeenCalledTimes(4);
    expect(result.photos).toHaveLength(1);
  });
});