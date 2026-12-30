import { readFile, readdir, stat } from "node:fs/promises";
import { resolve, relative } from "node:path";

const root = process.cwd();
const failures = [];
const warnings = [];
const fail = (message) => failures.push(message);
const hasAuth = process.argv.includes("--auth");
const hasNoAuth = process.argv.includes("--no-auth");
const hasGuided = process.argv.includes("--guided");
const hasDeveloper = process.argv.includes("--developer");
if (hasAuth && hasNoAuth) fail("pass only one of --auth or --no-auth");
if (hasGuided && hasDeveloper) fail("pass only one of --guided or --developer");
const expectedAuth = hasAuth ? true : hasNoAuth ? false : undefined;
const expectedCollaboration = hasGuided ? "guided" : hasDeveloper ? "developer" : undefined;

const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
if (!/^pnpm@\d/.test(pkg.packageManager ?? "")) {
  fail("package.json packageManager must pin pnpm");
}
const selectedNodeVersion = await readFile(resolve(root, ".node-version"), "utf8")
  .then((value) => value.trim().replace(/^v/, ""))
  .catch(() => "");
if (!/^\d+\.\d+\.\d+$/.test(selectedNodeVersion)) {
  fail(".node-version must contain the resolved active-LTS Node.js version");
} else {
  const selectedNodeMajor = Number(selectedNodeVersion.split(".")[0]);
  if (process.versions.node !== selectedNodeVersion) {
    fail(
      `audit must run with Node.js ${selectedNodeVersion} from .node-version; found ${process.versions.node}`,
    );
  }
  const runtime = pkg.devEngines?.runtime;
  const nodeRuntime = [runtime].flat().find((entry) => entry?.name === "node");
  if (nodeRuntime && nodeRuntime.version !== selectedNodeVersion) {
    fail("devEngines.runtime must pin the Node.js version from .node-version");
  }
  const engineRange = pkg.engines?.node ?? "";
  const expectedEngineRange = `>=${selectedNodeVersion} <${selectedNodeMajor + 1}`;
  if (engineRange !== expectedEngineRange) {
    fail(`package.json engines.node must be ${expectedEngineRange}`);
  }
}
const packages = { ...pkg.dependencies, ...pkg.devDependencies };
const rootFiles = await readdir(root);
const modern = rootFiles.includes("cloudflare.config.ts");
const wranglerConfigs = rootFiles.filter((name) => /^wrangler\.(jsonc?|toml)$/.test(name));
if (wranglerConfigs.length + Number(modern) !== 1) {
  fail("expected one root configuration: cloudflare.config.ts or wrangler.jsonc/json/toml");
}

const cli = modern ? "cf" : "wrangler";
const pluginMajor = packages["@cloudflare/vite-plugin"]?.match(/^[~^]?(\d+)/)?.[1];
if (pluginMajor && Number(pluginMajor) !== (modern ? 2 : 1)) {
  fail(`@cloudflare/vite-plugin major does not match the ${cli} configuration`);
}
const requiredPackages = [
  "@cloudflare/vite-plugin",
  "@mantine/core",
  "@mantine/dates",
  "@mantine/notifications",
  "@tanstack/react-form",
  "@tanstack/react-query",
  "@tanstack/react-router",
  "@tanstack/react-start",
  "dayjs",
  "drizzle-kit",
  "drizzle-orm",
  "oxfmt",
  "oxlint",
  "oxlint-tsgolint",
  "typescript",
  cli,
  "zod",
];
const forbiddenPackages = ["better-sqlite3", "eslint", "prettier", "@mantine/form"];

for (const name of requiredPackages) if (!packages[name]) fail(`missing package: ${name}`);
for (const name of forbiddenPackages) if (packages[name]) fail(`forbidden default package: ${name}`);
if (expectedAuth === true && !packages["better-auth"]) fail("auth audit requested but better-auth is absent");
if (expectedAuth === false) {
  for (const name of ["better-auth", "@better-auth/drizzle-adapter", "auth", "@better-auth/cli"]) {
    if (packages[name]) fail(`no-auth audit requested but ${name} is present`);
  }
  if (Object.keys(pkg.scripts ?? {}).some((name) => name.startsWith("auth:"))) {
    fail("no-auth audit requested but auth scripts are present");
  }
}

const requiredScripts = [
  "build", "cf:typegen", "db:check", "db:generate", "db:migrate:local",
  "db:migrate:remote", "db:query:local", "db:status:local", "db:status:remote",
  "dev", "format", "format:check", "lint", "lint:fix", "test", "typecheck", "validate",
];
for (const name of requiredScripts) if (!pkg.scripts?.[name]) fail(`missing package script: ${name}`);

// Check direct commands only. A --local in a second command cannot protect a remote operation.
const d1Commands = {
  "db:migrate:local": "migrations apply",
  "db:migrate:remote": "migrations apply",
  "db:status:local": "migrations list",
  "db:status:remote": "migrations list",
  "db:query:local": modern ? "raw" : "execute",
};
for (const [script, action] of Object.entries(d1Commands)) {
  const command = (pkg.scripts?.[script] ?? "").trim().replace(/^pnpm exec\s+/, "");
  const prefix = `${cli} d1 ${action}`;
  if (!command.startsWith(`${prefix} `) || /[;&|\r\n]|\s--\s/.test(command)) {
    fail(`${script} must directly run ${prefix}`);
    continue;
  }
  const args = command.split(/\s+/);
  if (modern && script.endsWith(":local")) {
    const id = args[prefix.split(" ").length];
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
      fail(`${script} must specify a local D1 UUID after ${prefix}`);
    }
  }
  const target = script.endsWith(":local") ? "--local" : modern ? "" : "--remote";
  const flags = args.filter((arg) => /^--(?:no-)?(?:local|remote)(?:=|$)/.test(arg));
  if (flags.join(" ") !== target || /--(?:remote|local)\s+false\b/.test(command)) {
    fail(target ? `${script} must pass ${target} alone` : `${script} must omit --local and --remote for cf`);
  }
  if (modern && action.startsWith("migrations")) {
    for (const option of ["--dir", "--pattern"]) {
      if (!new RegExp(`\\s${option}(?:=|\\s+)(?!-)[^\\s]+`).test(command)) fail(`${script} must pass ${option}`);
    }
  }
}
if (!new RegExp(`\\b${modern ? "cf workers" : "wrangler"} types\\b`).test(pkg.scripts?.["cf:typegen"] ?? "")) {
  fail(`cf:typegen must generate binding types with ${cli}`);
}
if (!/tsc\s+--noEmit/.test(pkg.scripts?.typecheck ?? "")) fail("typecheck must use stable tsc --noEmit");
if (!/oxfmt/.test(pkg.scripts?.["format:check"] ?? "")) fail("format:check must use oxfmt");
if (!/oxlint/.test(pkg.scripts?.lint ?? "")) fail("lint must use oxlint");

try {
  await stat(resolve(root, "pnpm-lock.yaml"));
} catch {
  fail("pnpm project must commit pnpm-lock.yaml");
}
for (const lockfile of ["package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "bun.lock", "bun.lockb"]) {
  try {
    await stat(resolve(root, lockfile));
    fail(`pnpm project must not retain ${lockfile}`);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}

const agentText = await readFile(resolve(root, "AGENTS.md"), "utf8").catch(() => "");
for (const tool of ["tanstack", cli, "drizzle-kit", "oxlint", "oxfmt", "tsc", "vitest"]) {
  if (!new RegExp(`\\b${tool}\\b`).test(agentText)) fail(`AGENTS.md does not expose CLI: ${tool}`);
}
const collaborationHeading = "## Collaboration style";
const guidedSignals = [
  "The primary user prefers guided product development.",
  "Communicate in plain language",
  "When a message begins with `ENGINE ROOM:`",
  "Apply this override to that message only",
  "When the user asks to publish, share, or go live",
  "Automatically commit and push completed, verified work as a backup",
  "Keep unapproved work on a branch that does not trigger deployment",
  "A backup is not approval to publish",
];
if (expectedCollaboration === "guided") {
  if (!agentText.includes(collaborationHeading)) fail("guided AGENTS.md is missing its collaboration heading");
  for (const signal of guidedSignals) {
    if (!agentText.includes(signal)) fail(`guided AGENTS.md is missing: ${signal}`);
  }
}
if (expectedCollaboration === "developer" && agentText.includes(collaborationHeading)) {
  fail("developer AGENTS.md must omit the collaboration-style section");
}

const ignored = new Set([".git", ".wrangler", ".cloudflare", ".tanstack", "coverage", "dist", "node_modules", ".output"]);
const ignoredProjectSkillRoots = new Set([".agents", ".claude", ".codex", "agent"]);
const textExtensions = new Set([".js", ".json", ".jsonc", ".md", ".mjs", ".mts", ".ts", ".tsx", ".toml", ".yaml", ".yml"]);
const files = [];
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    if (directory === root && ignoredProjectSkillRoots.has(entry.name)) continue;
    if (entry.name === "pnpm-lock.yaml") continue;
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.isFile() && (entry.name === ".env.example" || [...textExtensions].some((extension) => entry.name.endsWith(extension)))) files.push(path);
  }
}
await walk(root);

let notificationStyles = 0;
let notificationComponents = 0;
let datesStyles = 0;
for (const file of files) {
  const text = await readFile(file, "utf8");
  const name = relative(root, file).replaceAll("\\", "/");
  if (expectedAuth === false && /^(?:\.env\.example|skills-lock\.json|cloudflare\.config\.ts|wrangler\.(?:jsonc?|toml)|src\/.*\.[cm]?[jt]sx?)$/.test(name)) {
    if (/\bBETTER_AUTH_\w+|["']@?better-auth[\/"'-]/.test(text)) {
      fail(`no-auth audit requested but ${name} still references Better Auth`);
    }
  }
  if (text.includes(".cloudflare/state")) fail(`${name} reaches into private Cloudflare state`);
  if (text.includes(".wrangler/state")) fail(`${name} reaches into private Wrangler state`);
  if (text.includes("better-sqlite3")) fail(`${name} references better-sqlite3`);
  if (/drizzle-kit\s+(migrate|push)/.test(text)) fail(`${name} applies D1 through Drizzle Kit`);
  if (/\.(?:[cm]?[jt]s|tsx|jsx)$/.test(name)) {
    if (/addEventListener\s*\(\s*["']beforeunload["']/.test(text)) {
      fail(`${name} hand-rolls beforeunload instead of using TanStack Router useBlocker`);
    }
    if (/\b(?:window\.)?(?:alert|confirm)\s*\(/.test(text)) {
      fail(`${name} uses alert/confirm instead of Mantine UI`);
    }
    notificationStyles += text.split("@mantine/notifications/styles.css").length - 1;
    notificationComponents += text.match(/<Notifications(?:\s|\/|>)/g)?.length ?? 0;
    datesStyles += text.split("@mantine/dates/styles.css").length - 1;
  }
}

if (notificationStyles !== 1) fail(`expected one Mantine notifications stylesheet import; found ${notificationStyles}`);
if (notificationComponents !== 1) fail(`expected one root Notifications component; found ${notificationComponents}`);
if (datesStyles !== 1) fail(`expected one Mantine dates stylesheet import; found ${datesStyles}`);

// Inspect the source without executing a project's TypeScript configuration.
if (modern || wranglerConfigs.length) {
  const configName = modern ? "cloudflare.config.ts" : wranglerConfigs[0];
  const text = await readFile(resolve(root, configName), "utf8");
  if (modern) {
    if (text.includes("TODO(@cloudflare)") || text.includes("Migration incomplete.")) {
      fail("resolve cf migrate follow-up items in cloudflare.config.ts");
    }
    if (!/\bDB["']?\s*:\s*(?:\w+\.)?d1\s*\(/.test(text)) {
      fail("cloudflare.config.ts must declare a D1 binding named DB");
    }
  } else {
    if (!/\bbinding["']?\s*[:=]\s*["']DB["']/.test(text)) fail("missing Wrangler DB binding");
    if (!text.includes("migrations_dir")) fail("Wrangler D1 binding is missing migrations_dir");
  }
  const observabilityEnabled =
    /["']?observability["']?\s*:\s*\{[^}]*["']?enabled["']?\s*:\s*true/.test(text) ||
    /^\[observability\][\s\S]*?^enabled\s*=\s*true/m.test(text);
  if (!observabilityEnabled) {
    fail(`${configName} must enable Workers observability`);
  }
  const migrationsDirectory = text.match(
    /["']?migrations_dir["']?\s*[:=]\s*["']([^"']+)["']/,
  )?.[1];
  if (!modern && migrationsDirectory && !text.includes("migrations_pattern")) {
    const migrationRoot = resolve(root, migrationsDirectory);
    const sqlFiles = [];
    async function collectSql(directory) {
      for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory()) await collectSql(path);
        else if (entry.name.endsWith(".sql")) sqlFiles.push(path);
      }
    }
    try {
      await collectSql(migrationRoot);
      if (sqlFiles.some((file) => /[\\/]/.test(relative(migrationRoot, file)))) {
        warnings.push("Wrangler config needs migrations_pattern for nested migration SQL");
      }
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
      warnings.push(`migration directory does not exist: ${migrationsDirectory}`);
    }
  }
}

if (warnings.length) console.warn(warnings.map((message) => `warning: ${message}`).join("\n"));
if (failures.length) {
  console.error(failures.map((message) => `- ${message}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("CF project contract passed.");
}
