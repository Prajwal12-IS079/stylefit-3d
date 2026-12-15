import { z } from "zod";
import { MAX_IMAGE_BYTES, parsePublicUrl, sniffImageType } from "./clothing-validation";
import { blobToDataUrl } from "./wardrobe.server";
import { productLinkError } from "./product-link-errors";
import { pickGarmentPhotos } from "./clothing-extraction.server";

const GATEWAY = "https://connector-gateway.lovable.dev/firecrawl/v2";
const pageSchema = z.object({
  data: z.object({
    json: z.object({ productName: z.string().nullish(), imageUrl: z.string().nullish(), imageUrls: z.array(z.string()).nullish() }).nullish(),
    metadata: z.record(z.string(), z.unknown()).nullish(),
  }),
});

const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

// Reads a product page through Firecrawl and returns its main product photo.
export async function fetchProductPhoto(pageUrl: string) {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const firecrawlKey = process.env["FIRECRAWL_API_KEY"];
  if (!lovableKey || !firecrawlKey) throw new Error("Product links aren't set up yet.");
  const res = await fetch(`${GATEWAY}/scrape`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": firecrawlKey },
    body: JSON.stringify({
      url: pageUrl,
      onlyMainContent: false,
      formats: [{
        type: "json",
        prompt: "This is a clothing product page. Return the product's name, the absolute URL of the main, largest product photo (JPG, PNG or WEBP) showing the garment, and in imageUrls the absolute URLs of up to 6 photos from this product's own photo gallery (not recommended or related products). Use null when the page shows no single product.",
        schema: { type: "object", properties: { productName: { type: "string" }, imageUrl: { type: "string" }, imageUrls: { type: "array", items: { type: "string" } } } },
      }],
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Firecrawl scrape failed [${res.status}]: ${body}`);
    throw new Error(productLinkError(res.status, body));
  }
  const payload: unknown = await res.json();
  if (payload && typeof payload === "object" && "success" in payload && payload.success === false) {
    const body = JSON.stringify(payload);
    console.error(`Firecrawl scrape failed [${res.status}]: ${body}`);
    throw new Error(productLinkError(res.status, body));
  }
  const page = pageSchema.parse(payload).data;
  const meta = page.metadata ?? {};
  const candidates = [...new Set([page.json?.imageUrl, ...(page.json?.imageUrls ?? []), first(meta["ogImage"]), first(meta["og:image"])])];
  const name = String(page.json?.productName ?? first(meta["ogTitle"]) ?? first(meta["title"]) ?? "").trim().slice(0, 120);
  const found: { image: string; type: string }[] = [];
  let total = 0;
  // One at a time: keeps memory and simultaneous downloads small.
  for (const candidate of candidates) {
    if (found.length >= 5) break;
    if (typeof candidate !== "string" || !candidate) continue;
    let imageUrl: string;
    try { imageUrl = parsePublicUrl(new URL(candidate, pageUrl).toString(), true); } catch { continue; }
    try {
      const img = await fetch(imageUrl, { headers: { Accept: "image/jpeg,image/png,image/webp" }, signal: AbortSignal.timeout(20_000) });
      if (!img.ok || Number(img.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES) continue;
      const bytes = new Uint8Array(await img.arrayBuffer());
      const type = sniffImageType(bytes);
      if (!type || bytes.length > MAX_IMAGE_BYTES || total + bytes.length > 16_000_000) continue;
      total += bytes.length;
      found.push({ image: await blobToDataUrl(new Blob([bytes], { type })), type });
    } catch (error) {
      console.error("Product photo download failed", error);
    }
  }
  if (found.length) {
    let picks = [0];
    if (found.length > 1) {
      try { picks = await pickGarmentPhotos(found.map((f) => f.image)); } catch (error) { console.error("Gallery analysis unavailable; using the main photo", error); }
    }
    return { name, photos: picks.flatMap((i) => found[i] ?? []) };
  }
  throw new Error("We couldn't find a usable product photo on that page. Save the photo and upload it instead.");
}
