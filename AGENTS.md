<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Styled app decisions
- Wardrobe photos live in the private `wardrobe` bucket under `<ownerHash>/...`; `wardrobe_items.image_url` stores the storage path and reads return signed URLs — keeps every user's items private.
- Item category/colour detection runs server-side in `src/lib/wardrobe.server.ts` via the AI Gateway (structured JSON output) — prompts and keys stay off the client.
- Try-on: browser captures one camera frame, server sends it plus the outfit item photos to the AI Gateway image-edit model and returns the result as a data URL (not stored) — user saves it themselves.
- Try-on offers the complete account wardrobe and stylist looks; custom selections use selectedTryOnItems and the existing six-item request limit so both paths share the same authenticated generation flow.
- Stylist suggestions are placeholder logic in `src/lib/outfits.ts` until the AI stylist is wired — user asked for placeholder data first.
- App pages use the pathless `_main` layout with browser-only rendering and an account guard; device keys are retained only to claim pre-account wardrobe items.
- Accounts: username (4 capitals) + 4-char password via Supabase Auth with synthetic email `<user>@users.styled.app`; the typed password is stretched by `stretchPassword` because the backend requires 6+ chars. Wardrobe server functions use `requireSupabaseAuth`, owner = user id (replaces the device key).
- Clothing extraction uses authenticated server functions with separate vision assessment, image editing, transparent PNG validation and visual comparison; a failed or visibly altered result is never saved; automatic uploads fall back to the original photo instead (user prefers saving over errors). Approved results use the existing private wardrobe upload path, keeping ownership checks consistent.
- Wardrobe preference lives in the account's `user_metadata.wardrobeStyle` (his/her/later), read in the `_main` guard which sends accounts without it to `/welcome`; sections come from `src/lib/wardrobe-style.ts` using `wardrobe_items.garment_type` — a per-user preference needs no extra table, and unmatched items always show under "More pieces".
- Pre-login animation lives in EntryShell and DotMatrixHands; keep browser canvas work inside effects and its palette scoped in styles.css so signed-in screens retain their editorial design.
- LoginForm is shared by the landing page scroll section and /auth; keep account rules in that shared form to avoid divergent sign-in flows.
- The Wardrobe clothing rail is WardrobeRail, fed by the account wardrobe query (never sample garments); its fixed-size stage scales to the column and its palette is scoped under `.styled-rail` in styles.css so other screens keep the editorial tokens.
- Product-link failures are classified by provider response body as well as status; unsupported shops must not be reported as a global pause or credit failure.
- Main wardrobe uploads use uploadIsolatedGarment to run authenticated extraction before saving the resulting PNG; when analysis or comparison fails it saves the original photo and tells the user the background was kept. Product links download the gallery, pickGarmentPhotos keeps one photo per distinct garment, and each goes through the same upload path.
