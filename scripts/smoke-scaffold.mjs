// Integration probe only. TanStack generates every app, and no project is published or retained.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auth, stack } from "./check-latest-stack.mjs";

const variant = process.argv[2];
assert(["--auth", "--no-auth"].includes(variant), "Pass --auth or --no-auth");
const withAuth = variant === "--auth";
const id = randomUUID();
// Resolve macOS /var symlinks before passing a path to Vite.
const root = await realpath(await mkdtemp(join(tmpdir(), "cf smoke-")));
const app = join(root, "example");
const put = (file, contents) => writeFile(join(app, file), contents);
const get = (file) => readFile(join(app, file), "utf8");

function pnpm(...args) {
  const win = process.platform === "win32";
  console.log("pnpm", ...args);
  execFileSync(win ? "cmd.exe" : "pnpm", win ? ["/d", "/c", "pnpm", ...args] : args, {
    cwd: args[0] === "dlx" ? root : app,
    env: { ...process.env, CI: "true", CF_TELEMETRY_DISABLED: "1" },
    stdio: "inherit",
    timeout: 300_000,
  });
}

try {
  pnpm("dlx", "@tanstack/cli@latest", "create", "example", "--blank", "--deployment", "cloudflare",
    "--intent", "--package-manager", "pnpm", "--no-install", "--no-git", "-y");
  const manifest = JSON.parse(await get("package.json"));
  if (/^allowBuilds:/m.test(await get("pnpm-workspace.yaml"))) delete manifest.pnpm?.onlyBuiltDependencies;
  for (const name of [...stack, ...(withAuth ? auth : [])]) {
    const target = name in manifest.dependencies ? manifest.dependencies : manifest.devDependencies;
    target[name] = "latest";
  }
  if (!withAuth) {
    for (const name of auth) assert(!manifest.dependencies[name] && !manifest.devDependencies[name]);
  }
  await put("package.json", JSON.stringify(manifest, null, 2));
  pnpm("install", "--lockfile-only", "--no-frozen-lockfile", "--strict-peer-dependencies");
  pnpm("install", "--frozen-lockfile", "--strict-peer-dependencies");
  pnpm("exec", "intent", "install", "--map");
  const config = await get("cloudflare.config.ts");
  assert.match(config, /worker:\s*\{/);
  const compatibilityDate = config.match(/compatibilityDate:\s*['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  assert(compatibilityDate && config.includes("nodejs_compat"), "Review the generated Worker compatibility settings");
  await put("cloudflare.config.ts", `import { bindings } from "cf/config";\n` +
    config.replace(/worker:\s*\{/, `worker: { env: { DB: bindings.d1({ id: "${id}", name: "smoke" }) },`));
  pnpm("exec", "cf", "workers", "types");
  await put("worker-env.d.ts", '/// <reference path="./.cloudflare/types/index.d.ts" />\n');

  if (withAuth) {
    await put("auth.ts", `import { betterAuth } from "better-auth/minimal";
      export const auth = betterAuth({baseURL: "http://localhost:3000", emailAndPassword: {enabled: true}});`);
    await put(".env", `BETTER_AUTH_SECRET=${randomUUID()}${randomUUID()}\n`);
    pnpm("exec", "auth", "generate", "--config", "auth.ts", "--adapter", "drizzle",
      "--dialect", "sqlite", "--output", "schema.ts", "--yes");
  } else {
    await put("schema.ts", `import {sqliteTable, text} from "drizzle-orm/sqlite-core";
      export const probe = sqliteTable("probe", {id: text("id").primaryKey()});`);
  }
  await put("drizzle.config.ts", `import {defineConfig} from "drizzle-kit";
    export default defineConfig({dialect:"sqlite",schema:"./schema.ts",out:"./drizzle"});`);
  pnpm("exec", "drizzle-kit", "generate");
  pnpm("exec", "drizzle-kit", "check");
  pnpm("exec", "cf", "d1", "migrations", "apply", id, "--local", "--dir", "drizzle", "--pattern", "drizzle/*.sql");
  pnpm("exec", "cf", "d1", "raw", id, "--local", "--sql", "SELECT COUNT(*) FROM d1_migrations");

  // The generated Start entrypoint is virtual. Isolate the test Worker from the app's Vite build.
  await put("vitest.config.ts", `import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
    import { defineConfig } from "vitest/config";
    export default defineConfig({
      plugins: [cloudflareTest({config:false, remoteBindings:false, miniflare:{
        compatibilityDate:"${compatibilityDate}", compatibilityFlags:["nodejs_compat"], d1Databases:["DB"]
      }})],
      test:{provide:{migrations:await readD1Migrations("./drizzle")}}
    });`);
  const table = withAuth ? "user" : "probe";
  await put("d1.test.ts", `/// <reference types="@cloudflare/vitest-plugin/types" />
    import {applyD1Migrations, type D1Migration} from "cloudflare:test";
    import {env} from "cloudflare:workers";
    import {drizzle} from "drizzle-orm/d1";
    import {expect, inject, test} from "vitest";
    import { ${table} } from "./schema";
    declare module "vitest" { interface ProvidedContext { migrations: D1Migration[] } }
    test("migrated D1 table", async () => {
      await applyD1Migrations(env.DB, inject("migrations"));
      expect(await drizzle(env.DB).select().from(${table})).toEqual([]);
    });`);
  // Reach the table migrated by the CLI through the actual Start server entry.
  await put("src/routes/probe.ts", `import { createFileRoute } from "@tanstack/react-router";
    import type {} from "@tanstack/react-start";
    export const Route = createFileRoute("/probe")({
      server: { handlers: { GET: async () => {
        const {env} = await import("cloudflare:workers");
        const row = await env.DB.prepare('SELECT COUNT(*) AS total FROM "${table}"').first();
        return Response.json(row);
      }}}
    });`);
  const shell = await get("src/routes/__root.tsx");
  assert(shell.includes("{children}"), "Check the latest blank shell");
  await put("src/routes/__root.tsx", `import "@mantine/core/styles.css";
    import "@mantine/dates/styles.css";
    import "@mantine/notifications/styles.css";
    import { MantineProvider } from "@mantine/core";
    import { Notifications } from "@mantine/notifications";
    ` + shell.replace("{children}", "<MantineProvider><Notifications />{children}</MantineProvider>"));
  pnpm("exec", "tsr", "generate");
  pnpm("exec", "oxfmt", "--write", "src");
  pnpm("exec", "oxfmt", "--check", "src");
  pnpm("exec", "oxlint", "--type-aware", "--deny-warnings", "src/routes", "d1.test.ts");
  pnpm("exec", "tsc", "--noEmit");
  pnpm("exec", "vitest", "run");
  pnpm("run", "build");

  // Keep the dev server in one bounded child process. No detached server or fixed port.
  await put("http.mjs", `import assert from "node:assert/strict";
    import { createServer } from "vite";
    const server = await createServer({server:{host:"localhost",port:0}});
    try {
      await server.listen();
      const base = server.resolvedUrls.local[0];
      const response = await fetch(base);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /<main[ >]/);
      const probe = await fetch(new URL("/probe", base));
      assert.equal(probe.status, 200);
      assert.deepEqual(await probe.json(), {total:0});
      const explorer = await fetch(new URL("/cdn-cgi/local/explorer/api/d1/database", base));
      assert.equal(explorer.status, 200);
      assert((await explorer.json()).result.some(db => db.uuid === "${id}"));
    } finally {
      await server.close();
    }`);
  pnpm("exec", "node", "http.mjs");
  console.log("Scaffold verified", variant);
} finally {
  await rm(root, { recursive: true, force: true, maxRetries: 5 });
}
