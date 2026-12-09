import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { detectItem, generateTryOn, ownerHash } from "./wardrobe.server";

export type WardrobeItem = {
  id: string;
  category: "top" | "bottom" | "dress" | "shoes" | "outerwear";
  colour: string;
  imageUrl: string;
  createdAt: string;
};

const keySchema = z.string().uuid();

export const listWardrobe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WardrobeItem[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const owner = context.userId;
    const { data: rows, error } = await supabaseAdmin
      .from("wardrobe_items")
      .select("id, category, colour, image_url, created_at")
      .eq("user_id", owner)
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
    return { file };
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
    const detected = await detectItem(s.signedUrl);
    const { error } = await supabaseAdmin.from("wardrobe_items").insert({
      user_id: owner,
      category: detected.category,
      colour: detected.colour,
      image_url: path,
    });
    if (error) throw new Error("Could not save item");
    return detected;
  });

export const tryOnOutfit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Invalid request");
    const frame = d.get("frame");
    if (!(frame instanceof File) || frame.size > 8_000_000) throw new Error("Invalid camera frame");
    const ids = z.array(z.string().uuid()).min(1).max(6).parse(d.getAll("itemId"));
    return { frame, ids };
  })
  .handler(async ({ data, context }): Promise<{ image: string } | { error: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const owner = context.userId;
    const { data: rows } = await supabaseAdmin
      .from("wardrobe_items")
      .select("image_url")
      .eq("user_id", owner)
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

const imageFile = (v: FormDataEntryValue | null, max: number) => {
  if (!(v instanceof File) || !v.type.startsWith("image/") || v.size > max) throw new Error("Please choose an image under 10 MB");
  return v;
};

export const prepareLiveGarment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Invalid upload");
    return { file: imageFile(d.get("file"), 10_000_000) };
  })
  .handler(async ({ data }): Promise<{ cutout: string; category: string; colour: string } | { error: string }> => {
    const { blobToDataUrl, cutoutGarment } = await import("./wardrobe.server");
    try {
      const [cutout, detected] = await Promise.all([
        cutoutGarment(data.file),
        detectItem(await blobToDataUrl(data.file)),
      ]);
      return { cutout, ...detected };
    } catch (e) {
      console.error("garment prep failed", e);
      return { error: "We couldn't read that photo. Please try another." };
    }
  });

export const tryOnUploaded = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Invalid request");
    return {
      frame: imageFile(d.get("frame"), 8_000_000),
      garment: imageFile(d.get("garment"), 10_000_000),
    };
  })
  .handler(async ({ data }): Promise<{ image: string } | { error: string }> => {
    try {
      return { image: await generateTryOn(data.frame, [data.garment]) };
    } catch (e) {
      console.error("live try-on failed", e);
      return { error: "The photo-real version couldn't be made. Please retry." };
    }
  });

// Moves items saved on this device before accounts existed into the signed-in account.
export const claimDeviceItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ key: keySchema }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const owner = await ownerHash(data.key);
    const { data: rows } = await supabaseAdmin
      .from("wardrobe_items")
      .update({ user_id: context.userId, owner_key: null })
      .eq("owner_key", owner)
      .is("user_id", null)
      .select("id");
    return { moved: rows?.length ?? 0 };
  });


export const dressModel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ model: z.string(), ids: z.array(z.string().uuid()).min(1).max(6) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ image: string } | { error: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("wardrobe_items")
      .select("image_url")
      .eq("user_id", context.userId)
      .in("id", data.ids);
    if (!rows || rows.length === 0) return { error: "Those items aren't in your wardrobe." };
    const { MODELS } = await import("./models");
    const { getRequest } = await import("@tanstack/react-start/server");
    const m = MODELS.find((x) => x.id === data.model);
    if (!m) return { error: "Pick a model." };
    const res = await fetch(new URL(m.url, getRequest().url));
    if (!res.ok) return { error: "Model photo unavailable." };
    const model = new File([await res.blob()], "model.jpg", { type: "image/jpeg" });
    const garments: Blob[] = [];
    for (const r of rows) {
      const { data: blob } = await supabaseAdmin.storage.from("wardrobe").download(r.image_url);
      if (blob) garments.push(new File([blob], "item.jpg", { type: blob.type || "image/jpeg" }));
    }
    try {
      return { image: await generateTryOn(model, garments) };
    } catch (e) {
      console.error("dress model failed", e);
      return { error: "The model couldn't be dressed. Please retry." };
    }
  });
