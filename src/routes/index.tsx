import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import "../runway.css";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Styled — Runway" },
      { name: "description", content: "A runway lookbook where six looks stand in a line into the distance and every drag brings the next one to the front." },
      { property: "og:title", content: "Styled — Runway" },
      { property: "og:description", content: "A runway lookbook where six looks stand in a line into the distance and every drag brings the next one to the front." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const MODELS = "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261102_042056_1a704ff7-b0e5-4a9f-bbda-62392b819fb6.png&w=3840&q=85";
const PIECES = "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261102_042057_080e85b0-b4aa-4072-8eb9-2304c7baf42b.png&w=2400&q=85";
const LOOKS = [[12, 176], [178, 330], [331, 470], [476, 633], [634, 767], [767, 956]] as const;
const Y0 = 48, Y1 = 496, FIRST = 15;
const ITEMS: [number, number, number, number, string, string][] = [
  [26, 224, 28, 214, "Feather Jacket", "$2,900"], [304, 412, 22, 236, "Satin Wide Leg Trousers", "$1,450"],
  [530, 666, 12, 242, "Pleated Dress", "$2,200"], [752, 922, 100, 146, "Gold Waist Belt", "$420"],
  [70, 176, 246, 466, "Satin Trench Dress", "$2,350"], [294, 422, 294, 432, "Top Handle Bag", "$980"],
  [508, 688, 240, 452, "Billow Sleeve Blouse", "$860"], [780, 890, 252, 466, "Tie Waist Trousers", "$740"],
  [64, 178, 484, 698, "Powder Long Coat", "$1,980"], [316, 396, 482, 698, "Ivory Straight Trousers", "$690"],
  [530, 672, 508, 682, "Sculpted Ruffle Top", "$1,120"], [754, 916, 484, 700, "Pleated Maxi Skirt", "$1,340"],
];
const KX = [1.2, .744, .496, .346, .235, .15, .085], KF = [1.14, .89, .777, .704, .651, .616, .59],
  KH = [1.18, .832, .574, .436, .334, .258, .19], KB = [0, 0, 1.5, 4, 8, 12, 17], KO = [1, 1, 1, 1, .86, .5, 0];
const N = LOOKS.length;
const wrap = (x: number, n: number) => ((x % n) + n) % n;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const HEART = "M12 20S3.5 15 3.5 9A4.6 4.6 0 0 1 12 6.6 4.6 4.6 0 0 1 20.5 9C20.5 15 12 20 12 20Z";

function Crop({ href, x0, y0, w, h, sw, sh }: { href: string; x0: number; y0: number; w: number; h: number; sw: number; sh: number }) {
  const vb = `${x0} ${y0} ${w} ${h}`;
  return (
    <svg viewBox={vb} aria-hidden="true">
      <svg x={x0} y={y0} width={w} height={h} viewBox={vb}>
        <image href={href} width={sw} height={sh} />
      </svg>
    </svg>
  );
}

function Index() {
  const stageRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const rollRef = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  const [cart, setCart] = useState(0);
  const [faves, setFaves] = useState<boolean[]>(() => ITEMS.map(() => false));

  useEffect(() => {
    const stage = stageRef.current!, rail = railRef.current!, ring = ringRef.current!, roll = rollRef.current!;
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const people = Array.from(stage.querySelectorAll<HTMLElement>(".m")).map((e, i) => {
      const [a, b] = LOOKS[i]!;
      return { e, r: (b - a) / (Y1 - Y0), f: "", o: "" };
    });
    const cards = Array.from(rail.querySelectorAll<HTMLElement>(".card"));
    let W = 0, H = 0, base = 0, cardS = 0, side = false, dirty = true, p = 0, target = 0, last = 0;
    let mx = 0, my = 0, cx = 0, cy = 0, down = false, sx = 0, st = 0, moved = 0;
    let wheelT: ReturnType<typeof setTimeout> | undefined, raf = 0, alive = true;

    const size = () => {
      W = stage.clientWidth; H = stage.clientHeight; base = H * 1.2; side = innerWidth <= 820;
      people.forEach((m) => { m.e.style.width = base * m.r + "px"; m.e.style.height = base + "px"; });
      cardS = side ? 160 : rail.clientHeight / 3;
      cards.forEach((c) => (c.style.height = side ? "100%" : cardS + "px"));
      dirty = true;
    };
    const paint = () => {
      people.forEach((m, i) => {
        let d = wrap(i - p, N); if (d > N - 1) d -= N;
        const k = clamp(d + 1, 0, 6), a = Math.floor(k), b = Math.min(6, a + 1), t = k - a;
        const mix = (A: number[]) => A[a]! + (A[b]! - A[a]!) * t;
        const h = mix(KH) * H, s = h / base, w = h * m.r, x = mix(KX) * W - w / 2, y = mix(KF) * H - h;
        m.e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        const f = mix(KB) / s, fs = f < .2 ? "none" : `blur(${f.toFixed(1)}px)`, o = mix(KO).toFixed(3);
        if (fs !== m.f) { m.f = fs; m.e.style.filter = fs; }
        if (o !== m.o) { m.o = o; m.e.style.opacity = o; }
        m.e.style.zIndex = String(100 - Math.round(d * 10));
      });
      const all = cardS * ITEMS.length;
      cards.forEach((c, i) => {
        let y = wrap(i * cardS - p * 2 * cardS, all); if (y > all - cardS) y -= all;
        c.style.transform = side ? `translate3d(${y.toFixed(1)}px,0,0)` : `translate3d(0,${y.toFixed(1)}px,0)`;
      });
      const lh = (roll.firstChild as HTMLElement | null)?.offsetHeight ?? 0;
      roll.style.transform = `translate3d(0,${(-wrap(p, N) * lh).toFixed(1)}px,0)`;
    };
    const loop = (now: number) => {
      const dt = Math.min(50, now - last) || 16; last = now;
      const was = p;
      if (calm) p = target; else p += (target - p) * (1 - Math.exp(-dt * .0072));
      if (Math.abs(target - p) < .0004) p = target;
      if (p !== was || dirty) { dirty = false; paint(); }
      cx += (mx - cx) * .32; cy += (my - cy) * .32;
      ring.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      raf = requestAnimationFrame(loop);
    };
    const PULL = () => Math.max(150, W * .2);
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse") ring.classList.add("show"); };
    const leave = () => ring.classList.remove("show");
    const move = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
      if (!down) return;
      const dx = e.clientX - sx; moved = Math.max(moved, Math.abs(dx)); target = st + dx / PULL();
    };
    const press = (e: PointerEvent) => {
      if ((e.target as Element).closest("a")) return;
      down = true; sx = e.clientX; st = target; moved = 0; stage.setPointerCapture(e.pointerId); ring.classList.add("drag");
    };
    const release = (e: PointerEvent) => {
      if (!down) return; down = false; ring.classList.remove("drag");
      if (moved < 6) {
        const hit = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList?.contains("m")) as HTMLElement | undefined;
        if (hit) { const d = Math.round(wrap(Number(hit.dataset["i"]) - target, N)); if (d > 0 && d < N) target = Math.round(target) + d; }
      } else target = Math.round(target);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); target += clamp(e.deltaY + e.deltaX, -120, 120) / 420;
      clearTimeout(wheelT); wheelT = setTimeout(() => { target = Math.round(target); }, 150);
    };
    const key = (e: KeyboardEvent) => {
      if (["ArrowRight", "ArrowDown"].includes(e.key)) { e.preventDefault(); target = Math.round(target) + 1; }
      if (["ArrowLeft", "ArrowUp"].includes(e.key)) { e.preventDefault(); target = Math.round(target) - 1; }
    };
    addEventListener("resize", size);
    addEventListener("keydown", key);
    stage.addEventListener("pointerenter", enter);
    stage.addEventListener("pointerleave", leave);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerdown", press);
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("wheel", wheel, { passive: false });
    Promise.all([MODELS, PIECES].map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); }))
      .then(() => document.fonts.ready)
      .then(() => { if (!alive) return; size(); paint(); setReady(true); });
    size(); raf = requestAnimationFrame(loop);
    return () => {
      alive = false; cancelAnimationFrame(raf); clearTimeout(wheelT);
      removeEventListener("resize", size); removeEventListener("keydown", key);
      stage.removeEventListener("pointerenter", enter); stage.removeEventListener("pointerleave", leave);
      stage.removeEventListener("pointermove", move); stage.removeEventListener("pointerdown", press);
      stage.removeEventListener("pointerup", release); stage.removeEventListener("pointercancel", release);
      stage.removeEventListener("wheel", wheel);
    };
  }, []);

  return (
    <div className="rw">
      <div className="page">
        <header>
          <div className="r1">
            <Link className="brand wide" to="/" aria-label="Styled">Styled</Link>
            <nav className="tabs wide" aria-label="Sections">
              <Link className="on" to="/" aria-current="page">Runway</Link>
              <Link to="/wardrobe">Wardrobe</Link>
              <Link to="/stylist">Stylist</Link>
              <Link to="/try-on">Try-on</Link>
              <Link to="/live">Live</Link>
            </nav>
            <div className="acct wide">
              <Link to="/wardrobe" aria-label="Wardrobe">
                <svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
              </Link>
              <Link to="/stylist" aria-label="Stylist"><svg viewBox="0 0 24 24"><path d={HEART} /></svg></Link>
              <Link to="/try-on" aria-label="Try-on"><svg viewBox="0 0 24 24"><path d="M5 8h14l1 13H4Z" /><path d="M9 10V6a3 3 0 0 1 6 0v4" /></svg></Link>
              <Link to="/wardrobe">Cart ({cart})</Link>
            </div>
          </div>
          <nav className="r2 wide" aria-label="Departments">
            <Link to="/wardrobe">My Wardrobe</Link>
            <Link to="/stylist">AI Stylist</Link>
            <Link to="/try-on">Fitting Room</Link>
            <Link to="/live">Live Try-on</Link>
          </nav>
        </header>
        <main>
          <section ref={stageRef} className="stage" aria-label="Runway looks. Drag, scroll or use the arrow keys to change look." tabIndex={0}>
            <div className="line">
              {LOOKS.map(([a, b], i) => (
                <div key={i} className="m" data-i={i}>
                  <Crop href={MODELS} x0={a} y0={Y0} w={b - a} h={Y1 - Y0} sw={960} sh={540} />
                </div>
              ))}
            </div>
            <div className="intro">
              <h2 className="wide">Spring Summer 2027</h2>
              <p>A study in softness and strength. The new season edit from Styled blends delicate textures and modern silhouettes, crafted for a more beautiful tomorrow.</p>
            </div>
            <div className="tag">
              <div className="look wide" aria-live="polite">
                <span>Look</span>
                <span className="win"><span className="roll" ref={rollRef}>
                  {Array.from({ length: N + 1 }, (_, i) => <b key={i}>{FIRST + (i % N)}</b>)}
                </span></span>
              </div>
              <Link className="shop wide" to="/try-on">Try the look</Link>
            </div>
            <div className="ring" ref={ringRef} />
          </section>
          <aside ref={railRef} className="rail" aria-label="Pieces in this look">
            {ITEMS.map(([a, b, c, d, name, price], i) => (
              <article key={name} className={"card" + (i % 2 ? " alt" : "")}>
                <button className="fav" aria-pressed={faves[i]} aria-label={`Save ${name}`}
                  onClick={() => setFaves((f) => f.map((v, j) => (j === i ? !v : v)))}>
                  <svg viewBox="0 0 24 24"><path d={HEART} /></svg>
                </button>
                <span className="shot"><Crop href={PIECES} x0={a} y0={c} w={b - a} h={d - c} sw={960} sh={720} /></span>
                <div className="meta">
                  <h3 className="wide">{name}</h3>
                  <span>{price}</span>
                  <button className="add" aria-label={`Add ${name} to cart`} onClick={() => setCart((n) => n + 1)} />
                </div>
              </article>
            ))}
          </aside>
        </main>
      </div>
      <div className={"wait" + (ready ? " gone" : "")} />
    </div>
  );
}
