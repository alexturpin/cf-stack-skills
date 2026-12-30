---
name: create-cf-app
description: Scaffold or bootstrap a new CF application using current TanStack Start, Cloudflare Workers, Mantine, TanStack Query and Form, Zod, Drizzle D1, and optional Better Auth. Use for new repositories, replacing the old cf-app-starter, choosing current packages, selecting Developer or Guided builder collaboration, installing agent skills, or establishing the standard CF scripts and AGENTS.md contract. Do not use for ordinary feature work in an existing configured CF app.
---

# Create a CF application

Create a current application from maintained CLIs and small integration edits. Do not copy an old starter tree.

Use `$setup-cf-workspace` for first-time onboarding or missing local/GitHub prerequisites. Resume scaffolding after local readiness; account setup may wait. Keep the target empty until the scaffold is generated.

## Establish inputs

1. Read the request for an application name, destination, and collaboration style. Do not ask again for inputs that are already explicit.
2. If the application name is missing, ask for it before creating files. If the parent directory is missing and cannot be safely inferred from the current writable workspace, ask for both in one concise question: "What should the application be called, and in which parent directory should I create it?"
3. If the collaboration style is missing, ask: "How should we collaborate on this project: Developer (concise technical communication; you control Git and releases) or Guided builder (plain-language updates; the agent implements, previews, and automatically backs up verified work, publishing when you ask)?" Never infer technical ability from the user's language or label the user as technical or non-technical.
4. Record exactly one collaboration style:
   - `developer`: generate no collaboration-style section in `AGENTS.md`.
   - `guided`: append the Guided builder section from [project-contract.md](references/project-contract.md).
5. Normalize the application name to a valid kebab-case directory and npm package name. Preserve the human-readable name separately when the application needs a display title.
6. Resolve the absolute target as `<parent-directory>/<application-slug>` and show that exact path before mutation. Run the TanStack CLI from the parent directory with the slug as its target.
7. Confirm the target is safe and either absent or empty. Never scaffold into an existing application repository or merge into a non-empty directory.
8. Confirm the current agent can write to the parent directory. If the active workspace is rooted elsewhere, request narrowly scoped permission or tell the user to start the task from the intended parent directory; do not create the app inside the current repository as a workaround.
9. Use pnpm exclusively for scaffolding, dependency installation, package scripts, and one-off package CLIs. Do not offer npm, Yarn, or Bun as alternatives. Commit `pnpm-lock.yaml`, set the `packageManager` field in `package.json` to the resolved pnpm version, and do not create or retain another package manager's lockfile.
10. Ask only for choices that materially differ from the remaining defaults:
   - Better Auth enabled unless the user opts out. An explicit no-auth request skips all auth setup and selects `--no-auth` for the audit.
   - no demo business feature
11. Keep provisioning, remote migrations, secrets, and deployment out of scaffolding unless explicitly requested.
12. When a stated requirement needs infrastructure beyond the default Workers and D1 stack, use `$choose-cf-infrastructure`. Do not present the full Cloudflare catalog during routine scaffolding.
13. Do not ask about or add localization by default. When the user explicitly requests multiple languages, locale negotiation, or Lingui, use `$localize-cf-app` after the base scaffold is established.

## Discover before scaffolding

Before the first `pnpm dlx`, run the Node and pnpm check in `$setup-cf-workspace` from the selected parent directory.

Run current CLIs instead of assuming their options:

```sh
pnpm dlx @tanstack/cli@latest create --list-add-ons --json
pnpm dlx @tanstack/cli@latest create --addon-details <candidate> --json
```

Prefer official add-ons for TanStack libraries and integrations when they provide the required current stack. Inspect generated files and dependencies before adding overlapping manual setup.

Use TanStack CLI documentation search for API questions:

```sh
pnpm dlx @tanstack/cli@latest search-docs "<query>" --library <library> --json
pnpm dlx @tanstack/cli@latest doc <library> <path> --json
```

Use the versioned indexes only when the CLI or installed package skills do not answer the question:

- https://tanstack.com/start/v1/llms.txt
- https://tanstack.com/router/v1/llms.txt
- https://tanstack.com/query/latest/llms.txt
- https://tanstack.com/form/latest/llms.txt

## Scaffold the base

Use the current CLI from the selected parent directory and include Intent explicitly because blank projects omit it:

```sh
pnpm dlx @tanstack/cli@latest create <application-slug> --blank --deployment cloudflare --intent --package-manager pnpm --no-install --no-git -y
```

Run all subsequent commands inside the generated repository. Verify that the CLI selected pnpm before continuing. Initialize Git after generation if needed. Keep the generated `cloudflare.config.ts`, `cf` CLI and `@cloudflare/vite-plugin` 2.x together. Follow [the toolchain guide](../maintain-cf-tooling/references/cloudflare.md) for type generation, local tests and compatibility checks. A generator change requires inspecting its output first. Use locally installed CLIs through package scripts or `pnpm exec`.

## Configure local environment files

- Use `.env` beside the Cloudflare configuration for local variables and secrets. Create a committed `.env.example` with variable names and safe placeholders, keeping it aligned with the application's requirements.
- Ignore `.env` and `.env.*` in Git, with an explicit exception for `.env.example`. Verify the local file is ignored and the example is trackable.
- When a secret is needed, provide a setup command that writes it directly to a new `.env` with exclusive creation. Never print secrets, include them in arguments or overwrite existing values. Without auth, omit its SDK, skills, tables, scripts, routes and secrets. An empty `.env.example` with a comment is sufficient when no variables are needed.
- Normalize any local environment files produced by the scaffold to `.env`, preserving their values without printing secrets. Do not create source `.dev.vars` files: their presence suppresses Cloudflare's `.env` loading. Cloudflare-generated build output may still contain `.dev.vars`; leave those generated artifacts to the tooling.
- Use Cloudflare's native loading; do not add a custom dotenv loader for the Worker. Keep server secrets out of `VITE_*` variables, which are exposed to client code. Consult [Cloudflare's environment-file rules](https://developers.cloudflare.com/workers/vite-plugin/reference/cloudflare-environments/) when environment-specific files are needed.
- Verify local development can read the required variables through Worker bindings without logging their values.

## Select the Node.js runtime

Resolve the latest active LTS Node.js release at scaffold time through an installed version manager or Node.js's official release index at https://nodejs.org/dist/index.json. Do not copy a version number from this skill or infer LTS status from the newest current release.

1. Write the resolved full `major.minor.patch` version to `.node-version`.
2. Set `package.json#engines.node` to `>=<resolved-version> <<next-major>`.
3. Activate that version through the available manager or set `devEngines.runtime` to `{ "name": "node", "version": "<resolved-version>", "onFail": "download" }` before installation. With managed Node, use a bootstrap Node supported by pnpm, then verify `pnpm exec node -v` after install in both shells. Run scripts and the audit via pnpm.
4. For a shell-managed runtime, repeat the Node and pnpm check in `$setup-cf-workspace` from the project directory after activation. Verify both pins in the user's shell even if scaffolding succeeded. Stop if the selected runtime cannot be activated.
5. Configure CI to read `.node-version` rather than duplicating the version in a workflow.

The generated-project audit must run under this selected runtime so a globally installed older Node.js cannot produce a misleading successful validation.

## Resolve the latest stack

Inspect `package.json` and the lockfile before adding anything. Install missing packages at `@latest`; update existing stack packages to `@latest`; then commit the resolved lockfile. Do not silently retain an old major or downgrade a conflict.

Require these capabilities, allowing official add-ons to choose exact package splits:

- TanStack Start, Router, Query, and Form
- React and Vite
- Mantine core, hooks, dates, notifications, and modals, plus `dayjs` for dates
- `@tabler/icons-react` (follow `$build-cf-ui` for tree-shakeable imports)
- Zod
- Drizzle ORM and Drizzle Kit
- Cloudflare CLI (`cf`) and Vite plugin, with one `cloudflare.config.ts`
- TypeScript, Oxfmt, Oxlint, and `oxlint-tsgolint`
- Vitest and the current Cloudflare Worker test integration when Worker bindings are tested
- Better Auth, the `auth` CLI and the current Drizzle adapter only when auth is enabled

After intentional dependency changes refresh the lockfile with `pnpm install --no-frozen-lockfile --strict-peer-dependencies`. Use the frozen lockfile for verification. With `cf`, install the focused `cf-cli` skill and consult it before applying older Workers examples that assume Wrangler.

Start with latest stable releases. When a verified incompatibility blocks a required integration, use the smallest supported compatibility adjustment within the user’s authorized scope. Document the conflicting versions, evidence, selected pin, and condition for removing it. Validate the resulting combination. Ask only when resolution would change requirements or violate an explicit version constraint. Never silently downgrade or bypass peer checks.

## Install maintained agent knowledge

1. Preserve the TanStack Intent setup produced by `--intent`.
2. With `--no-install` the generator defers mapping. After installation inspect `pnpm exec intent install --help`, run `pnpm exec intent install --map` and preserve its block in project guidance.
3. From the generated repository, inspect the current Skills CLI and available Cloudflare skills:

   ```sh
   pnpm dlx skills add --help
   pnpm dlx skills add https://github.com/cloudflare/skills --list
   ```

4. Identify the active agent from session context. In the commands below, set `<agent>` to `codex` or `claude-code`; verify supported identifiers with the Skills CLI help. Install for both only when requested. Install the focused Workers baseline at project scope:

   ```sh
   pnpm dlx skills add https://github.com/cloudflare/skills --skill workers-best-practices cf-cli --agent <agent> -y
   ```

5. Add only skills justified by requirements already in scope:
   - `cloudflare-email-service` for sending or receiving email;
   - `durable-objects` when Durable Objects were selected;
   - `turnstile-spin` for requested bot protection;
   - `agents-sdk` for an Agents SDK application;
   - `web-perf` for requested performance auditing;
   - the applicable `sandbox-*` skill for Cloudflare Sandbox work; and
   - `cloudflare-one` or `cloudflare-one-migrations` for Cloudflare One work.

   Append applicable names to the Cloudflare `--skill` list. Do not install the broad `cloudflare` umbrella by default; `$choose-cf-infrastructure` and the focused CF skills own service selection and retrieval.
6. When auth is enabled, install Better Auth's security skill:

   ```sh
   pnpm dlx skills add https://github.com/better-auth/skills --skill better-auth-security-best-practices --agent <agent> -y
   ```

   Add `email-and-password-best-practices`, `organization-best-practices`, or `two-factor-authentication-best-practices` only when the corresponding feature is already requested. Do not install generic `create-auth` or `better-auth-best-practices`; `$integrate-cf-auth` owns the CF/D1 integration and reads current Better Auth documentation directly.
7. Do not pass `-g` or `--global`. Verify the selected agent can discover the installed skills (`.agents/skills/` for Codex, `.claude/skills/` for Claude Code, including installer-managed links) and that `skills-lock.json` records only the selected skills. Consult https://github.com/vercel-labs/skills for current agent support.
8. Let the installer manage the selected agent skill directories; do not copy upstream skill contents into custom CF skill folders.

### Help users view local test emails

When email is in scope, use the installed `cloudflare-email-service` skill and [Cloudflare's local sending guide](https://developers.cloudflare.com/email-service/local-development/sending/) for current setup details. Carry this local preview workflow into the generated project's `AGENTS.md` so it remains discoverable during later email or auth work:

- The local Workers runtime simulates `send_email` by default when the binding has no `remote: true`; messages are not delivered to an inbox.
- Trigger the application's email flow, read the development server output, and find the generated text/HTML file paths. Use the paths actually reported for that message; temporary directories and filenames vary.
- Inspect the generated files and open the HTML in an available local browser or file preview when the user wants to view the email. Provide a clickable absolute file link as well; if only text is available, open that file. For verification or password-reset flows, help the user locate the generated action link.
- Keep previewing local. Enabling `remote: true` sends real email and is a separate delivery test requiring the user's authorization and an onboarded sending domain.
- Simulator output is for local inspection; do not add application logging of email bodies, addresses, or auth tokens to expose previews.

## Apply the CF contract

Read [project-contract.md](references/project-contract.md) and implement every applicable item. In particular:

- Use Mantine's latest-major provider and style imports.
- Install `@mantine/dates` with the other Mantine packages and `dayjs`; import dates styles once after core styles. Apply `$build-cf-ui`'s date/time input rules whenever scaffolding date, month, year, time, or date-time fields.
- Install `@mantine/notifications`, import its styles after Mantine core styles, and render one `Notifications` component inside `MantineProvider`.
- Use Mantine notifications for transient feedback and Mantine modals for confirmations; do not scaffold `alert`, `window.confirm`, or hand-written `beforeunload` handling.
- Use TanStack Router `useBlocker` for unsaved-change navigation when needed, including its supported browser `beforeunload` integration.
- Use TanStack Form, never `@mantine/form`.
- Use `import * as z from "zod"` as the local convention.
- Use `drizzle-orm/d1` with the typed `env.DB` binding.
- Follow [the D1 workflow](../manage-cf-data/references/d1-workflow.md) for Drizzle SQL, explicit local migrations and Local Explorer. Keep no-auth projects free of invented business tables.
- Generate binding types after Cloudflare configuration changes.
- Enable Workers observability in Cloudflare configuration. When auth or server-side writes exist, use `$instrument-cf-observability` to add structured outcome events, request correlation, and redaction without logging credentials, identity PII, or raw request data.
- Keep `AGENTS.md` short and CLI-oriented.
- Include the project contract's commit message section in both collaboration styles.
- Include the project contract's continued CF skill-use section in both collaboration styles, respecting explicit project exclusions. Verify that the generated guidance names each relevant skill and requires reading it before implementation and when scope changes.
- Generate the collaboration section selected during setup: omit it entirely for Developer mode; append the exact Guided builder section from the project contract for Guided mode.
- In Guided mode, include the one-message `ENGINE ROOM:` technical-response override exactly as defined in the project contract.
- Follow the selected collaboration policy: Guided builder automatically backs up verified work without publishing unapproved changes; Developer retains Git control. Honor explicit restrictions in either style.
- Verify project instructions load in the active agent using the contract's shared `AGENTS.md` / Claude import rule.

For Better Auth, inspect the current CLI and TanStack integration docs before writing integration code:

- https://better-auth.com/llms.txt
- https://better-auth.com/docs/concepts/cli
- https://better-auth.com/docs/integrations/tanstack

Generate the auth schema through the current Auth CLI, then generate a Drizzle migration and apply it using the selected Cloudflare CLI. Do not introduce `better-sqlite3` to make the auth CLI load.

## Verify

First complete the [project contract’s clean-install verification](references/project-contract.md#clean-install-verification).

Run the repository's commands in this order:

1. `pnpm run cf:typegen`
2. `pnpm run format`
3. `pnpm run db:generate`
4. `pnpm run db:check`
5. `pnpm run db:migrate:local`
6. `pnpm run validate`
7. Run `pnpm exec node <skill-directory>/scripts/audit-cf-project.mjs [--auth|--no-auth] [--guided|--developer]` under the Node.js version in `.node-version`.

Start local development and verify:

- scaffolded TanStack Forms show inline Zod errors for empty and invalid submissions, including required and email fields; set `noValidate` on the form so browser validation does not intercept submission;
- an application request can use the local D1 binding;
- the Explorer UI and API advertised by the dev server can inspect the same local D1 database;
- the selected auth mode has no dead configuration. Check client bundle warnings and look for accidental imports before introducing chunk rules.

Do not deploy as part of this skill.

Finish by reporting the human-readable application name, collaboration style, absolute created directory, resolved package versions, validation results, and the exact command for starting local development.
