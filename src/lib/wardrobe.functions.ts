import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { detectItem, ownerHash } from "./wardrobe.server";

export type WardrobeItem = {
  id: string;
  category: "top" | "bottom" | "dress" | "shoes" | "outerwear";
  colour: string;
  imageUrl: string;
  createdAt: string;
};

const keySchema = z.string().uuid();

export const listWardrobe = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ key: keySchema }).parse(d))
  .handler(async ({ data }): Promise<WardrobeItem[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const owner = await ownerHash(data.key);
    const { data: rows, error } = await supabaseAdmin
      .from("wardrobe_items")
      .select("id, category, colour, image_url, created_at")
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
      imageUrl: signed[i]?.signedUrl ?? "",
      createdAt: r.created_at,
    }));
  });

export const addWardrobeItem = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Invalid upload");
    const file = d.get("file");
    if (!(file instanceof File) || !file.type.startsWith("image/") || file.size > 10_000_000)
      throw new Error("Please choose an image under 10 MB");
    return { key: keySchema.parse(d.get("key")), file };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const owner = await ownerHash(data.key);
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
      owner_key: owner,
      category: detected.category,
      colour: detected.colour,
      image_url: path,
    });
    if (error) throw new Error("Could not save item");
    return detected;
  });
