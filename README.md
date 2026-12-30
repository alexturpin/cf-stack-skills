# CF Stack Skills

An installable skill suite for Codex and Claude Code for building opinionated applications using TanStack Start on Cloudflare Workers with Mantine, TanStack Query and Form, Zod, Drizzle D1, optional Better Auth and Lingui localization, and structured Workers observability.

The plugin contains integration policy and repeatable workflows. It deliberately delegates framework API reference material to maintained package skills, CLIs, and upstream `llms.txt` indexes.

<details>
<summary>AGENTS: start here</summary>

When a user points you here to start building, identify the active agent and inspect the existing CF Stack installation before changing it. Use the installation instructions below for Codex or Claude Code; preserve an existing marketplace source and scope. Install the plugin, verify it is discoverable, and help the user start a new session if required. Reading this repository is not a persistent installation.

Then use `cf-stack:setup-cf-workspace` for missing tools or accounts and `cf-stack:create-cf-app` for the application. If the plugin is not yet loaded, read [the setup skill](plugins/cf-stack/skills/setup-cf-workspace/SKILL.md) and [the creation skill](plugins/cf-stack/skills/create-cf-app/SKILL.md) directly for the current session. Ask what the user wants to make and establish the collaboration style only if not already specified. For visual products, discuss the look and feel before the first preview.

Work in a separate application folder, not this skill repository. Reuse working setup, defer Cloudflare onboarding until publishing is needed, and keep project instructions discoverable by the active agent. Use plain-language guidance for human-only account or workspace steps.

</details>

## Install

```sh
codex plugin marketplace add alexturpin/cf-stack-skills
codex plugin add cf-stack@cf-stack-skills
```

Start a new task after installation so Codex receives the bundled skill catalog.

### Claude Code

The same `plugins/cf-stack` directory is also a Claude Code plugin; its skills load as `cf-stack:<skill>`.

```sh
claude plugin marketplace add alexturpin/cf-stack-skills
claude plugin install cf-stack@cf-stack-skills
```

In the Claude desktop app's Code tab, use **+** → **Add plugins** instead. Start a new session afterwards.

To enable it for a project, commit this to the project's `.claude/settings.json`, then install once per clone with `claude plugin install cf-stack@cf-stack-skills --scope project`:

```json
{
  "extraKnownMarketplaces": {
    "cf-stack-skills": { "source": { "source": "github", "repo": "alexturpin/cf-stack-skills" } }
  },
  "enabledPlugins": { "cf-stack@cf-stack-skills": true }
}
```

The Claude manifest has no `version`, so an install tracks commits that touch `plugins/cf-stack`. Refresh with `claude plugin marketplace update cf-stack-skills` and `claude plugin update cf-stack@cf-stack-skills`. Skill references such as `$create-cf-app` identify the same shared skill exposed as `cf-stack:create-cf-app` in Claude Code. Setup and updates select the active agent's commands and skill locations.

## Update

For installations from GitHub, refresh the marketplace and reinstall the plugin:

```sh
codex plugin marketplace upgrade cf-stack-skills
codex plugin add cf-stack@cf-stack-skills
```

Start a new Codex task to load the updated skills. Updates follow the marketplace's configured Git reference; a pinned tag or commit stays pinned.

You can also ask Codex: **“Use $update-cf-skills to update my CF Stack plugin.”** This skill is available after installing a version that includes it; older installations need the commands above first.

If your marketplace points at a local checkout, reinstalling uses that checkout's current files. Update the checkout separately when you want newer remote changes, then run `codex plugin add cf-stack@cf-stack-skills` and start a new task.

## Identify skill sources

CF Stack is an independent integration plugin, not an official Cloudflare skill collection. Its skills use **CF Stack:** display names. Codex also namespaces bundled skills under the plugin name, for example `cf-stack:build-cf-ui`; existing short skill IDs such as `$build-cf-ui` remain unchanged.

The application-creation workflow separately installs selected upstream Cloudflare skills, such as `workers-best-practices` and `cf-cli`, into the project. Those retain their upstream names. Check the project's `skills-lock.json` for their source; updating CF Stack does not update these separately installed skills.

## Update an existing project's artifacts

Plugin updates change the guidance Codex loads; they do not rewrite files already committed in an application. To adopt changed guidance in an existing repo, ask:

```text
Use $migrate-cf-project to bring this repo's committed guidance, project-local skills, and configuration up to date with CF Stack.
```

The skill compares against the public Git repository at a pinned commit, using a recorded or supplied baseline when available. Older projects without a baseline get an initial comparison against the current applicable contract. It preserves project-specific conventions and optional feature choices, applies relevant local edits, and validates the result. A request to audit instead produces findings without editing files.

After a complete, validated migration it records the reviewed commit and any exceptions or deferred work in `.cf-stack/skills-state.json`, making subsequent comparisons incremental. This record tracks reviewed policy, not a claim that every convention was adopted. The comparison also works without a locally installed plugin or source checkout by reading the public skill files directly.

## Create a new application

Start the agent session from the parent directory where new applications should live, or ensure the agent can write there. Use `setup-cf-workspace` first when development tools or accounts need setup. Invoke the skill explicitly or ask naturally:

```text
Use $create-cf-app to create a new application.
```

If the request does not already include them, the skill asks for the application name, parent directory, and collaboration style. It converts the name to a kebab-case folder/package name, shows the absolute target path, verifies the destination is absent or empty, and then runs the TanStack CLI to create that directory and configure the stack.

Choose **Developer** for concise technical collaboration with Git and releases left to you; this adds no collaboration section to the generated `AGENTS.md`. Choose **Guided builder** for plain-language updates, agent-owned implementation and previews, and automatic commits and backups of verified work. The agent explains when a push would publish, keeps unapproved work on a non-deploying branch, and publishes when requested. Explicit instructions to leave work uncommitted or unpushed take precedence. Paid services and domain changes still need authorization.

Guided projects also recognize `ENGINE ROOM:` at the start of a message as a one-message codeword for a concise, peer-to-peer technical answer. It does not change the saved collaboration style or authorize external actions.

For example, `Rental Concierge` under `/Users/alex/src` becomes `/Users/alex/src/rental-concierge`. The skill finishes by reporting the selected collaboration style, created path, resolved package versions, validation results, and development command.

## Improve skills after implementation

Use `$improve-cf-skills` to review a recent feature or fix for reusable improvements to CF Stack guidance. It presents evidence and concrete proposed edits, waits for your approval, then applies the selected changes and follows the repository's validation and reinstall rules.

## Cloudflare compatibility

New projects use the Cloudflare CLI (`cf`), Cloudflare Vite plugin 2 and `cloudflare.config.ts`. Existing Wrangler projects keep their current tooling until migration is requested. See the [migration checklist](plugins/cf-stack/skills/maintain-cf-tooling/references/cloudflare.md) and [local D1 workflow](plugins/cf-stack/skills/manage-cf-data/references/d1-workflow.md). With `cf`, omitting `--local` targets remote D1.

Better Auth is optional. Request a scaffold without auth to skip its packages, skills, routes and secrets. The project audit supports both CLI families and both auth modes.

## Develop

```sh
npm run validate
npm run validate:links
npm run validate:latest-stack
npm run validate:scaffold -- --no-auth
npm run validate:scaffold -- --auth
```

The weekly and manual scaffold checks run on macOS, Linux and Windows. They require pnpm and an active Node LTS. They generate temporary TanStack projects, exercise local D1, run Worker tests, build and check HTTP responses. The auth variant also generates the Better Auth schema. They do not deploy.

The latest-stack check uses npm 11.20.0 through `npm exec` so local runs and CI use
the same verified resolver. npm 10 can report a false Vitest conflict while
resolving Oxfmt's unused optional Vite+ peer. All stack packages still use `latest`,
and strict peer-dependency checking remains enabled. The check requires network
access and does not change the globally installed npm version.

The plugin source is under `plugins/cf-stack`; `.agents/plugins/marketplace.json` makes this repository a Codex marketplace.
