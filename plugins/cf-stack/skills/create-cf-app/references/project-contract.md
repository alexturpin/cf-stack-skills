# Generated CF project contract

## Dependencies and versions

- Resolve every named stack package from the current stable npm tag at scaffold time.
- Use pnpm exclusively and commit `pnpm-lock.yaml`; do not retain npm, Yarn, or Bun lockfiles.
- Resolve unreviewed dependency build scripts with explicit `allowBuilds` decisions: allow required scripts and deny intentionally unused ones. Keep strict checks enabled; do not approve all scripts to pass CI.
- Set the `packageManager` field in `package.json` to the resolved pnpm version.
- Resolve the latest active LTS Node.js release at scaffold time from an installed version manager or Node.js's official release index; do not bake a version into the skill.
- Write the resolved full version to `.node-version`, set `engines.node` to `>=<resolved-version> <<next-major>`, activate it or configure pnpm's managed runtime before dependency installation, and configure CI to read the same file.
- Use TypeScript 7 or newer, Mantine 9 or newer and the [current Cloudflare toolchain](../../maintain-cf-tooling/references/cloudflare.md). For managed Node, run `pnpm exec node -v` to check the pin.
- Start with latest stable releases. When a verified incompatibility blocks a required integration, use the smallest supported compatibility adjustment within the user’s authorized scope. Document the conflicting versions, evidence, selected pin, and condition for removing it. Validate the resulting combination. Ask only when resolution would change requirements or violate an explicit version constraint. Never silently downgrade or bypass peer checks.

## Portability

- Keep project scripts portable across macOS, Linux and Windows. Prefer package binaries or Node scripts with argument arrays over shell-specific commands. Quote globs and paths with spaces. Use project-relative forward slashes in config and links, and Node path utilities for filesystem operations.
- Add `* text=auto eol=lf` to a new project's `.gitattributes`. Keep source and generated text UTF-8 with LF. Respect existing repository policy during migrations. Never change global Git settings.

## Clean-install verification

After scaffolding or changing dependencies, pnpm versions, or build policies, verify `pnpm install --frozen-lockfile` in a disposable clean copy using the pinned Node and pnpm versions, without existing dependencies or cached build outputs. Then run the project’s CI checks.

## Required scripts

| Script | Command behavior |
|---|---|
| `dev` | Run the TanStack Start development server with Cloudflare bindings. |
| `build` | Create the production Worker build. |
| `test` | Run Vitest non-interactively. |
| `lint` | Run type-aware Oxlint and deny warnings. |
| `lint:fix` | Apply Oxlint safe fixes only. |
| `format` | Run Oxfmt in write mode. |
| `format:check` | Run Oxfmt in check mode. |
| `typecheck` | Run stable TypeScript `tsc --noEmit`. |
| `validate` | Check formatting, lint, types, tests, and build. |
| `cf:typegen` | Run `cf workers types` and include `.cloudflare/types` in tsconfig before checks. |
| `db:generate` | Run `drizzle-kit generate`. |
| `db:check` | Run `drizzle-kit check`. |
| `db:migrate:local` | Run `cf d1 migrations apply <local-uuid> --local --dir drizzle --pattern "drizzle/*.sql"`. |
| `db:migrate:remote` | Run `cf d1 migrations apply <remote-uuid> --dir drizzle --pattern "drizzle/*.sql"`. |
| `db:query:local` | Pass arguments to `cf d1 raw <local-uuid> --local`. |
| `db:status:local` | Run `cf d1 migrations list <local-uuid> --local --dir drizzle --pattern "drizzle/*.sql"`. |
| `db:status:remote` | Run `cf d1 migrations list <remote-uuid> --dir drizzle --pattern "drizzle/*.sql"`. |
| `deploy` | Validate, migrate remote D1, then run `cf deploy --prebuilt`; stop on failure. Run with user authority or from the authorized deployment workflow. |
| `tail` | Run `cf observability tail --worker <name>`. |

Use the [D1 workflow](../../manage-cf-data/references/d1-workflow.md) for concrete IDs, flags and existing Wrangler equivalents. Remote script examples are templates. Use a nonfunctional sentinel such as `REMOTE_ID` until explicitly configured. Never use shell redirection syntax for placeholders.

Add `auth:generate` and `auth:info` only when Better Auth is enabled.

When deployment setup is requested, use `$deploy-cf-app` to create or update a GitHub Actions workflow for pushes to `main`. That workflow calls `deploy`; keep migration and deployment ordering in the script. Follow the deployment skill's concurrency, credentials, environment, and authorization rules. Scaffolding alone does not enable automatic production releases.

## TypeScript and Oxc

- Use TypeScript's stable `tsc --noEmit` for type checking.
- Enable Oxlint's type-aware rules with `oxlint-tsgolint`.
- Do not use Oxlint's experimental combined type checker as the only type check.
- Use Oxfmt for source, config, Markdown, CSS, and package formatting.
- Do not install ESLint or Prettier.

## D1 and migrations

- Initialize runtime Drizzle from `env.DB` with `drizzle-orm/d1`.
- Keep Drizzle config generate-only: schema, SQLite dialect, and migration output.
- Let Drizzle Kit generate SQL and snapshots.
- Let the selected CLI manage migrations and the ledger. With `cf` always pass `--local` for local operations. Omitting it targets remote D1. Use Local Explorer for inspection.
- Never scan `.wrangler/state`, use `better-sqlite3`, or make `db:push` the default.

## Workers observability

- Enable Workers observability in the Worker configuration.
- Instrument authentication and authorization outcomes, privileged changes, server-side writes, external handoffs, and unexpected boundary failures when those operations exist.
- Emit structured `console.*` events with stable names, outcomes, and bounded request correlation metadata.
- Do not log raw request or response bodies, query strings, cookies, authorization headers, OTPs, tokens, passwords, secrets, email addresses, or email bodies.
- Keep redaction and safe error serialization in a server-only helper and cover them with focused tests.
- Make production sampling an explicit operational choice; do not provision another logging product by default.

## Agent guidance

Generate a short `AGENTS.md` that lists:

- the stack identity;
- the stable package scripts;
- the installed `tanstack`, `cf`, `drizzle-kit`, `auth` (only if enabled), `oxlint`, `oxfmt`, `tsc`, and `vitest` CLIs;
- the requirement to run `pnpm run validate` after changes;
- the date/time input policy: use `@mantine/dates` pickers by default for date, month, year, time, and date-time selection, including filters; follow `$build-cf-ui` for component selection/setup and `$build-cf-forms` for form adapters; native browser controls require an explicit user request;
- the local environment convention: use gitignored `.env`, keep `.env.example` updated with safe placeholders, and preserve this choice during later integrations instead of introducing source `.dev.vars` files;
- the rule that production provisioning, secrets, remote migrations, and deploys need explicit authority, including standing authority for releases performed by a configured deployment workflow;
- when deployment is configured, its workflow, release branch, target environment, and the fact that pushing to that branch triggers remote migrations and deployment.

Do not copy framework documentation into `AGENTS.md`.

Keep `AGENTS.md` authoritative for both agents. In Claude Code, verify it loads in the current session; when it does not, add `@AGENTS.md` to a root `CLAUDE.md`, preserving existing content. Use the import rather than copying the instructions. Follow https://code.claude.com/docs/en/memory for current loading behavior. Verify loading again in the next session if a restart is required.

### Commit messages

Include this section in generated `AGENTS.md` for both collaboration styles:

```md
## Commit messages

- Use Conventional Commits: `<type>[optional scope][optional !]: <description>`.
- Choose from `feat` (new behavior), `fix` (bug fix), `refactor` (restructure without changing behavior), `perf` (performance), `docs`, `test`, `build` (dependencies or build tooling), `ci`, `chore` (other maintenance), and `revert`.
- Use a scope only when it identifies a useful application area, such as `auth` or `billing`.
- Write a lowercase imperative description without a trailing period. Keep the full subject at most 72 characters, for example `feat: add account settings` or `fix(billing): correct invoice totals`.
- Mark breaking changes with `!` before the colon and explain the impact and required migration in the body.
- Add a body when the reason or tradeoff needs explanation; separate it from the subject with a blank line.
```

This specifies message format, not commit authorization. Do not add commit hooks or release automation as part of scaffolding unless requested.

### Continued CF skill use

Include this section in generated `AGENTS.md` for both collaboration styles. Preserve explicit user or project restrictions on CF skill use; adapt the section to those restrictions rather than overriding them.

```md
## CF Stack skills

This project uses CF Stack. At the start of each task, identify and read the applicable installed `cf-stack:*` skills before implementation. Continue applying them throughout feature work, fixes, refactors, and maintenance; read additional skills when the task's scope changes. Load only the skills relevant to the work.

| Work | Required skill |
|---|---|
| Development tools, GitHub/Cloudflare accounts, or domain setup | `cf-stack:setup-cf-workspace` |
| Mantine UI, date/time pickers, layouts, navigation, feedback | `cf-stack:build-cf-ui` |
| Form state, field adapters, validation, submission | `cf-stack:build-cf-forms` |
| Routes, loaders, server functions, Query hydration | `cf-stack:build-cf-routes` |
| D1 and SQLite-backed Durable Object schemas, queries, migrations, D1 local inspection | `cf-stack:manage-cf-data` |
| Better Auth setup, sessions, providers, auth guards | `cf-stack:integrate-cf-auth` |
| New Cloudflare services or infrastructure choices | `cf-stack:choose-cf-infrastructure` |
| Workers logging, observability, redaction | `cf-stack:instrument-cf-observability` |
| Dependencies, scripts, TypeScript, lint/format tooling | `cf-stack:maintain-cf-tooling` |
| Deployment preparation, Cloudflare environments, releases | `cf-stack:deploy-cf-app` |
| Explicitly requested localization or Lingui work | `cf-stack:localize-cf-app` |

Use `cf-stack:create-cf-app` for scaffolding, `cf-stack:update-cf-skills` when asked to update the plugin, `cf-stack:migrate-cf-project` when asked to adopt CF skill changes in this project's committed artifacts, and `cf-stack:improve-cf-skills` when asked to review reusable skill improvements.

Use other installed skills as supplements for their relevant workflows while preserving this project's CF integration rules. Resolve conflicts in favor of explicit user instructions and project guidance. Skill use does not authorize deployments, secrets, provisioning, or remote migrations.

Find skills through the current available-skills catalog; use its paths rather than hard-coded plugin cache paths. If a required skill is unavailable, report which one is missing and continue only work supported by the project's documented conventions.
```

### Collaboration style

Ask the user to choose Developer or Guided builder during scaffolding. Do not infer their technical ability.

- For Developer, do not add a collaboration-style heading or instructions to `AGENTS.md`.
- For Guided builder, append this section exactly:

```md
## Collaboration style

The primary user prefers guided product development.

- Communicate in plain language and explain outcomes without unnecessary jargon.
- When a message begins with `ENGINE ROOM:` (case-insensitive), answer that message as a technical peer: be concise and direct, lead with the mechanism and relevant code, APIs, or commands, and include material assumptions or tradeoffs. Apply this override to that message only; do not change the saved collaboration style or treat it as authorization for external actions.
- Implement requested features rather than giving the user technical setup instructions.
- Make routine implementation and architecture decisions using the repository conventions.
- Ask the user about product behavior, visual preferences, accounts, credentials, costs, and irreversible decisions.
- Before implementing a feature that depends on an external service (for example, email), check its current plan requirements, costs, and account prerequisites. Explain paid requirements before building around them, obtain approval for the proposed cost, and offer a suitable free alternative when available. Recheck when adding features to an existing application.
- Ask about the intended product and visual direction before the first visual implementation. Show an early working preview and iterate before polishing the whole application.
- Own the development server during active work: start it, verify the local URL, restart it when needed, and check it when resuming. Provide a clickable preview URL.
- Keep brief project progress notes with decisions, unresolved questions, and the next step; link them from `AGENTS.md` for resumed sessions.
- Validate completed work and explain what changed, what was verified, and what remains.
- Explain the backup and publishing workflow in plain language when establishing it. Automatically commit and push completed, verified work as a backup, honoring any explicit request to leave work uncommitted or unpushed. Preserve unrelated work and never force-push.
- Before pushing, inspect CI and hosting integrations to determine whether the target branch deploys. Keep unapproved work on a branch that does not trigger deployment; if no such branch is available, keep the commit local until a safe backup path is configured.
- Before enabling automatic deployment, explain that pushing to the release branch publishes changes and obtain authorization to enable that workflow. A backup is not approval to publish.
- When the user asks to publish, share, or go live, use the repository's validated deployment workflow, including the necessary commit, merge, and push. Clarify the target when a preview and production release would have materially different consequences.
- Obtain authorization for paid services, domain/DNS changes, and production resource or secret changes outside the requested release. Honor standing authorization for the configured CI deployment and migrations without asking repeatedly.
- End with what changed, what was verified, where to view it, and whether it is saved locally, backed up, or published.
```

Developer leaves commits and pushes to the user unless explicitly delegated. Guided builder includes the automatic backup policy above; it is not a separate opt-in mode. Explicit user restrictions take precedence in both styles.

## Navigation and feedback

- Install `@mantine/dates` and its required `dayjs` dependency with the other Mantine packages. Import dates styles once at the root after Mantine core styles, and use `$build-cf-ui`'s date/time input rules for all relevant controls.
- Install `@mantine/notifications` with the other Mantine packages.
- Import notification styles after Mantine core styles and render one `Notifications` component inside `MantineProvider`.
- Use notifications for transient non-blocking outcomes, inline UI for field/persistent errors, and Mantine modals for confirmations.
- Use TanStack Router `useBlocker` for unsaved-change guards instead of manual `beforeunload` listeners.
- Use blocker resolver controls with a Mantine modal for in-app decisions; leave reload/tab-close prompts to the browser-controlled `beforeunload` integration.
- Do not use `alert` or `window.confirm`.
