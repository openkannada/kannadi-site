// Writes the reference pages of the developer docs from the tools themselves, after scripts/docs-samples.ts has
// installed and cloned them under .docs-run: node scripts/docs-reference.ts [--check]
// --check writes nothing and fails when a committed page differs from what the tools print now.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { DOCS_DIR, RUN_DIR, sampleEnv } from "./docs-samples.ts";

const env = sampleEnv();
const run = (cmd: string, args: string[], cwd?: string) =>
  execFileSync(cmd, args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).replace(/\s+$/, "");
const clone = (page: string, repo: string) => join(RUN_DIR, "pages", page, repo);

/** A page of help texts, 1 section per command. */
function helpPage(title: string, description: string, intro: string, sections: [string, string][]): string {
  const body = sections.map(([heading, text]) => `## ${heading}\n\n\`\`\`text generated\n${text}\n\`\`\``).join("\n\n");
  return `---\ntitle: ${title}\ndescription: ${description}\nsidebar:\n  label: Command reference\n  order: 9\n---\n\n${intro}\n\n${body}\n`;
}

function kannadiPage(): string {
  const version = run("kannadi", ["--version"]);
  const commands = ["to-unicode", "to-nudi", "normalize", "type", "completions", "manpages"];
  return helpPage(
    "kannadi command reference",
    "Every command and option of the kannadi command-line tool, generated from its own help text.",
    `Generated from the help text of \`${version}\`, as \`cargo install --locked kannadi-cli\` installs it. The [command line page](/docs/kannadi/) shows each command at work.`,
    [["kannadi", run("kannadi", ["--help"])], ...commands.map((c): [string, string] => [`kannadi ${c}`, run("kannadi", [c, "--help"])])],
  );
}

function kspellPage(): string {
  const dir = clone("kannada-spell/index", "kannada-spell");
  const commit = run("git", ["rev-parse", "--short", "HEAD"], dir);
  const commands = ["analyze", "stem", "paradigm", "phonetic"];
  return helpPage(
    "kspell command reference",
    "The options of kspell, the command that analyzes, stems and matches Kannada words, generated from its own help text.",
    `Generated from the help text of \`kspell\` at kannada-spell commit ${commit}. The commands not shown here build and measure the dictionary; [docs/building.md](https://github.com/openkannada/kannada-spell/blob/main/docs/building.md) covers them.`,
    [["kspell", run("kspell", ["--help"])], ...commands.map((c): [string, string] => [`kspell ${c}`, run("kspell", [c, "--help"])])],
  );
}

function kbenchPage(): string {
  const dir = clone("kannada-llm-bench/index", "kannada-llm-bench");
  const commit = run("git", ["rev-parse", "--short", "HEAD"], dir);
  const kbench = (args: string[]) => run("uv", ["run", "--quiet", "kbench", ...args], dir);
  const commands = ["token-tax", "token-tax-chart", "suite-build", "suite-shortcuts", "run", "report"];
  return helpPage(
    "kbench command reference",
    "Every command and option of kbench, the kannada-llm-bench command, generated from its own help text.",
    `Generated from the help text of \`kbench\` at kannada-llm-bench commit ${commit}.`,
    [["kbench", kbench(["--help"])], ...commands.map((c): [string, string] => [`kbench ${c}`, kbench([c, "--help"])])],
  );
}

function legacyPage(): string {
  const dir = clone("legacy-encodings/index", "legacy-encodings");
  const commit = run("git", ["rev-parse", "--short", "HEAD"], dir);
  const [rows, api, fields] = run("python3", [join(process.cwd(), "scripts/docs-reference-legacy.py")], dir).split(/\n?@@/);
  return `---
title: legacy-encodings reference
description: The 5 legacy Kannada font layouts with their fonts and table sizes, and the functions of the Python reference reader, generated from the repository.
sidebar:
  label: Reference
  order: 9
---

Generated from legacy-encodings commit ${commit}: the layouts from \`tables/layouts.json\` and \`tables/json\`, and the functions from \`reference/kle.py\`. The [specification](https://github.com/openkannada/legacy-encodings/blob/main/spec/kle.md) defines every field and step.

## Layouts

| Id | Name | Aliases | Fonts | Entries | From kannadi |
|---|---|---|---|---|---|
${rows!.trim()}

## Reference reader

\`reference/kle.py\` needs only the Python standard library. Codes are integers from 0 to 255, the Windows-1252 bytes of the text.

${api!.trim()}

\`kle.read\` returns a \`Result\` with ${fields!.trim()}, and \`Result.clean\` is true when the text has no unknown codes and no malformed syllables.
`;
}

const PAGES: [string, () => string][] = [
  ["kannadi/cli-reference.md", kannadiPage],
  ["kannada-spell/cli-reference.md", kspellPage],
  ["kannada-llm-bench/cli-reference.md", kbenchPage],
  ["legacy-encodings/reference.md", legacyPage],
];

const check = process.argv.includes("--check");
const stale: string[] = [];
for (const [path, make] of PAGES) {
  const file = join(DOCS_DIR, path);
  const text = make();
  if (!check) writeFileSync(file, text);
  else if (readFileSync(file, "utf8") !== text) stale.push(file);
}
if (stale.length) {
  console.error(`These pages no longer match the tools; run node scripts/docs-reference.ts and commit them:\n${stale.join("\n")}`);
  process.exit(1);
}
console.log(check ? `Docs reference: ${PAGES.length} pages match the tools.` : `Docs reference: wrote ${PAGES.length} pages.`);
