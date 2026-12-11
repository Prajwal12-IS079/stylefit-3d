import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { matchesImageSignature, validateClothingFile } from "./clothing-validation";

export const extractClothing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Invalid image upload.");
    const file = input.get("file");
    if (!(file instanceof File)) throw new Error("Choose a clothing image.");
    validateClothingFile(file);
    const focus = String(input.get("focus") ?? "").trim().slice(0, 100);
    return { file, focus };
  })
  .handler(async ({ data }) => {
    if (!matchesImageSignature(new Uint8Array(await data.file.slice(0, 12).arrayBuffer()), data.file.type)) throw new Error("This file is not a valid JPG, PNG or WEBP image.");
    const { extractGarment } = await import("./clothing-extraction.server");
    try {
      return await extractGarment(data.file, data.focus);
    } catch (error) {
      console.error("Clothing extraction failed", error);
      throw new Error(error instanceof Error ? error.message : "Clothing extraction failed. Please retry.");
    }
  });