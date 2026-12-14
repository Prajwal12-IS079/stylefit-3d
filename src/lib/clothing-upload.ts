import { validateClothingFile } from "./clothing-validation";

// Both steps use the existing authenticated server functions from the UI.
// A rejected extraction never reaches the save step.
export async function uploadIsolatedGarment<T>(
  file: File,
  extract: (data: FormData) => Promise<{ image: string }>,
  save: (data: FormData) => Promise<T>,
): Promise<T> {
  validateClothingFile(file);
  const original = new FormData();
  original.append("file", file);
  const result = await extract(original);
  const blob = await (await fetch(result.image)).blob();
  const isolated = new File([blob], "isolated-garment.png", { type: "image/png" });
  validateClothingFile(isolated);
  const data = new FormData();
  data.append("file", isolated);
  return save(data);
}