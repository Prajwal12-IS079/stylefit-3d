// Each browser gets its own private wardrobe key (no accounts).
export function getDeviceKey(): string {
  const k = "styled-wardrobe-key";
  let v = localStorage.getItem(k);
  if (!v) {
    v = crypto.randomUUID();
    localStorage.setItem(k, v);
  }
  return v;
}
