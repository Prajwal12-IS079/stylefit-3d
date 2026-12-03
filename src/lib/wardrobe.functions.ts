import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { detectItem } from "./wardrobe.server";

export type WardrobeItem = {
  id: string;
  category: "top" | "bottom" | "dress" | "shoes" | "outerwear";
  colour: string;
  imageUrl: string;
  createdAt: string;
};

export const listWardrobe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WardrobeItem[]> => {
    const { data, error } = await context.supabase
      .from("wardrobe_items")
      .select("id, category, colour, image_url, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error("Could not load wardrobe");
    const paths = data.map((r) => r.image_url);
    const signed = paths.length
      ? (await context.supabase.storage.from("wardrobe").createSignedUrls(paths, 3600)).data ?? []
      : [];
    return data.map((r, i) => ({
      id: r.id,
      category: r.category as WardrobeItem["category"],
      colour: r.colour,
      imageUrl: signed[i]?.signedUrl ?? "",
      createdAt: r.created_at,
    }));
  });

export const addWardrobeItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ path: z.string().min(3).max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!data.path.startsWith(`${context.userId}/`)) throw new Error("Invalid file");
    const { data: s, error: se } = await context.supabase.storage
      .from("wardrobe")
      .createSignedUrl(data.path, 600);
    if (se || !s) throw new Error("Uploaded photo not found");
    const detected = await detectItem(s.signedUrl);
    const { error } = await context.supabase.from("wardrobe_items").insert({
      user_id: context.userId,
      category: detected.category,
      colour: detected.colour,
      image_url: data.path,
    });
    if (error) throw new Error("Could not save item");
    return detected;
  });
