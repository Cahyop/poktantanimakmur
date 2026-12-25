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

## Project rules
- Ledger data is stored per user in Lovable Cloud through `CloudLedgerRepository`; `src/lib/store.tsx` loads it in useEffect and keeps a user-scoped local cache. Never overwrite or delete the original `combiledger:v1` LocalStorage value during import.
- Financial pages remain under `_authenticated`; portal pages also use this pathless layout. Preserve existing Cloud access controls; browser database access uses the generated client, never the admin client.
- Financial formulas live only in `src/lib/ledger.ts` (tested in src/test/ledger.test.ts); pages never recompute them inline.
- Each menu item is its own route file; shared layout is `src/components/Shell.tsx`.
- Reports contain category records; calculate each category before summing report and period totals to avoid applying percentages twice.
- Keep the existing storage key and migrate legacy flat reports into the first category with an empty second category to preserve saved transactions and percentages.
- Store consolidation selections and shared expenses in `LedgerData.konsolidasi`; report IDs stay globally unique so one consolidation can span periods.
- Installability is manifest-only (`public/manifest.webmanifest` + icons); no service worker, because one would serve stale pages in previews. Add offline support only via the guarded `vite-plugin-pwa` path.
- Read-only visitors detect new data by polling `public_ledger.updated_at` (`adaDataBaru` in `PublicLedgerRepository`), not by subscribing to the large snapshot row.

- Portal navigation lives in Shell; show financial subnavigation only within Combi pages and preserve existing financial URLs to avoid breaking shared links.
