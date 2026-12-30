import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Shared by the dependency probe and both integration jobs.
export const stack = [
  "@cloudflare/vite-plugin", "@cloudflare/vitest-plugin",
  "@mantine/core", "@mantine/dates", "@mantine/hooks", "@mantine/modals", "@mantine/notifications",
  "@tabler/icons-react", "@tanstack/cli", "@tanstack/intent", "@tanstack/react-form",
  "@tanstack/react-query", "@tanstack/react-router", "@tanstack/react-router-ssr-query",
  "@tanstack/react-start", "@tanstack/router-cli", "@types/node", "@types/react",
  "@types/react-dom", "@vitejs/plugin-react", "cf", "dayjs", "drizzle-kit", "drizzle-orm",
  "oxfmt", "oxlint", "oxlint-tsgolint", "react", "react-dom", "typescript", "vite", "vitest", "zod",
];
export const auth = ["@better-auth/drizzle-adapter", "auth", "better-auth"];
const minimums = { "@cloudflare/vite-plugin": 2, "@mantine/core": 9, typescript: 7, cf: 1 };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const directory = await mkdtemp(join(tmpdir(), "cf-latest-stack-"));
  try {
    const dependencies = Object.fromEntries([...stack, ...auth].map((name) => [name, "latest"]));
    await writeFile(join(directory, "package.json"), JSON.stringify({ private: true, dependencies }));
    // npm.cmd needs a shell on Windows. Keep the command and its arguments constant.
    const args = ["install", "--ignore-scripts", "--strict-peer-deps", "--no-audit", "--no-fund"];
    const win = process.platform === "win32";
    execFileSync(win ? "cmd.exe" : "npm", win ? ["/d", "/c", "npm", ...args] : args, {
      cwd: directory, stdio: "inherit", timeout: 300_000,
    });
    const lock = JSON.parse(await readFile(join(directory, "package-lock.json"), "utf8"));
    for (const name of Object.keys(dependencies)) {
      const entry = lock.packages?.[`node_modules/${name}`];
      console.log(`${name}@${entry?.version ?? "unresolved"}`);
      if (!entry?.version || entry.deprecated || parseInt(entry.version, 10) < (minimums[name] ?? 0)) {
        console.error(name, entry?.deprecated || "missing or below supported major");
        process.exitCode = 1;
      }
    }
  } finally {
    await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  }
}
