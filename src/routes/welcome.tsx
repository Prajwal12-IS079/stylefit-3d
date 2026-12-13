import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { StylePicker } from "@/components/styled/StylePicker";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Welcome — Styled" },
      { name: "description", content: "Choose the wardrobe that feels like you." },
      { property: "og:title", content: "Welcome — Styled" },
      { property: "og:description", content: "Choose the wardrobe that feels like you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Welcome,
});

function Welcome() {
  const navigate = useNavigate();
  const done = () => navigate({ to: "/wardrobe", replace: true });
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-10 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700">
      <p className="font-display text-3xl">Styled<span className="text-accent">.</span></p>
      <p className="mt-10 text-xs uppercase tracking-[0.3em] text-muted-foreground">Welcome — Step 01</p>
      <h1 className="mt-3 text-5xl leading-tight sm:text-6xl">Let's build your wardrobe.</h1>
      <p className="mt-4 font-display text-xl italic text-muted-foreground">Which wardrobe feels like you?</p>
      <div className="mt-8">
        <StylePicker onSaved={done} />
      </div>
      <StylePickerLater onSaved={done} />
      <p className="mt-4 text-center text-xs text-muted-foreground">
        This only arranges your wardrobe. You can change it any time in Profile.
      </p>
    </main>
  );
}

function StylePickerLater({ onSaved }: { onSaved: () => void }) {
  const later = async () => {
    await supabase.auth.updateUser({ data: { wardrobeStyle: "later" } });
    onSaved();
  };
  return (
    <button type="button" onClick={later}
      className="mx-auto mt-8 block text-xs uppercase tracking-[0.2em] underline underline-offset-4">
      Personalize later
    </button>
  );
}
