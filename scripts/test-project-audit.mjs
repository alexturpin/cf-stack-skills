import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const auditPath = join(
  repositoryRoot,
  "plugins/cf-stack/skills/create-cf-app/scripts/audit-cf-project.mjs",
);
const fixture = await mkdtemp(join(tmpdir(), "cf project audit-"));
const runtimeVersion = process.versions.node;
const runtimeMajor = Number(runtimeVersion.split(".")[0]);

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
  "wrangler",
  "zod",
];

async function put(path, contents = "") {
  const target = join(fixture, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, contents);
}

function runAudit(style = "--developer", auth = "--no-auth") {
  return spawnSync(process.execPath, [auditPath, auth, style], {
    cwd: fixture,
    encoding: "utf8",
  });
}

try {
  await put(
    "package.json",
    `${JSON.stringify(
      {
        name: "audit-fixture",
        private: true,
        packageManager: "pnpm@11.0.0",
        engines: { node: `>=${runtimeVersion} <${runtimeMajor + 1}` },
        scripts: Object.fromEntries(
          [
            "build",
            "cf:typegen",
            "db:check",
            "db:generate",
            "db:migrate:local",
            "db:migrate:remote",
            "db:query:local",
            "db:status:local",
            "db:status:remote",
            "dev",
            "format",
            "format:check",
            "lint",
            "lint:fix",
            "test",
            "typecheck",
            "validate",
          ].map((name) => [name, "true"]),
        ),
        dependencies: Object.fromEntries(requiredPackages.map((name) => [name, "latest"])),
      },
      null,
      2,
    )}\n`,
  );
  const manifest = JSON.parse(await readFile(join(fixture, "package.json"), "utf8"));
  manifest.scripts["db:migrate:local"] = "wrangler d1 migrations apply DB --local";
  manifest.scripts["db:migrate:remote"] = "wrangler d1 migrations apply DB --remote";
  manifest.dependencies["@cloudflare/vite-plugin"] = "^1.72.0";
  manifest.scripts["cf:typegen"] = "wrangler types";
  manifest.scripts["db:query:local"] = "wrangler d1 execute DB --local";
  manifest.scripts["db:status:local"] = "wrangler d1 migrations list DB --local";
  manifest.scripts["db:status:remote"] = "wrangler d1 migrations list DB --remote";
  manifest.scripts.typecheck = "tsc --noEmit";
  manifest.scripts["format:check"] = "oxfmt --check .";
  manifest.scripts.lint = "oxlint .";
  await put("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
  await put("pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
  await put(".node-version", `${runtimeVersion}\n`);
  await put(
    "AGENTS.md",
    "Use tanstack, wrangler, drizzle-kit, oxlint, oxfmt, tsc, and vitest through package scripts.\n",
  );
  await put(
    "src/root.tsx",
    'import "@mantine/core/styles.css";\nimport "@mantine/dates/styles.css";\nimport "@mantine/notifications/styles.css";\nexport const root = <Notifications />;\n',
  );
  await put(
    "wrangler.jsonc",
    '{ "observability": { "enabled": true }, "d1_databases": [{ "binding": "DB", "migrations_dir": "drizzle" }] }\n',
  );
  await put("drizzle/0000_initial.sql", "SELECT 1;\n");
  await put(
    ".agents/skills/upstream/SKILL.md",
    "Vendored guidance may mention better-sqlite3, drizzle-kit migrate, and .wrangler/state.\n",
  );
  await put(
    "agent/skills/upstream/SKILL.md",
    "Vendored guidance may mention better-sqlite3, drizzle-kit push, and .wrangler/state.\n",
  );

  const passing = runAudit();
  if (passing.status !== 0 || !passing.stdout.includes("CF project contract passed.")) {
    throw new Error(`expected valid fixture to pass\n${passing.stdout}\n${passing.stderr}`);
  }
  if (passing.stderr.includes("migrations_pattern")) {
    throw new Error(`top-level SQL should not require migrations_pattern\n${passing.stderr}`);
  }

  const baseInstructions = await readFile(join(fixture, "AGENTS.md"), "utf8");
  const contract = await readFile(join(repositoryRoot, "plugins/cf-stack/skills/create-cf-app/references/project-contract.md"), "utf8");
  const guided = contract.match(/```md\n(## Collaboration style[\s\S]*?)\n```/)?.[1];
  if (!guided) throw new Error("missing guided contract fixture");
  await put("AGENTS.md", `${baseInstructions}\n${guided}\n`);
  const guidedResult = runAudit("--guided");
  if (guidedResult.status !== 0) throw new Error(`guided contract failed\n${guidedResult.stderr}`);
  for (const safety of ["Keep unapproved work on a branch that does not trigger deployment", "A backup is not approval to publish"]) {
    await put("AGENTS.md", `${baseInstructions}\n${guided.replace(safety, "")}\n`);
    const unsafe = runAudit("--guided");
    if (unsafe.status === 0 || !unsafe.stderr.includes(safety)) throw new Error(`missing publishing boundary should fail: ${safety}`);
  }
  await put("AGENTS.md", baseInstructions);

  for (const dependency of ["@mantine/dates", "dayjs"]) {
    const incomplete = structuredClone(manifest);
    delete incomplete.dependencies[dependency];
    await put("package.json", `${JSON.stringify(incomplete, null, 2)}\n`);
    const missingDependency = runAudit();
    if (missingDependency.status === 0 || !missingDependency.stderr.includes(`missing package: ${dependency}`)) {
      throw new Error(`expected missing ${dependency} to fail\n${missingDependency.stderr}`);
    }
  }
  await put("package.json", `${JSON.stringify(manifest, null, 2)}\n`);

  const rootSource = await readFile(join(fixture, "src/root.tsx"), "utf8");
  for (const count of [0, 2]) {
    const source = rootSource.replace('import "@mantine/dates/styles.css";\n', 'import "@mantine/dates/styles.css";\n'.repeat(count));
    await put("src/root.tsx", source);
    const invalidStyles = runAudit();
    if (invalidStyles.status === 0 || !invalidStyles.stderr.includes(`expected one Mantine dates stylesheet import; found ${count}`)) {
      throw new Error(`expected ${count} dates style imports to fail\n${invalidStyles.stderr}`);
    }
  }
  await put("src/root.tsx", rootSource);

  await put("src/forbidden.ts", 'export const driver = "better-sqlite3";\n');
  const failing = runAudit();
  if (failing.status === 0 || !failing.stderr.includes("src/forbidden.ts references better-sqlite3")) {
    throw new Error(`expected application violation to fail\n${failing.stdout}\n${failing.stderr}`);
  }

  await rm(join(fixture, "src/forbidden.ts"));

  async function expectFailure(message, patch = {}) {
    await put("package.json", JSON.stringify({ ...manifest, ...patch }));
    const result = runAudit();
    if (result.status === 0 || !result.stderr.includes(message)) {
      throw new Error(`expected audit failure: ${message}\n${result.stderr}`);
    }
  }

  await expectFailure("db:migrate:remote must pass --remote", {
    scripts: { ...manifest.scripts, "db:migrate:remote": "wrangler d1 migrations apply DB" },
  });

  const config = `export default defineConfig({
    worker: {
      env: { DB: bindings.d1({ id: "00000000-0000-4000-8000-000000000001" }) },
      observability: { enabled: true },
    },
  });`;
  await put("cloudflare.config.ts", config);
  await expectFailure("expected one root configuration");
  await rm(join(fixture, "wrangler.jsonc"));
  await put(".cloudflare/state/ignored.ts", 'alert("generated");');
  await put("AGENTS.md", baseInstructions.replace("wrangler", "cf"));
  delete manifest.dependencies.wrangler;
  manifest.dependencies.cf = "^1.4.0";
  manifest.dependencies["@cloudflare/vite-plugin"] = "2.2.3";
  manifest.devEngines = { runtime: { name: "node", version: runtimeVersion, onFail: "download" } };
  const options = '--dir drizzle --pattern "drizzle/*.sql"';
  Object.assign(manifest.scripts, {
    "cf:typegen": "cf workers types",
    "db:migrate:local": `cf d1 migrations apply 00000000-0000-4000-8000-000000000001 --local ${options}`,
    "db:migrate:remote": `cf d1 migrations apply REMOTE_ID ${options}`,
    "db:status:local": `cf d1 migrations list 00000000-0000-4000-8000-000000000001 --local ${options}`,
    "db:status:remote": `cf d1 migrations list REMOTE_ID ${options}`,
    "db:query:local": "cf d1 raw 00000000-0000-4000-8000-000000000001 --local",
  });
  await put("package.json", JSON.stringify(manifest));
  const modern = runAudit();
  if (modern.status !== 0) throw new Error(`modern contract failed\n${modern.stderr}`);

  for (const [name, from, to] of [
    ["db:migrate:local", "--local", ""],
    ["db:migrate:local", "--local", "--local=false"],
    ["db:migrate:local", "--local", "&& echo --local"],
    ["db:migrate:local", "--local", "-- --local"],
    ["db:query:local", "--local", "--remote"],
    ["db:query:local", "raw", "query"],
    ["db:migrate:local", "00000000-0000-4000-8000-000000000001", "DB"],
    ["db:status:local", "--local", ""],
    ["db:migrate:remote", "REMOTE_ID", "REMOTE_ID --local"],
    ["db:status:remote", "REMOTE_ID", "REMOTE_ID --remote"],
    ["db:migrate:local", "--dir drizzle", ""],
    ["db:migrate:remote", "--pattern", "--wrong"],
    ["cf:typegen", "cf workers", "wrangler"],
  ]) {
    const bad = manifest.scripts[name].replace(from, to);
    await expectFailure(name, { scripts: { ...manifest.scripts, [name]: bad } });
  }

  await expectFailure("devEngines.runtime", { devEngines: { runtime: { name: "node", version: "0" } } });
  await expectFailure("plugin major", {
    dependencies: { ...manifest.dependencies, "@cloudflare/vite-plugin": "^1.0.0" },
  });
  for (const [bad, message] of [
    [config.replace("true", "false"), "enable Workers observability"],
    [config.replace("DB:", "OTHER:"), "D1 binding named DB"],
    [`// TODO(@cloudflare): cf migrate\n${config}`, "resolve cf migrate"],
    [config.replace("DB:", "BETTER_AUTH_SECRET: bindings.secret(), DB:"), "still references Better Auth"],
  ]) {
    await put("cloudflare.config.ts", bad);
    await expectFailure(message);
  }
  await put("cloudflare.config.ts", config);
  await put(".env.example", "BETTER_AUTH_SECRET=\n");
  await expectFailure(".env.example still references Better Auth");
  await put(".env.example", "");
  await expectFailure("auth scripts are present", { scripts: { ...manifest.scripts, "auth:info": "auth info" } });
  const withAuth = { ...manifest.dependencies, "better-auth": "latest" };
  await expectFailure("better-auth is present", { dependencies: withAuth });
  const authenticated = runAudit("--developer", "--auth");
  if (authenticated.status !== 0) throw new Error(`auth contract failed\n${authenticated.stderr}`);

  console.log("Validated generated-project audit behavior.");
} finally {
  await rm(fixture, { recursive: true, force: true });
}
