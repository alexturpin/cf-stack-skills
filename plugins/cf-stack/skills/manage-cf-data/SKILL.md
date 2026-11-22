---
name: manage-cf-data
description: Design, query, and migrate D1 and SQLite-backed Durable Object databases with Drizzle ORM. Use for schemas, typed queries, migration generation and application, D1 seeding and Local Explorer, or database tests.
---

# Manage CF data

Use schema-backed Drizzle queries for application reads and writes wherever the query builder can express the operation. Use the `sql` template for unsupported operations and interpolate schema columns and bound values where possible.

## Ground the change

1. Read installed Drizzle and Wrangler versions, schema exports, Drizzle config, the Worker binding or Durable Object storage setup, generated migrations, and package scripts.
2. Read [d1-workflow.md](references/d1-workflow.md) before changing D1 migration configuration, inspecting local D1 data, or applying remote D1 migrations.
3. Use current indexes for API detail:
   - https://orm.drizzle.team/llms.txt
   - https://developers.cloudflare.com/d1/llms.txt
   - https://developers.cloudflare.com/workers/llms.txt

## Model schemas

- Use `drizzle-orm/sqlite-core` and export schemas through a stable database module boundary.
- Use the existing CF ID convention: CUID2 values with a three-character mnemonic table/entity prefix.
- Reuse consistent creation and update timestamp helpers.
- Infer select and insert types from schema declarations.
- Define indexes, uniqueness, nullability, defaults, and foreign keys intentionally.
- Define relations when relational queries use them; do not mistake relations for database constraints.
- Never edit generated migration snapshots or SQL to make routine schema changes. Use a custom migration only for deliberate SQL that the schema diff cannot express.

## Query at runtime

- For D1, initialize `drizzle-orm/d1` over the typed `env.DB` binding.
- For SQLite-backed Durable Objects, initialize `drizzle-orm/durable-sqlite` over the instance's `ctx.storage` and keep queries inside the object.
- Keep database helpers server-only.
- Preserve the atomic write boundary using the chosen driver's transaction or batch API.
- Return domain data from database helpers.

## Generate and apply migrations

Generate SQL and snapshots with `drizzle-kit generate` and check them with `drizzle-kit check` for both D1 and SQLite-backed Durable Objects. Keep separate configs and output directories for separate schemas. Review and commit the generated migrations with the schema change.

### D1

- `db:generate` must run `drizzle-kit generate`. `db:check` must run `drizzle-kit check`.
- `db:migrate:local` must run `wrangler d1 migrations apply DB --local`.
- `db:migrate:remote` must run the same Wrangler command with `--remote` and requires explicit authority.
- For deployment setup, use `$deploy-cf-app`. The authorized main-push GitHub Actions workflow applies reviewed remote migrations before deploying the Worker.
- Configure `migrations_dir` and `migrations_pattern` to match Drizzle's actual output.
- Keep one Wrangler migration table/ledger for local and remote D1 environments.

Never default to `drizzle-kit migrate`, `drizzle-kit push`, raw SQLite-file access, or recursive `.wrangler/state` discovery.

### SQLite-backed Durable Objects

- Bundle the generated migration SQL and metadata with the Worker using the format supported by the installed Drizzle migrator. Apply pending migrations to each object's own storage at startup with `drizzle-orm/durable-sqlite/migrator` inside `ctx.blockConcurrencyWhile`.
- Keep the per-object SQL migration history separate from D1's ledger and Wrangler's Durable Object class lifecycle configuration.
- Check the [Drizzle Durable Object driver guide](https://orm.drizzle.team/docs/sqlite/connect-cloudflare-do) and [Cloudflare Durable Object class exports](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/) for the installed toolchain before changing the migration wiring.

## Inspect and seed local D1

- Use `wrangler d1 execute DB --local` for scripts and ad-hoc CLI queries.
- Use `wrangler d1 migrations list DB --local` for status.
- Start local development and open `/cdn-cgi/explorer` for table browsing and SQL.
- Let agents discover the Local Explorer API from `/cdn-cgi/explorer/api`.
- Keep seed operations explicit and local by default.

Drizzle Studio's D1 HTTP driver targets deployed D1 credentials. Do not present it as a supported connection to Wrangler's local binding.

## Verify

- Apply D1 migrations to a clean local database and an existing migrated local database.
- Test Durable Object startup with a fresh instance and an instance that has data in the previous schema. Check that startup preserves the data and a restart applies each migration only once.
- Test constraints, defaults, relation queries, and rollback/error behavior where relevant.
- Run `pnpm run cf:typegen`, `pnpm run db:check`, relevant tests, `pnpm run typecheck`, and `pnpm run build`.
- Before a remote migration, list pending remote migrations, confirm the target account/database, and verify user authority or the configured deployment workflow's standing authority.
