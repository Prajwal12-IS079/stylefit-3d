import { useState } from "react";
import { Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { StyleChoice, WardrobeStyle } from "@/lib/wardrobe-style";
import his from "@/assets/his-style.webp.asset.json";
import her from "@/assets/her-style.webp.asset.json";

const CARDS: { style: WardrobeStyle; title: string; text: string; cta: string; img: string; alt: string }[] = [
  { style: "his", title: "His Style", text: "A wardrobe that matches your vibe.", cta: "Explore His Wardrobe", img: his.url, alt: "Shirts, T-shirts and trousers laid out" },
  { style: "her", title: "Her Style", text: "Your fashion, your identity, your collection.", cta: "Explore Her Wardrobe", img: her.url, alt: "Shirts, T-shirts, a kurti, trousers and a dress laid out" },
];

export function StylePicker({ current, onSaved }: { current?: StyleChoice | undefined; onSaved: (choice: StyleChoice) => void }) {
  const [picked, setPicked] = useState<StyleChoice | undefined>(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (choice: StyleChoice) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setPicked(choice);
    const { error: e } = await supabase.auth.updateUser({ data: { wardrobeStyle: choice } });
    if (e) {
      setBusy(false);
      setPicked(current);
      return setError("We couldn't save that. Please try again.");
    }
    // Let the selection animation play before moving on.
    setTimeout(() => { setBusy(false); onSaved(choice); }, choice === "later" ? 0 : 650);
  };

  return (
    <div>
      <div className="grid gap-5 sm:grid-cols-2">
        {CARDS.map((c) => {
          const on = picked === c.style;
          return (
            <button
              key={c.style}
              type="button"
              aria-pressed={on}
              disabled={busy}
              onClick={() => save(c.style)}
              className={`group relative overflow-hidden border text-left transition-all duration-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-safe:hover:-translate-y-1 hover:shadow-elegant ${
                on ? "border-accent ring-3 ring-accent shadow-elegant" : "border-foreground"
              } ${picked && !on && busy ? "opacity-40" : ""}`}
            >
              <div className="aspect-[4/3] overflow-hidden bg-muted sm:aspect-[3/4]">
                <img
                  src={c.img}
                  alt={c.alt}
                  width={900}
                  height={1200}
                  fetchPriority="high"
                  className={`h-full w-full object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-105 ${on ? "motion-safe:scale-105" : ""}`}
                />
              </div>
              {on && (
                <span className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-foreground motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:fade-in motion-safe:duration-300">
                  <Check className="h-5 w-5" aria-hidden />
                </span>
              )}
              <div className="border-t border-foreground bg-background p-5">
                <h2 className="text-3xl">{c.title}</h2>
                <p className="mt-1 font-display italic text-muted-foreground">{c.text}</p>
                <span className={`mt-4 block py-3 text-center text-xs uppercase tracking-[0.2em] transition-colors duration-300 ${
                  on ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground"
                }`}>
                  {on && current === c.style && !busy ? "Selected" : c.cta}
                </span>
              </div>
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    </div>
  );
}
