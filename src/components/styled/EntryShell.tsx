import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, Camera, Layers, Pause, Play, Sparkles } from "lucide-react";
import { DotMatrixHands } from "./DotMatrixHands";

export function EntryShell({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPaused(preference.matches);
    const update = () => setPaused(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  return (
    <section className="styled-entry" aria-label="Welcome to Styled">
      <DotMatrixHands paused={paused} />
      <nav className="entry-nav" aria-label="Welcome navigation">
        <Link to="/" className="entry-brand">Styled<span>.</span></Link>
        <span className="entry-nav-note">Your personal fashion editor</span>
        <button type="button" className="entry-pill" onClick={() => document.getElementById("styled-login")?.scrollIntoView({ behavior: paused ? "instant" : "smooth" })}>Sign in <ArrowDown size={14} /></button>
      </nav>
      {children}
      <div className="entry-features" aria-label="Styled features">
        <span><Layers size={17} /> Your wardrobe</span>
        <span><Sparkles size={17} /> Outfit inspiration</span>
        <span><Camera size={17} /> Camera try-on</span>
      </div>
      <button className="entry-motion" type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Play animation" : "Pause animation"}>
        {paused ? <Play size={13} /> : <Pause size={13} />}<span>{paused ? "Play motion" : "Pause motion"}</span>
      </button>
    </section>
  );
}
