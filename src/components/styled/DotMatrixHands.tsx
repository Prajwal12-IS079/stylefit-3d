import { useEffect, useRef } from "react";
import hands from "@/assets/styled-hands.webp.asset.json";

const hash = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const smooth = (a: number, b: number, x: number) => {
  const v = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return v * v * (3 - 2 * v);
};
const mixAt = (t: number, on: number, off: number) => smooth(on, on + 1.6, t) * (1 - smooth(off, off + 1.6, t));

export function DotMatrixHands({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let disposed = false;
    let frame = 0;
    let width = 0, height = 0, cols = 0, rows = 0, step = 0, rowStep = 0;
    let seeds = new Float32Array();
    const fields = [document.createElement("canvas"), document.createElement("canvas")];
    const contexts = fields.map((field) => field.getContext("2d", { willReadFrequently: true })!);
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.fetchPriority = "high";
    let tiles: HTMLCanvasElement[] = [];
    const resize = () => {
      width = canvas.clientWidth; height = canvas.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      step = Math.max(5, width / 205); rowStep = step * 2.05;
      cols = Math.ceil(width / step); rows = Math.ceil(height / rowStep);
      fields.forEach((field) => { field.width = cols; field.height = rows; });
      seeds = new Float32Array(cols * rows);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) seeds[j * cols + i] = .55 * hash(i, j) + .45 * hash(j * 3.1, 7.7);
    };
    const render = (elapsed: number) => {
      if (!tiles.length || !width || !height) return;
      const t = elapsed % 20, a = 2 * Math.PI * t / 20;
      const portrait = height > width;
      const hw = width * (portrait ? .66 : .53), hh = hw * (.4 * 1520) / (.47 * 2688);
      const cy = height * (portrait ? .66 : .54);
      contexts.forEach((field, pose) => {
        field.setTransform(1, 0, 0, 1, 0, 0);
        field.fillStyle = "white"; field.fillRect(0, 0, cols, rows);
        for (let side = 0; side < 2; side++) {
          const tile = tiles[pose * 2 + side];
          if (!tile) continue;
          const ph = side * Math.PI;
          const reach = (.035 * Math.sin(a + ph) + .012 * Math.sin(2 * a + 1.3 + ph)) * width;
          const x = side === 0 ? reach - width * .045 : width - hw + width * .045 - reach;
          const pivot = side === 0 ? x : x + hw;
          field.save(); field.scale(cols / width, rows / height);
          field.translate(pivot, cy); field.rotate((side === 0 ? 1 : -1) * .045 * Math.sin(a + 2.1 + ph));
          const scale = 1 + .07 * Math.sin(a + .9 + ph);
          field.scale(scale, scale); field.translate(-pivot, -cy);
          field.drawImage(tile, x, cy - hh / 2, hw, hh); field.restore();
        }
      });
      const dataA = contexts[0]!.getImageData(0, 0, cols, rows).data;
      const dataB = contexts[1]!.getImageData(0, 0, cols, rows).data;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = getComputedStyle(canvas).getPropertyValue("--entry-dot").trim();
      const tick = Math.floor(t * 7), levels = [0, .26, .52, .78, 1];
      for (let j = 0; j < rows; j++) {
        const shift = hash(j, tick) > .965 ? Math.round((hash(tick, j) - .5) * 8) : 0;
        for (let i = 0; i < cols; i++) {
          const seed = seeds[j * cols + i] ?? 0;
          const m = i < cols / 2 ? mixAt(t, 6.2, 14.6) : mixAt(t, 2.4, 10.4);
          const sample = j * cols + Math.max(0, Math.min(cols - 1, i - shift));
          const lum = ((seed < m ? dataB : dataA)[sample * 4] ?? 255) / 255;
          let v = Math.max(0, Math.min(1, (1 - lum - .16) / .42));
          if (m > .001 && m < .999 && Math.abs(seed - m) < .12) v *= Math.abs(seed - m) / .12 * (hash(i + tick, j) <= .4 ? .3 : 1);
          v *= .86 + .14 * Math.sin(t * 3.2 + seed * 40);
          const cx = Math.abs((i + .5) / cols - .5);
          v *= smooth(Math.max(.035, 80 / width), Math.max(.11, 135 / width), cx);
          const ex = cx / (portrait ? .44 : .2);
          const ey = ((j + .5) * rowStep / height - (portrait ? .33 : .385)) / .085;
          v *= smooth(.85, 1.25, Math.hypot(ex, ey));
          let level = 0;
          for (const candidate of levels) if (v >= candidate - .13) level = candidate;
          if (!level) continue;
          const radius = step * .46 * (level === .26 ? .38 : level);
          ctx.beginPath(); ctx.arc((i + .5) * step, (j + .5) * rowStep, radius, 0, Math.PI * 2); ctx.fill();
        }
      }
      canvas.dataset["ready"] = "true";
    };
    let time = 0, previous = 0;
    const loop = (now: number) => {
      if (disposed) return;
      if (!pausedRef.current && !document.hidden) time += previous ? (now - previous) / 1000 : 0;
      previous = now;
      render(time);
      frame = requestAnimationFrame(loop);
    };
    image.onload = () => {
      if (disposed) return;
      tiles = [[0, .06], [.53, .06], [0, .55], [.53, .55]].map(([x = 0, y = 0]) => {
        const tile = document.createElement("canvas");
        tile.width = 420; tile.height = Math.round(420 * image.height * .4 / (image.width * .47));
        const tileCtx = tile.getContext("2d")!;
        tileCtx.imageSmoothingQuality = "high";
        tileCtx.drawImage(image, x * image.width, y * image.height, .47 * image.width, .4 * image.height, 0, 0, tile.width, tile.height);
        return tile;
      });
      resize(); frame = requestAnimationFrame(loop);
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas);
    image.src = hands.url;
    return () => { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); image.onload = null; };
  }, []);
  return <canvas ref={ref} className="entry-hands" aria-hidden="true" data-testid="animated-hands" />;
}
