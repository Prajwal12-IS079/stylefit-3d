// Browser-only helpers for the live try-on overlay.
export type Pt = { x: number; y: number; visibility?: number };

// Removes the white backdrop from the AI cut-out and crops to the garment.
export async function makeTransparent(dataUrl: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  let minX = c.width, minY = c.height, maxX = 0, maxY = 0;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i] ?? 0, g = p[i + 1] ?? 0, b = p[i + 2] ?? 0;
    const light = Math.min(r, g, b);
    // Soft edge: near-white fades out instead of a hard cut.
    const a = light > 245 ? 0 : light > 225 ? Math.round(((245 - light) / 20) * 255) : 255;
    p[i + 3] = a;
    if (a > 0) {
      const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width);
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
  }
  ctx.putImageData(d, 0, 0);
  if (maxX <= minX || maxY <= minY) return c;
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext("2d")!.drawImage(c, -minX, -minY);
  return out;
}

const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

// Places the garment on the body using pose landmarks (pixel coordinates). Returns false if the body isn't in view.
export function drawGarment(ctx: CanvasRenderingContext2D, g: HTMLCanvasElement, lm: Pt[], category: string): boolean {
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  if (!ls || !rs || !lh || !rh) return false;
  const seen = (p: Pt) => (p.visibility ?? 1) > 0.5;
  const aspect = g.height / g.width;
  let anchor: Pt, angle: number, w: number, lift: number;
  if (category === "bottom") {
    if (!seen(lh) || !seen(rh)) return false;
    anchor = mid(rh, lh);
    angle = Math.atan2(lh.y - rh.y, lh.x - rh.x);
    w = dist(lh, rh) * 2.1;
    lift = 0.04;
  } else if (category === "shoes") {
    return false;
  } else {
    if (!seen(ls) || !seen(rs)) return false;
    anchor = mid(rs, ls);
    angle = Math.atan2(ls.y - rs.y, ls.x - rs.x);
    const torso = dist(anchor, mid(rh, lh));
    w = dist(ls, rs) * (category === "outerwear" ? 1.95 : 1.8);
    // Keep the length sensible for the torso when the photo's proportions are unusual.
    const want = torso * (category === "dress" ? 2.6 : category === "outerwear" ? 1.45 : 1.3);
    const h0 = w * aspect;
    if (h0 > want * 1.35 || h0 < want * 0.7) w = want / aspect;
    lift = 0.12;
  }
  const h = w * aspect;
  ctx.save();
  ctx.translate(anchor.x, anchor.y);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.97;
  ctx.drawImage(g, -w / 2, -h * lift, w, h);
  ctx.restore();
  return true;
}
