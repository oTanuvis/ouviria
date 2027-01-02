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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Media access
- The public media endpoint signs only exact cover/banner/sample references on published books and exact images of active sponsor and home banners; a profile image is signed only while its owner's profile references that exact file as photo or banner, so private storage never becomes a public proxy.

## Administration
- Keep admin UI under the authenticated route and admin actions in server functions; verify roles with the caller’s client before each operation so direct requests cannot bypass access checks.

## Narrative timeline
- Keep chapter events and book-owned characters/environments in Lovable Cloud, enforce same-book references and interval bounds, and derive visual state from actual audio time without a second audio source.
- Validate identifiers with the PostgreSQL UUID syntax, not RFC version restrictions, because existing catalogue IDs use non-versioned UUIDs.

## Visual themes
- Centralize theme colors in src/styles.css; apply the saved visual preference before painting and keep logos and canvas colors synchronized without recreating the audio player.

## Public profiles and comments
- Keep the profiles table closed to visitors; server code projects only the public profile columns for the specific people shown, so no profile directory is exposed.
- Enforce profile rules (username format, uniqueness, change interval, permanent join date, own-folder images) and comment rules (rate limit, book ownership, moderation-only updates) in the database, because the browser writes these rows directly.
