# Drizzle and D1 ownership

Generate SQLite migrations and snapshots with Drizzle Kit. Use the selected Cloudflare CLI to apply them and own the migration ledger. Never use Drizzle Kit push/migrate or inspect private persistence files.

## New cf projects

- In `cloudflare.config.ts`, import `bindings` from `cf/config`. Set `worker.env.DB` to `bindings.d1({ name, id })`. Before provisioning, use an explicitly documented local UUID such as `00000000-0000-4000-8000-000000000001`. The CLI rejects arbitrary names and binding names for migrations.
- Use that **same UUID** in local scripts. Quote the pattern to prevent shell expansion. For flat Drizzle output use the following commands, replacing `<id>` with the UUID.

```sh
cf d1 migrations list <id> --local --dir drizzle --pattern "drizzle/*.sql"
cf d1 migrations apply <id> --local --dir drizzle --pattern "drizzle/*.sql"
cf d1 raw <id> --local --sql "SELECT 1"
```

Match the actual folder layout. For nested SQL use `"drizzle/*/migration.sql"`. Preserve any existing `--table` value. Use `raw` when Explorer supports only the raw endpoint. A 404 from `query --local` never justifies retrying remotely.

For a blank schema run Drizzle generation and check. Keep the output directory discoverable across fresh checkouts (a tracked placeholder if needed). Verify a real local query and Worker request even when zero migrations are pending. Do not create sample domain tables to force a migration.

**Without --local, cf targets the cloud.** Reserve that form for explicitly authorized remote scripts with a verified remote database ID. Until then keep remote IDs unconfigured and fail closed. Never reuse the local placeholder for a release.

## Existing Wrangler projects

Use `wrangler d1 migrations list DB --local`, `wrangler d1 migrations apply DB --local` and `wrangler d1 execute DB --local`. For approved remote operations replace `--local` with `--remote`. Keep `migrations_dir`, `migrations_pattern` and any custom ledger on the D1 binding. The pattern starts with the directory. See [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/).

## Verification

Read the Explorer URL printed by the running dev server. Check its OpenAPI document (typically `/cdn-cgi/local/explorer/api`, older `/cdn-cgi/explorer/api`) before constructing queries. Confirm the database ID, migration ledger and application data match across CLI, Explorer and Worker. Use server-only Drizzle over the typed `env.DB`.

Before remote migration, verify the account, database ID, pending SQL, backup expectations, and release authority. Review the configured target and migration order in CI. Never send test queries to remote resources.
