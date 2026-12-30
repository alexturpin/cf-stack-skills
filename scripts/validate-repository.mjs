import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const root = new URL("../", import.meta.url);
const pluginRoot = new URL("../plugins/cf-stack/", import.meta.url);
const skillsRoot = new URL("../plugins/cf-stack/skills/", import.meta.url);
const expectedSkills = [
  "build-cf-forms",
  "build-cf-routes",
  "build-cf-ui",
  "choose-cf-infrastructure",
  "create-cf-app",
  "deploy-cf-app",
  "improve-cf-skills",
  "instrument-cf-observability",
  "integrate-cf-auth",
  "localize-cf-app",
  "maintain-cf-tooling",
  "manage-cf-data",
  "migrate-cf-project",
  "setup-cf-workspace",
  "update-cf-skills",
];

const failures = [];
const fail = (message) => failures.push(message);
const readJson = async (url) => JSON.parse(await readFile(url, "utf8"));

const plugin = await readJson(new URL(".codex-plugin/plugin.json", pluginRoot));
if (plugin.name !== "cf-stack") fail("plugin name must be cf-stack");
if (!/^0\.1\.0(?:\+codex\.[0-9A-Za-z.-]+)?$/.test(plugin.version)) {
  fail("plugin version must use the 0.1.0 base and at most one Codex cachebuster");
}
if (plugin.skills !== "./skills/") fail("plugin skills path must be ./skills/");
if (!plugin.author?.name || !plugin.interface?.displayName) fail("plugin publisher metadata is incomplete");

const marketplace = await readJson(new URL(".agents/plugins/marketplace.json", root));
const entry = marketplace.plugins?.find((item) => item.name === "cf-stack");
if (!entry) fail("marketplace is missing cf-stack");
if (entry?.source?.path !== "./plugins/cf-stack") fail("marketplace source must be ./plugins/cf-stack");
if (!entry?.policy?.installation || !entry?.policy?.authentication || !entry?.category) {
  fail("marketplace entry is missing policy or category metadata");
}

// Claude Code packaging: same plugin directory and skills, separate manifests.
const claudePlugin = await readJson(new URL(".claude-plugin/plugin.json", pluginRoot));
if (claudePlugin.name !== "cf-stack") fail("Claude plugin name must be cf-stack");
if ("version" in claudePlugin) {
  fail("Claude plugin must omit version so installs track commits to plugins/cf-stack");
}
if (!claudePlugin.description || !claudePlugin.author?.name) fail("Claude plugin metadata is incomplete");
const claudeMarketplace = await readJson(new URL(".claude-plugin/marketplace.json", root));
if (claudeMarketplace.name !== marketplace.name) fail("Claude and Codex marketplace names must match");
if (!claudeMarketplace.owner?.name) fail("Claude marketplace is missing owner.name");
const claudeEntry = claudeMarketplace.plugins?.find((item) => item.name === "cf-stack");
if (claudeEntry?.source !== "./plugins/cf-stack") fail("Claude marketplace source must be ./plugins/cf-stack");
if (claudeEntry && "version" in claudeEntry) fail("Claude marketplace entry must omit version");

const triggerEvals = await readJson(new URL("evals/skill-triggers.json", root));
for (const name of expectedSkills) {
  const cases = triggerEvals[name];
  if (!cases || cases.positive?.length < 2 || cases.negative?.length < 1) {
    fail(`${name} needs at least two positive and one negative trigger eval`);
  }
}

const createSkill = await readFile(new URL("create-cf-app/SKILL.md", skillsRoot), "utf8");
const projectContract = await readFile(new URL("create-cf-app/references/project-contract.md", skillsRoot), "utf8");
const projectAudit = await readFile(new URL("create-cf-app/scripts/audit-cf-project.mjs", skillsRoot), "utf8");
for (const phrase of ["Developer", "Guided builder", "Never infer technical ability"]) {
  if (!createSkill.includes(phrase)) fail(`create-cf-app must define collaboration choice: ${phrase}`);
}
for (const phrase of [
  "--skill workers-best-practices cf-cli",
  "--skill better-auth-security-best-practices",
  "skills-lock.json",
]) {
  if (!createSkill.includes(phrase)) fail(`create-cf-app is missing curated skill policy: ${phrase}`);
}
if (createSkill.includes("--all")) fail("create-cf-app must not install every upstream skill");
for (const phrase of [
  "## Collaboration style",
  "The primary user prefers guided product development.",
  "When a message begins with `ENGINE ROOM:`",
  "Apply this override to that message only",
  "Automatically commit and push completed, verified work as a backup",
]) {
  if (!projectContract.includes(phrase)) fail(`project contract is missing guided behavior: ${phrase}`);
}
for (const flag of ["--guided", "--developer"]) {
  if (!projectAudit.includes(flag)) fail(`project audit must support ${flag}`);
}

// Enforce portable skill sources even when contributors use different shells.
for (const path of await readdir(skillsRoot, { recursive: true })) {
  if (!/\.(md|yaml|mjs)$/.test(path)) continue;
  const source = await readFile(new URL(path.replaceAll("\\", "/"), skillsRoot), "utf8");
  if (source.includes("\r") || source.startsWith("\uFEFF")) fail(path + " must use LF and UTF-8 without BOM");
  if (/\b[A-Za-z]:[\\/](?!\/)/.test(source)) fail(path + " contains a machine-specific drive path");
}

const foundSkills = (await readdir(skillsRoot, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
if (JSON.stringify(foundSkills) !== JSON.stringify(expectedSkills)) {
  fail(`expected skills ${expectedSkills.join(", ")}; found ${foundSkills.join(", ")}`);
}

for (const name of expectedSkills) {
  const skillDir = new URL(`${name}/`, skillsRoot);
  const markdown = await readFile(new URL("SKILL.md", skillDir), "utf8");
  const yaml = await readFile(new URL("agents/openai.yaml", skillDir), "utf8");
  const lines = markdown.split(/\r?\n/).length;
  if (lines > 500) fail(`${name}/SKILL.md has ${lines} lines; maximum is 500`);
  if (!markdown.startsWith(`---\nname: ${name}\n`)) fail(`${name} has invalid frontmatter name`);
  if (!/^description: .+/m.test(markdown)) fail(`${name} has no description`);
  if (markdown.includes("[TODO:")) fail(`${name} contains a TODO placeholder`);
  if (!yaml.includes(`$${name}`)) fail(`${name}/agents/openai.yaml default prompt must mention $${name}`);
}

for (const legacyPath of [".opencode", join(".github", "skills")]) {
  try {
    await readdir(new URL(`../${legacyPath}/`, import.meta.url));
    fail(`legacy path must not exist: ${legacyPath}`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

if (failures.length) {
  console.error(failures.map((message) => `- ${message}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Validated cf-stack plugin and ${expectedSkills.length} skills.`);
}
