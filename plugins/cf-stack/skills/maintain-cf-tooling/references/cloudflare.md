# Cloudflare toolchain selection

Use the application's local CLI via pnpm. Inspect the generated config, manifest and lockfile before changing dependencies.

| Project | Runtime configuration | Types | Release after validation and authorized migration |
|---|---|---|---|
| New TanStack Start | `cf`, `@cloudflare/vite-plugin` 2.x, `cloudflare.config.ts` | `cf workers types` | `cf deploy --prebuilt` |
| Existing Wrangler | `wrangler`, Vite plugin 1.x, Wrangler JSONC/JSON/TOML | `wrangler types` | `wrangler deploy` |

Keep one source of truth. Check the current [typed config](https://developers.cloudflare.com/cf/projects/cloudflare-config/) and installed CLI help. Preserve Start's server entry and Vite SSR environment. Review compatibility at each major change. Keep Wrangler projects on the compatible plugin line until migration is in scope.

## Verify a fresh clone

1. Preserve `nodejs_compat`, enable `worker.observability.enabled` and configure `worker.env` bindings. Use [D1 commands](../../manage-cf-data/references/d1-workflow.md). Run typegen before typecheck, including in CI. For cf include `.cloudflare/types` in tsconfig and ignore generated `.cloudflare/` in Git, Oxfmt and Oxlint.
2. Ensure the generated route tree exists before typecheck. Load `@tanstack/react-start` types if the server route augmentation is absent on first check. Regenerate using Start's dev/build tooling and verify a clean checkout without cached routes.
3. For Workers tests use [Cloudflare's Vitest integration](https://developers.cloudflare.com/workers/testing/vitest-integration/) with `@cloudflare/vitest-plugin`. Check its Vitest peer range. If the runner interprets Start's package entry as a filesystem path, use `cloudflareTest({ config: false, miniflare: { ... } })` with the same compatibility date, flags, binding names and isolated D1. Use ephemeral secrets and apply generated SQL with `readD1Migrations` and `applyD1Migrations`. Independently start the actual Worker and test a request against local D1 so configuration drift is visible.
4. Verify the production build, client chunk sizes, Worker entry and bindings. Investigate unexpected client dependencies and large bundles. Split only when useful. Validate in a clean directory with frozen dependencies.

## Migrating an existing Wrangler project

Only migrate when requested. Preserve existing edits and back up local data deliberately. Record the Worker, account, environments, routes, compatibility settings, binding IDs, migration ledger and pending files first. Read [Cloudflare's migration guide](https://developers.cloudflare.com/cf/wrangler/migrate/).

1. Run `pnpm dlx cf@latest migrate --dry-run` in an isolated copy. Review changes before applying `cf migrate`. Inspect generated files even if the command exits unsuccessfully. It can leave a partial config with a blocking exception and keep old deploy commands.
2. Resolve each follow-up before removing the migration guard. Move D1 directory, pattern and ledger to CLI arguments. Check all environments, secrets by name, binding IDs and production sampling. Reconcile existing scripts including duplicate typegen aliases. Switch the CLI, Vite integration, project skills and deployment configuration together.
3. Wrangler and cf use different local state directories. Recreate disposable local state using reviewed migrations or plan an explicit supported export/import if data matters. Do not assume existing local data moved. Confirm a second apply is a no-op.
4. Test from a clean install including local CLI, Explorer and Worker access, typegen, tests and production build. Retire old config, types and dependencies once verified. Keep a rollback path. Migration alone grants no permission to deploy or change remote resources.
