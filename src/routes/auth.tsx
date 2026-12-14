import { createFileRoute } from "@tanstack/react-router";
import { LoginForm } from "@/components/styled/LoginForm";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Styled" },
      { name: "description", content: "Sign in to Styled with your username and password." },
      { property: "og:title", content: "Sign in — Styled" },
      { property: "og:description", content: "Sign in to Styled with your username and password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  return <main><LoginForm /></main>;
}
