import { createFileRoute, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { StylePicker } from "@/components/styled/StylePicker";
import { STYLE_NAME } from "@/lib/wardrobe-style";

export const Route = createFileRoute("/_main/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Styled" },
      { name: "description", content: "Your Styled account and wardrobe preference." },
      { property: "og:title", content: "Profile — Styled" },
      { property: "og:description", content: "Your Styled account and wardrobe preference." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { username, style } = Route.useRouteContext();
  const router = useRouter();
  return (
    <section className="px-5 pt-8">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Profile settings</p>
      <h1 className="mt-2 text-5xl">{username || "Profile"}</h1>
      <h2 className="mt-10 text-2xl">Wardrobe preference</h2>
      <p className="mt-2 font-display italic text-muted-foreground">
        {style === "his" || style === "her"
          ? `Currently ${STYLE_NAME[style]}. Tap the other card to switch.`
          : "Not chosen yet. Pick the wardrobe that feels like you."}
      </p>
      <div className="mt-6">
        <StylePicker
          key={style}
          current={style}
          onSaved={(c) => {
            if (c !== "later") toast.success(`Wardrobe set to ${STYLE_NAME[c]}`);
            router.invalidate();
          }}
        />
      </div>
    </section>
  );
}
