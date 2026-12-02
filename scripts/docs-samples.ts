// Runs every code sample in the developer docs, in page order, and compares what each prints with the output
// block under it: node scripts/docs-samples.ts [page ...] [--os-only]
// Fence meta: test runs a sh block, or writes a block with a title to that file; output is the expected standard
// output of the test block above it; os=linux or os=macos limits a block to 1 system; exit=N expects that status;
// norun="why" and generated mark blocks that are not run. --os-only runs only blocks marked for this system.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

export const DOCS_DIR = "src/content/docs/docs";
export const RUN_DIR = resolve(".docs-run");

export interface Block {
  lang: string;
  meta: Record<string, string>;
  code: string;
  line: number;
}

export interface DocPage {
  file: string;
  slug: string;
  fixtures: string[];
  blocks: Block[];
}

/** Fence meta such as `test os=linux title="src/main.rs"` as a map; bare words map to "". */
export function parseMeta(meta: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of meta.matchAll(/([\w-]+)(?:=("[^"]*"|\S+))?/g)) out[m[1]!] = (m[2] ?? "").replace(/^"|"$/g, "");
  return out;
}

/** The fenced code blocks and the fixtures list of 1 docs page. */
export function parsePage(file: string, text: string): DocPage {
  const lines = text.split("\n");
  const fixtures: string[] = [];
  let i = 0;
  if (lines[0] === "---") {
    for (i = 1; i < lines.length && lines[i] !== "---"; i++) {
      if (/^fixtures:/.test(lines[i]!)) {
        for (let j = i + 1; j < lines.length && /^\s+- /.test(lines[j]!); j++) fixtures.push(lines[j]!.replace(/^\s+- /, "").trim());
      }
    }
    i++;
  }
  const blocks: Block[] = [];
  for (; i < lines.length; i++) {
    const open = lines[i]!.match(/^(`{3,}|~{3,})([\w-]*)\s*(.*)$/);
    if (!open) continue;
    const fence = open[1]!;
    const body: string[] = [];
    const line = i + 1;
    for (i++; i < lines.length && !lines[i]!.startsWith(fence); i++) body.push(lines[i]!);
    blocks.push({ lang: open[2]!, meta: parseMeta(open[3]!), code: body.join("\n"), line });
  }
  const slug = relative(DOCS_DIR, file).replace(/\.mdx?$/, "").split(sep).join("/");
  return { file, slug, fixtures, blocks };
}

/** Trailing spaces on each line and trailing blank lines do not count. */
export function normalizeOutput(text: string): string {
  return text
    .split("\n")
    .map((l) => l.replace(/\s+$/, ""))
    .join("\n")
    .replace(/\n+$/, "");
}

const SHELLS = new Set(["sh", "bash", "shell"]);
const SYSTEMS: Record<string, string> = { linux: "linux", macos: "darwin" };

/** Problems with how a page marks its blocks, before anything runs. */
export function markingProblems(page: DocPage): string[] {
  const problems: string[] = [];
  page.blocks.forEach((b, n) => {
    const where = `${page.file}:${b.line}`;
    const marks = ["test", "output", "norun", "generated"].filter((k) => k in b.meta);
    if (marks.length !== 1) problems.push(`${where}: a code block needs exactly 1 of test, output, norun="why" or generated`);
    if ("test" in b.meta && !SHELLS.has(b.lang) && !b.meta.title) problems.push(`${where}: a test block in ${b.lang || "no language"} needs a title, the file to write it to`);
    if ("output" in b.meta) {
      const prev = page.blocks[n - 1];
      if (!prev || !("test" in prev.meta) || !SHELLS.has(prev.lang)) problems.push(`${where}: an output block must follow a test sh block`);
    }
    if ("norun" in b.meta && !b.meta.norun) problems.push(`${where}: norun needs a reason`);
    if (b.meta.os && !(b.meta.os in SYSTEMS)) problems.push(`${where}: os is linux or macos`);
  });
  return problems;
}

export function docPages(dir = DOCS_DIR): DocPage[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.mdx?$/.test(e.name))
    .map((e) => join(e.parentPath, e.name))
    .sort()
    .map((f) => parsePage(f, readFileSync(f, "utf8")));
}

/** The environment samples run in: tools that samples install go under .docs-run, never into the user's home. */
export function sampleEnv(): NodeJS.ProcessEnv {
  const cargo = join(RUN_DIR, "cargo");
  return {
    ...process.env,
    CARGO_INSTALL_ROOT: cargo,
    CARGO_TARGET_DIR: join(RUN_DIR, "target"),
    PATH: `${join(cargo, "bin")}:${process.env.PATH}`,
    GIT_TERMINAL_PROMPT: "0",
    COLUMNS: "100",
    NO_COLOR: "1",
  };
}

interface Outcome {
  ran: number;
  skipped: string[];
  failures: string[];
}

function runPage(page: DocPage, osOnly: boolean, outcome: Outcome): void {
  const home = join(RUN_DIR, "pages", page.slug);
  rmSync(home, { recursive: true, force: true });
  mkdirSync(home, { recursive: true });
  for (const f of page.fixtures) copyFileSync(f, join(home, basename(f)));
  let cwd = home;
  const env = sampleEnv();
  for (let n = 0; n < page.blocks.length; n++) {
    const b = page.blocks[n]!;
    const where = `${page.file}:${b.line}`;
    if (!("test" in b.meta)) {
      if ("norun" in b.meta) outcome.skipped.push(`${where}: ${b.meta.norun}`);
      continue;
    }
    const expected = page.blocks[n + 1] && "output" in page.blocks[n + 1]!.meta ? page.blocks[n + 1]!.code : null;
    if (b.meta.os ? SYSTEMS[b.meta.os] !== process.platform : osOnly) {
      if (b.meta.os) outcome.skipped.push(`${where}: runs on ${b.meta.os} only`);
      continue;
    }
    if (!SHELLS.has(b.lang)) {
      const target = resolve(cwd, b.meta.title!);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, `${b.code}\n`);
      outcome.ran++;
      continue;
    }
    console.log(`${where}\n${b.code.replace(/^/gm, "  $ ")}`);
    const run = spawnSync("bash", ["-eo", "pipefail", "-c", `${b.code}\npwd >&3`], {
      cwd,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe", "pipe"],
      timeout: 20 * 60 * 1000,
      maxBuffer: 256 * 1024 * 1024,
    });
    outcome.ran++;
    const stdout = run.stdout ?? "";
    const status = run.status ?? -1;
    const want = Number(b.meta.exit ?? 0);
    const fail = (what: string) => {
      outcome.failures.push(`${where}: ${what}`);
      console.error(`FAIL ${where}: ${what}\n--- stdout\n${stdout}\n--- stderr\n${run.stderr ?? ""}`);
    };
    if (run.error) return fail(String(run.error));
    if (status !== want) return fail(`exit status ${status}, expected ${want}`);
    if (expected !== null && normalizeOutput(stdout) !== normalizeOutput(expected)) {
      return fail(`output differs from the page\n--- page\n${normalizeOutput(expected)}\n--- actual\n${normalizeOutput(stdout)}`);
    }
    const next = (run.output?.[3] ?? "").trim().split("\n").pop();
    if (next) cwd = next;
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const osOnly = args.includes("--os-only");
  const only = args.filter((a) => !a.startsWith("--"));
  const pages = docPages().filter((p) => !only.length || only.includes(p.slug));
  if (only.length && pages.length !== only.length) {
    console.error(`No docs page for some of: ${only.join(", ")}`);
    process.exit(2);
  }
  const marking = pages.flatMap(markingProblems);
  if (marking.length) {
    console.error(marking.join("\n"));
    process.exit(1);
  }
  const outcome: Outcome = { ran: 0, skipped: [], failures: [] };
  for (const page of pages) runPage(page, osOnly, outcome);
  if (outcome.skipped.length) console.log(`\nNot run here:\n${outcome.skipped.map((s) => `  ${s}`).join("\n")}`);
  if (outcome.failures.length) {
    console.error(`\n${outcome.failures.length} sample(s) failed:\n${outcome.failures.join("\n")}`);
    process.exit(1);
  }
  console.log(`\nDocs samples: ${outcome.ran} blocks on ${pages.length} pages ran and match.`);
}
