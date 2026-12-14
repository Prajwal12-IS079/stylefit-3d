import { Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type MouseEvent } from "react";
import type { WardrobeItem } from "@/lib/wardrobe.functions";
import { SECTION_LABEL } from "@/lib/wardrobe-style";

// Clothing rail: wardrobe pieces hang edge-on, turn to face on hover, and lift into a detail view on click.
const EASE = "cubic-bezier(.2,.8,.2,1)";
const AH = 720;
const WIDE = { aw: 1100, max: 8, gap: 86, pad: 150, margin: 264 };
const NARROW = { aw: 760, max: 5, gap: 110, pad: 90, margin: 240 };

const two = (n: number) => String(n).padStart(2, "0");
const nameOf = (it: WardrobeItem) => `${it.colour} ${it.category}`;
const kindOf = (it: WardrobeItem) => (it.garmentType && it.garmentType !== "other" ? SECTION_LABEL[it.garmentType] : it.category);
const ms = (n: number) => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : n);

function Hung({ item }: { item: WardrobeItem }) {
  return (
    <>
      <svg viewBox="0 0 100 22" className="rail-hanger" aria-hidden>
        <path d="M50 12V8c0-3 5-3 5-6a5 5 0 0 0-10 0" />
        <path d="M50 12 8 20.5h84Z" />
      </svg>
      <img src={item.imageUrl} alt="" draggable={false} className="rail-photo" />
    </>
  );
}

export function WardrobeRail({ items }: { items: WardrobeItem[] }) {
  const wrap = useRef<HTMLElement>(null);
  const big = useRef<HTMLDivElement>(null);
  const big2 = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const prevOpen = useRef(-1);
  const dir = useRef(1);
  const lastHov = useRef(0);
  const keyOpen = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const [width, setWidth] = useState(0);
  const [hovRaw, setHov] = useState(-1);
  const [openRaw, setOpen] = useState(-1);
  const [ghost, setGhost] = useState(-1);
  const [washed, setWashed] = useState(false);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const cfg = width < 560 ? NARROW : WIDE;
  const shown = items.slice(0, cfg.max);
  const n = shown.length;
  const hov = hovRaw < n ? hovRaw : -1;
  const open = openRaw < n ? openRaw : -1;
  const isOpen = washed && open >= 0;
  const k = width / cfg.aw;
  const cx = cfg.aw / 2;
  const slot = n > 1 ? Math.min(108, (cfg.aw - 2 * cfg.margin) / (n - 1)) : 0;
  const xOf = (i: number, h: number) => cx + (i - (n - 1) / 2) * slot + (h >= 0 && i !== h ? Math.sign(i - h) * cfg.gap : 0);
  if (hov >= 0) lastHov.current = hov;
  const capItem = shown[Math.min(lastHov.current, n - 1)];
  const cur = open >= 0 ? shown[open] : undefined;
  const old = ghost >= 0 ? shown[ghost] : undefined;

  const nearest = (e: PointerEvent | MouseEvent) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r || (e.clientY - r.top) / k > 440) return -1;
    const ax = (e.clientX - r.left) / k;
    let best = -1;
    let dist = Infinity;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(ax - xOf(i, hov));
      if (d < dist) { dist = d; best = i; }
    }
    return best;
  };
  const openG = (i: number) => {
    if (open >= 0) return;
    setHov(i);
    setOpen(i);
    setWashed(true);
  };
  const step = (d: number) => {
    if (!isOpen) return;
    dir.current = d;
    const next = (open + d + n) % n;
    setGhost(open);
    setOpen(next);
    setHov(next);
  };
  const closeG = () => {
    if (!isOpen) return;
    const i = open;
    big.current?.animate(
      [{ transform: "none", opacity: 1 }, { transform: `translate(${xOf(i, i) - cx}px,-8px) scale(.61)`, opacity: 1 }],
      { duration: ms(650), easing: EASE, fill: "forwards" },
    );
    setWashed(false);
    timer.current = window.setTimeout(() => {
      setOpen(-1);
      setHov(-1);
      if (keyOpen.current) buttons.current[i]?.focus({ preventScroll: true });
      keyOpen.current = false;
    }, ms(650));
  };

  useLayoutEffect(() => {
    const el = big.current;
    const prev = prevOpen.current;
    prevOpen.current = open;
    if (!el || open === prev) return;
    el.getAnimations().forEach((a) => a.cancel());
    if (open < 0) return;
    if (prev < 0) {
      el.animate(
        [{ transform: `translate(${xOf(open, open) - cx}px,-8px) scale(.61)`, opacity: 1 }, { transform: "none", opacity: 1 }],
        { duration: ms(750), easing: EASE, fill: "forwards" },
      );
      if (keyOpen.current) closeBtn.current?.focus({ preventScroll: true });
      return;
    }
    const d = dir.current;
    big2.current?.animate(
      [{ transform: "none", opacity: 1, filter: "blur(0)" }, { transform: `translateX(${-d * 120}px) scale(.94)`, opacity: 0, filter: "blur(6px)" }],
      { duration: ms(600), easing: EASE },
    );
    el.animate(
      [{ transform: `translateX(${d * 120}px) scale(.94)`, opacity: 0, filter: "blur(6px)" }, { transform: "none", opacity: 1, filter: "blur(0)" }],
      { duration: ms(600), easing: EASE, fill: "forwards" },
    );
    // Positions are read at the moment a piece opens; later layout changes must not replay the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "Escape") closeG();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onRackKey = (e: KeyboardEvent) => {
    if (open >= 0 || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    e.preventDefault();
    const next = e.key === "ArrowRight" ? Math.min(n - 1, hov + 1) : hov < 0 ? n - 1 : Math.max(0, hov - 1);
    setHov(next);
    buttons.current[next]?.focus({ preventScroll: true });
  };
  const band = ["Styled", "•", "Your wardrobe", "•", `${items.length} ${items.length === 1 ? "piece" : "pieces"}`, "•"];

  return (
    <section ref={wrap} className={`styled-rail${isOpen ? " is-open" : ""}`} aria-label="Your clothing rail" style={{ height: AH * k }}>
      {width > 0 && n > 0 && (
        <div className="rail-art" style={{ width: cfg.aw, height: AH, transform: `scale(${k})`, "--u": 1 / k } as CSSProperties}>
          <div className="rail-bar rail-dim" style={{ left: cfg.pad, right: cfg.pad }} />
          <div
            className="rail-rack rail-dim"
            inert={isOpen}
            onPointerMove={(e) => {
              if (open >= 0 || e.pointerType === "touch") return;
              const i = nearest(e);
              if (i >= 0 && i !== hov) setHov(i);
            }}
            onPointerLeave={(e) => {
              if (open < 0 && e.pointerType !== "touch") setHov(-1);
            }}
            onClick={(e) => {
              if (open >= 0) return;
              const i = nearest(e);
              if (i < 0) return;
              if (i === hov) openG(i);
              else setHov(i);
            }}
            onKeyDown={onRackKey}
          >
            {shown.map((it, i) => (
              <button
                key={it.id}
                ref={(el) => { buttons.current[i] = el; }}
                type="button"
                className={`rail-g${i === hov ? " is-face" : ""}`}
                style={{ left: xOf(i, hov), ...(i === open ? { visibility: "hidden" as const } : {}) }}
                aria-label={`View ${nameOf(it)}`}
                onFocus={() => { if (open < 0) setHov(i); }}
                onClick={(e) => {
                  e.stopPropagation();
                  keyOpen.current = true;
                  openG(i);
                }}
              >
                <span><Hung item={it} /></span>
              </button>
            ))}
          </div>
          {capItem && (
            <div className={`rail-cap rail-dimmer${hov >= 0 ? " is-on" : ""}`} style={{ left: xOf(Math.min(lastHov.current, n - 1), Math.min(lastHov.current, n - 1)) }} aria-hidden>
              <b>{nameOf(capItem)}</b>
              <span>{kindOf(capItem)}</span>
            </div>
          )}
          <Link to="/try-on" className="rail-pill rail-try rail-dim rail-dimmer">Try it on</Link>
          <div className="rail-band rail-dimmer" aria-hidden>
            <div className="rail-track">
              {Array.from({ length: 16 }, (_, r) => band.map((t, j) => <span key={`${r}-${j}`}>{t}</span>))}
            </div>
          </div>
          <div className="rail-det" inert={!isOpen}>
            <div className="rail-hit" onClick={closeG} />
            <div ref={big2} className="rail-big2">{old && <Hung item={old} />}</div>
            <div ref={big} className={`rail-big${open >= 0 ? " is-on" : ""}`}>{cur && <Hung item={cur} />}</div>
            <button type="button" className="rail-arr rail-prev" aria-label="Previous" onClick={() => step(-1)}>
              <svg viewBox="0 0 24 24" aria-hidden><path d="M15 5 8 12l7 7" /></svg>
            </button>
            <button type="button" className="rail-arr rail-next" aria-label="Next" onClick={() => step(1)}>
              <svg viewBox="0 0 24 24" aria-hidden><path d="m9 5 7 7-7 7" /></svg>
            </button>
            <div className="rail-info" aria-live="polite">
              {cur && (
                <>
                  <p className="rail-num">{two(open + 1)} / {two(n)}</p>
                  <p className="rail-name">{nameOf(cur)}</p>
                  <p className="rail-sub">{kindOf(cur)} · Added {new Date(cur.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</p>
                </>
              )}
            </div>
            <button ref={closeBtn} type="button" className="rail-close" onClick={closeG}>Close</button>
          </div>
        </div>
      )}
    </section>
  );
}
