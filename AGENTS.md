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

## Project rules
- Multi-tenant: every app table carries studio_id; RLS uses is_studio_owner / is_studio_member. Why: each studio sees only its own data.
- Membership and roles live in public.studio_members (owner|trainer, one studio per user); studioQuery resolves the user's studio from it; _authenticated redirects to /setup when there is none. Why: roles must not sit on user-editable rows.
- Trainers see only appointments with trainer_id = self and clients they have appointments with; a DB trigger limits trainer edits to status (booked/completed) and notes. Why: enforce rules server-side, not only in UI.
- Trainer invites use Supabase admin inviteUserByEmail in src/lib/team.functions.ts, landing on public /set-password. Why: the invited trainer sets a password and joins without creating a studio.
- Signed-in data access goes through the browser Supabase client under RLS, with query options in src/lib/studio.ts. Why: all app pages are ssr:false and RLS already scopes data.
- Appointments store their own duration_minutes, copied from the service at booking. Why: editing a service must not reshape past bookings.
- Public booking (/book/$slug) runs only through public server functions in src/lib/booking.functions.ts using the admin client, returning only public studio fields; no anon RLS policies. Why: visitors book without accounts and must never read other client data.
- Free slots are computed server-side in the studio's timezone (src/lib/slots.ts) and rechecked at booking. Why: never trust a slot sent by the browser.
