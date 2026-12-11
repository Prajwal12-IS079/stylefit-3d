export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 10_000_000;

export function validateClothingFile(file: { type: string; size: number }) {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error("Choose a JPG, PNG or WEBP image.");
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) throw new Error("Choose an image under 10 MB.");
}

export function matchesImageSignature(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/png") return [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v);
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}