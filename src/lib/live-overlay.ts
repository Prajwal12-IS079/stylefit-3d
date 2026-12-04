// Browser-only helpers for the live try-on overlay.
export type Pt = { x: number; y: number; z?: number; visibility?: number };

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

type V = { x: number; y: number };
const lerp = (a: V, b: V, t: number): V => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const add = (a: V, b: V, k = 1): V => ({ x: a.x + b.x * k, y: a.y + b.y * k });

// Draws one textured triangle (source triangle in the garment image → destination on the body).
function tri(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, s: [V, V, V], d: [V, V, V]) {
  const [s0, s1, s2] = s, [d0, d1, d2] = d;
  const den = (s1.x - s0.x) * (s2.y - s0.y) - (s2.x - s0.x) * (s1.y - s0.y);
  if (Math.abs(den) < 1e-6) return;
  const a = ((d1.x - d0.x) * (s2.y - s0.y) - (d2.x - d0.x) * (s1.y - s0.y)) / den;
  const b = ((d1.y - d0.y) * (s2.y - s0.y) - (d2.y - d0.y) * (s1.y - s0.y)) / den;
  const c = ((d2.x - d0.x) * (s1.x - s0.x) - (d1.x - d0.x) * (s2.x - s0.x)) / den;
  const e = ((d2.y - d0.y) * (s1.x - s0.x) - (d1.y - d0.y) * (s2.x - s0.x)) / den;
  const cx = (d0.x + d1.x + d2.x) / 3, cy = (d0.y + d1.y + d2.y) / 3;
  const grow = (p: V) => ({ x: p.x + (p.x - cx) * 0.04, y: p.y + (p.y - cy) * 0.04 }); // hides seams
  const g0 = grow(d0), g1 = grow(d1), g2 = grow(d2);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.lineTo(g2.x, g2.y); ctx.closePath(); ctx.clip();
  ctx.transform(a, b, c, e, d0.x - a * s0.x - c * s0.y, d0.y - b * s0.x - e * s0.y);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

let layer: HTMLCanvasElement | null = null;

// 3D fit: bends the garment over the body's shoulders/hips, follows turns and adds body-shaped shading.
export function drawGarment3D(ctx: CanvasRenderingContext2D, g: HTMLCanvasElement, lm: (Pt & { z?: number })[], category: string): boolean {
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  if (!ls || !rs || !lh || !rh || category === "shoes") return false;
  const seen = (p: Pt) => (p.visibility ?? 1) > 0.5;
  let tl: V, tr: V, bl: V, br: V;
  const sDir = { x: ls.x - rs.x, y: ls.y - rs.y };
  const sw = Math.hypot(sDir.x, sDir.y);
  const up = { x: sDir.y / (sw || 1), y: -sDir.x / (sw || 1) };
  const sMid = mid(rs, ls), hMid = mid(rh, lh);
  if (category === "bottom") {
    if (!seen(lh) || !seen(rh)) return false;
    const la = lm[27] && seen(lm[27]) ? lm[27] : lm[25], ra = lm[28] && seen(lm[28]) ? lm[28] : lm[26];
    if (!la || !ra) return false;
    const hDir = { x: lh.x - rh.x, y: lh.y - rh.y };
    tl = add(rh, hDir, -0.45); tr = add(lh, hDir, 0.45);
    bl = add(ra, hDir, -0.35); br = add(la, hDir, 0.35);
  } else {
    if (!seen(ls) || !seen(rs)) return false;
    const spread = category === "outerwear" ? 0.5 : 0.42;
    tl = add(add(rs, sDir, -spread), up, sw * 0.2);
    tr = add(add(ls, sDir, spread), up, sw * 0.2);
    const down = { x: hMid.x - sMid.x, y: hMid.y - sMid.y };
    const len = category === "dress" ? 1.4 : category === "outerwear" ? 0.3 : 0.15;
    const bMid = add(hMid, down, len);
    const half = { x: sDir.x * (0.5 + spread) * 0.95, y: sDir.y * (0.5 + spread) * 0.95 };
    bl = add(bMid, half, -1); br = add(bMid, half, 1);
  }
  const W = ctx.canvas.width, H = ctx.canvas.height;
  if (!layer) layer = document.createElement("canvas");
  if (layer.width !== W || layer.height !== H) { layer.width = W; layer.height = H; }
  const lc = layer.getContext("2d")!;
  lc.clearRect(0, 0, W, H);
  // Turning: depth difference between shoulders moves the "front" of the body sideways.
  const yaw = Math.max(-1, Math.min(1, ((ls.z ?? 0) - (rs.z ?? 0)) / (sw || 1)));
  const N = 8;
  const at = (u: number, v: number): V => {
    // Wrap around a cylinder: columns bunch up on the side turning away.
    const bend = u + Math.sin(u * Math.PI) * yaw * 0.12 * (u - 0.5) * 2;
    const p = lerp(lerp(tl, tr, bend), lerp(bl, br, bend), v);
    const bulge = Math.sin(u * Math.PI) * sw * 0.03; // chest curves toward camera, slight lift
    return add(p, up, bulge * (1 - v));
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const u0 = i / N, u1 = (i + 1) / N, v0 = j / N, v1 = (j + 1) / N;
    const s = (u: number, v: number): V => ({ x: u * g.width, y: v * g.height });
    tri(lc, g, [s(u0, v0), s(u1, v0), s(u1, v1)], [at(u0, v0), at(u1, v0), at(u1, v1)]);
    tri(lc, g, [s(u0, v0), s(u1, v1), s(u0, v1)], [at(u0, v0), at(u1, v1), at(u0, v1)]);
  }
  // Body-shaped shading so it reads as fabric on a rounded form.
  const left = lerp(tl, bl, 0.5), right = lerp(tr, br, 0.5);
  const grad = lc.createLinearGradient(left.x, left.y, right.x, right.y);
  const hc = 0.5 - yaw * 0.3;
  grad.addColorStop(0, "rgba(0,0,0,0.38)");
  grad.addColorStop(Math.max(0.05, hc - 0.2), "rgba(0,0,0,0.06)");
  grad.addColorStop(hc, "rgba(255,255,255,0.10)");
  grad.addColorStop(Math.min(0.95, hc + 0.2), "rgba(0,0,0,0.06)");
  grad.addColorStop(1, "rgba(0,0,0,0.38)");
  lc.globalCompositeOperation = "source-atop";
  lc.fillStyle = grad;
  lc.fillRect(0, 0, W, H);
  lc.globalCompositeOperation = "source-over";
  ctx.drawImage(layer, 0, 0);
  return true;
}

// Measures where the torso ends and the sleeves begin in the cut-out (fractions of width/height).
export type Shape = { left: number; right: number; sleeveV: number };
export function measureGarment(g: HTMLCanvasElement): Shape {
  const ctx = g.getContext("2d")!;
  const { width: W, height: H } = g;
  const d = ctx.getImageData(0, 0, W, H).data;
  const opaque = (x: number, y: number) => (d[(y * W + x) * 4 + 3] ?? 0) > 40;
  const row = Math.floor(H * 0.85);
  let l = 0, r = W - 1;
  while (l < W && !opaque(l, row)) l++;
  while (r > 0 && !opaque(r, row)) r--;
  const left = l / W, right = r / W;
  if (left < 0.12 || 1 - right < 0.12 || r <= l) return { left: 0, right: 1, sleeveV: 0 };
  const col = Math.floor(l / 2);
  let maxY = 0;
  for (let y = 0; y < H; y++) if (opaque(col, y)) maxY = y;
  return { left, right, sleeveV: Math.max(0.15, Math.min(0.6, maxY / H + 0.05)) };
}

// Full fit: torso bends over the body and each sleeve follows shoulder → elbow → wrist.
export function drawGarmentFull(ctx: CanvasRenderingContext2D, g: HTMLCanvasElement, shape: Shape, lm: Pt[], category: string): boolean {
  if (category === "bottom" || category === "shoes" || shape.sleeveV === 0) return drawGarment3D(ctx, g, lm, category);
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  if (!ls || !rs || !lh || !rh) return false;
  const seen = (p?: Pt) => !!p && (p.visibility ?? 1) > 0.5;
  if (!seen(ls) || !seen(rs)) return false;
  const sDir = { x: ls.x - rs.x, y: ls.y - rs.y };
  const sw = Math.hypot(sDir.x, sDir.y) || 1;
  const up = { x: sDir.y / sw, y: -sDir.x / sw };
  const sMid = mid(rs, ls), hMid = mid(rh, lh);
  const down = { x: hMid.x - sMid.x, y: hMid.y - sMid.y };
  const len = category === "dress" ? 1.4 : category === "outerwear" ? 0.3 : 0.15;
  const tl = add(add(rs, sDir, -0.14), up, sw * 0.18), tr = add(add(ls, sDir, 0.14), up, sw * 0.18);
  const bMid = add(hMid, down, len);
  const half = { x: sDir.x * 0.62, y: sDir.y * 0.62 };
  const bl = add(bMid, half, -1), br = add(bMid, half, 1);
  const W = ctx.canvas.width, H = ctx.canvas.height;
  if (!layer) layer = document.createElement("canvas");
  if (layer.width !== W || layer.height !== H) { layer.width = W; layer.height = H; }
  const lc = layer.getContext("2d")!;
  lc.clearRect(0, 0, W, H);
  const gw = g.width, gh = g.height;
  const s = (u: number, v: number): V => ({ x: u * gw, y: v * gh });
  const scale = Math.hypot(tr.x - tl.x, tr.y - tl.y) / ((shape.right - shape.left) * gw);
  const yaw = Math.max(-1, Math.min(1, ((ls.z ?? 0) - (rs.z ?? 0)) / sw));

  // Sleeves first so the torso covers the seam.
  const sleeve = (sh: Pt, el: Pt | undefined, wr: Pt | undefined, outer: number, inner: number, start: V) => {
    if (!el || !seen(el)) return;
    const end = wr && seen(wr) ? wr : add(el, { x: el.x - sh.x, y: el.y - sh.y }, 1);
    const path: V[] = [start, el, end];
    const seg0 = Math.hypot(el.x - start.x, el.y - start.y), seg1 = Math.hypot(end.x - el.x, end.y - el.y);
    const want = Math.min(seg0 + seg1, Math.abs(inner - outer) * gw * scale * 1.1);
    const along = (dd: number): { p: V; n: V } => {
      const i = dd <= seg0 ? 0 : 1;
      const t = i === 0 ? dd / (seg0 || 1) : (dd - seg0) / (seg1 || 1);
      const a = path[i]!, b = path[i + 1]!;
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      return { p: lerp(a, b, Math.min(1, t)), n: { x: -dy / l, y: dx / l } };
    };
    const width = shape.sleeveV * gh * scale;
    const M = 8, Nv = 3;
    const pt = (k: number, j: number): V => {
      const { p, n } = along((k / M) * want);
      const off = (j / Nv - 0.5) * width * (1 - (k / M) * 0.3);
      const sign = n.x * up.x + n.y * up.y > 0 ? 1 : -1; // sleeve's top edge stays on the outside
      return add(p, n, -off * sign);
    };
    const su = (kk: number) => inner + (outer - inner) * (kk / M);
    const sv = (jj: number) => (jj / Nv) * shape.sleeveV;
    for (let k = 0; k < M; k++) for (let j = 0; j < Nv; j++) {
      tri(lc, g, [s(su(k), sv(j)), s(su(k + 1), sv(j)), s(su(k + 1), sv(j + 1))], [pt(k, j), pt(k + 1, j), pt(k + 1, j + 1)]);
      tri(lc, g, [s(su(k), sv(j)), s(su(k + 1), sv(j + 1)), s(su(k), sv(j + 1))], [pt(k, j), pt(k + 1, j + 1), pt(k, j + 1)]);
    }
  };
  sleeve(rs, lm[14], lm[16], 0, shape.left + 0.02, add(rs, up, sw * 0.05));
  sleeve(ls, lm[13], lm[15], 1, shape.right - 0.02, add(ls, up, sw * 0.05));

  const N = 8;
  const at = (u: number, v: number): V => {
    const bend = u + Math.sin(u * Math.PI) * yaw * 0.12 * (u - 0.5) * 2;
    const p = lerp(lerp(tl, tr, bend), lerp(bl, br, bend), v);
    return add(p, up, Math.sin(u * Math.PI) * sw * 0.03 * (1 - v));
  };
  const tu = (u: number) => shape.left + (shape.right - shape.left) * u;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const u0 = i / N, u1 = (i + 1) / N, v0 = j / N, v1 = (j + 1) / N;
    tri(lc, g, [s(tu(u0), v0), s(tu(u1), v0), s(tu(u1), v1)], [at(u0, v0), at(u1, v0), at(u1, v1)]);
    tri(lc, g, [s(tu(u0), v0), s(tu(u1), v1), s(tu(u0), v1)], [at(u0, v0), at(u1, v1), at(u0, v1)]);
  }
  const left = lerp(tl, bl, 0.5), right = lerp(tr, br, 0.5);
  const grad = lc.createLinearGradient(left.x, left.y, right.x, right.y);
  const hc = 0.5 - yaw * 0.3;
  grad.addColorStop(0, "rgba(0,0,0,0.32)");
  grad.addColorStop(Math.max(0.05, hc - 0.2), "rgba(0,0,0,0.05)");
  grad.addColorStop(hc, "rgba(255,255,255,0.10)");
  grad.addColorStop(Math.min(0.95, hc + 0.2), "rgba(0,0,0,0.05)");
  grad.addColorStop(1, "rgba(0,0,0,0.32)");
  lc.globalCompositeOperation = "source-atop";
  lc.fillStyle = grad;
  lc.fillRect(0, 0, W, H);
  lc.globalCompositeOperation = "source-over";
  ctx.drawImage(layer, 0, 0);
  return true;
}
