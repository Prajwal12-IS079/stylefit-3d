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
- Stylist suggestions are placeholder logic in `src/lib/outfits.ts` until the AI stylist is wired — user asked for placeholder data first.
- No sign-in (user request): each browser gets a random key in localStorage; server functions hash it and read/write via the admin client filtered by `owner_key`. App pages live under pathless `src/routes/_main/` with ssr:false because the key is browser-only.
- Live try-on (`/live`): the server turns an uploaded garment into a white-background cut-out via the AI image-edit model; the browser keys out white and overlays it on the camera using MediaPipe pose tracking, either flat or as a "3D fit" (mesh-warped between shoulders/hips with depth-based turning and shading) (loaded from CDN, browser-only). "Photo-real version" reuses `generateTryOn` for an accurate AI render — live AI generation per frame is too slow.
- Accounts: username (4 capitals) + 4-char password via Supabase Auth with synthetic email `<user>@users.styled.app`; the typed password is stretched by `stretchPassword` because the backend requires 6+ chars. Wardrobe server functions use `requireSupabaseAuth`, owner = user id (replaces the device key).
