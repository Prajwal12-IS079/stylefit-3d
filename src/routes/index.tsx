import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown } from "lucide-react";
import { LoginForm } from "@/components/styled/LoginForm";
import { EntryShell } from "@/components/styled/EntryShell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Styled — your wardrobe, edited" },
      { name: "description", content: "Your personal fashion editor: wardrobe, AI stylist and camera try-on." },
      { property: "og:title", content: "Styled — your wardrobe, edited" },
      { property: "og:description", content: "Your personal fashion editor: wardrobe, AI stylist and camera try-on." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main>
    <EntryShell>
      <div className="entry-copy">
        <p className="entry-eyebrow">Less wondering. More wearing.</p>
        <h1><span>Your wardrobe.</span>Your possibilities.</h1>
        <p className="entry-description">Rediscover what you own. Find your next look.<br />Try it on before you step out.</p>
        <div className="entry-cta"><button type="button" className="entry-pill" onClick={() => document.getElementById("styled-login")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })}>Scroll to sign in <ArrowDown size={15} /></button></div>
        <p className="entry-caption">A fresh perspective on your everyday style.</p>
      </div>
    </EntryShell>
    <section id="styled-login" className="border-t border-border bg-background" aria-label="Styled login"><LoginForm embedded /></section>
    </main>
  );
}
