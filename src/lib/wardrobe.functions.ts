import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { GARMENT_TYPES, type GarmentType } from "./wardrobe-style";
import { detectItem, generateTryOn, ownerHash } from "./wardrobe.server";

export type WardrobeItem = {
  id: string;
  category: "top" | "bottom" | "dress" | "shoes" | "outerwear";
  colour: string;
  garmentType: GarmentType | null;
  imageUrl: string;
  createdAt: string;
};

// The key field is ignored now; ownership comes from the signed-in account.
const keySchema = z.string().uuid().optional().catch(undefined);

export const listWardrobe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ key: keySchema }).parse(d))
  .handler(async ({ data, context }): Promise<WardrobeItem[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const owner = context.userId;
    const { data: rows, error } = await supabaseAdmin
      .from("wardrobe_items")
      .select("id, category, colour, garment_type, image_url, created_at")
      .eq("owner_key", owner)
      .order("created_at", { ascending: false });
    if (error) throw new Error("Could not load wardrobe");
    const paths = rows.map((r) => r.image_url);
    const signed = paths.length
      ? (await supabaseAdmin.storage.from("wardrobe").createSignedUrls(paths, 3600)).data ?? []
      : [];
    return rows.map((r, i) => ({
      id: r.id,
      category: r.category as WardrobeItem["category"],
      colour: r.colour,
      garmentType: GARMENT_TYPES.find((g) => g === r.garment_type) ?? null,
      imageUrl: signed[i]?.signedUrl ?? "",
      createdAt: r.created_at,
    }));
  });

export const addWardrobeItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Invalid upload");
    const file = d.get("file");
    if (!(file instanceof File) || !file.type.startsWith("image/") || file.size > 10_000_000)
      throw new Error("Please choose an image under 10 MB");
    return { key: keySchema.parse(d.get("key") ?? undefined), file };
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const owner = context.userId;
    const ext = (data.file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${owner}/${crypto.randomUUID()}.${ext}`;
    const { error: ue } = await supabaseAdmin.storage
      .from("wardrobe")
      .upload(path, data.file, { contentType: data.file.type });
    if (ue) throw new Error("Upload failed. Please try another photo.");
    const { data: s } = await supabaseAdmin.storage.from("wardrobe").createSignedUrl(path, 600);
    if (!s) throw new Error("Uploaded photo not found");
    let detected: Awaited<ReturnType<typeof detectItem>>;
    try {
      detected = await detectItem(s.signedUrl);
    } catch (error) {
      console.error("Clothing classification unavailable; keeping uploaded photo", error);
      detected = { category: "top", colour: "unknown", garmentType: "other" };
    }
    const { error } = await supabaseAdmin.from("wardrobe_items").insert({
      owner_key: owner,
      user_id: owner,
      category: detected.category,
      colour: detected.colour,
      garment_type: detected.garmentType,
      image_url: path,
    });
    if (error) {
      await supabaseAdmin.storage.from("wardrobe").remove([path]);
      throw new Error("Could not save item. Your photo is still available; please retry.");
    }
    return detected;
  });

// Deletes only rows the signed-in account owns, then their stored photos.
export const removeWardrobeItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("wardrobe_items")
      .delete()
      .eq("owner_key", context.userId)
      .in("id", data.ids)
      .select("image_url");
    if (error) throw new Error("Could not remove those pieces");
    const paths = rows.map((r) => r.image_url);
    if (paths.length) await supabaseAdmin.storage.from("wardrobe").remove(paths);
    return { removed: rows.length };
  });

export const tryOnOutfit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Invalid request");
    const frame = d.get("frame");
    if (!(frame instanceof File) || frame.size > 8_000_000) throw new Error("Invalid camera frame");
    const ids = z.array(z.string().uuid()).min(1).max(6).parse(d.getAll("itemId"));
    return { key: keySchema.parse(d.get("key") ?? undefined), frame, ids };
  })
  .handler(async ({ data, context }): Promise<{ image: string } | { error: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const owner = context.userId;
    const { data: rows } = await supabaseAdmin
      .from("wardrobe_items")
      .select("image_url")
      .eq("owner_key", owner)
      .in("id", data.ids);
    if (!rows || rows.length === 0) return { error: "Those items aren't in your wardrobe." };
    const garments: Blob[] = [];
    for (const r of rows) {
      const { data: blob } = await supabaseAdmin.storage.from("wardrobe").download(r.image_url);
      if (blob) garments.push(new File([blob], "item.jpg", { type: blob.type || "image/jpeg" }));
    }
    try {
      return { image: await generateTryOn(data.frame, garments) };
    } catch (e) {
      console.error("try-on failed", e);
      return { error: "The try-on couldn't be generated. Please retry." };
    }
  });

// Moves items this browser saved before accounts existed onto the signed-in account.
export const claimDeviceItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ key: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const old = await ownerHash(data.key);
    await supabaseAdmin.from("wardrobe_items").update({ owner_key: context.userId, user_id: context.userId }).eq("owner_key", old);
    return { ok: true };
  });
