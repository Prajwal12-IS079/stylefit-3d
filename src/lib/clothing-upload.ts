import { validateClothingFile } from "./clothing-validation";

// Both steps use the existing authenticated server functions from the UI.
// Keep the user's original when AI cannot preserve the garment.
export async function uploadIsolatedGarment<T>(
  file: File,
  extract: (data: FormData) => Promise<{ image: string }>,
  save: (data: FormData) => Promise<T>,
  onFallback?: () => void,
): Promise<T> {
  validateClothingFile(file);
  const original = new FormData();
  original.append("file", file);
  let isolated = file;
  let fallback = false;
  try {
    const result = await extract(original);
    const response = await fetch(result.image);
    if (!response.ok) throw new Error("Could not read extracted photo");
    const blob = await response.blob();
    isolated = new File([blob], "isolated-garment.png", { type: "image/png" });
    validateClothingFile(isolated);
  } catch {
    fallback = true;
  }
  const data = new FormData();
  data.append("file", isolated);
  const saved = await save(data);
  if (fallback) onFallback?.();
  return saved;
}