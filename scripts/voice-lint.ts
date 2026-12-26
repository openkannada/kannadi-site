// Checks the words visitors and agents read on the built site against the
// writing rules: node scripts/voice-lint.ts [dist]
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { parseHTML } from "linkedom";

import { voiceProblems } from "./voice-rules.ts";

const dist = process.argv[2] ?? "dist";
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && /\.(html|md|txt)$/.test(e.name) && e.name !== "OFL.txt")
  .map((e) => join(e.parentPath, e.name));
// Messages the editor shows at run time, and the dictionaries they come from, are not all in the built pages.
const runtime = ["src/editor", "src/i18n"].flatMap((dir) => readdirSync(dir).filter((n) => n.endsWith(".ts")).map((n) => join(dir, n)));

function visibleText(path: string): string {
  const raw = readFileSync(path, "utf8");
  if (path.endsWith(".ts")) {
    const strings = raw.replace(/^\s*(\/\/|\*|\/\*).*$/gm, "").match(/"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? [];
    return strings.filter((s) => / [a-z]/.test(s)).join("\n");
  }
  // A link's target is an address, not prose; markdown and llms.txt keep only the link text.
  if (!path.endsWith(".html")) return raw.replace(/\]\([^)\s]*\)/g, "]").replace(/https?:\/\/\S+/g, "");
  const { document } = parseHTML(raw);
  // Text marked data-voice-skip is sample text in a legacy font's glyph codes, not prose.
  for (const el of document.querySelectorAll("script, style, kbd, code, [data-voice-skip]")) el.remove();
  const attrs = [...document.querySelectorAll("[title], [aria-label], [placeholder], meta[name='description']")]
    .flatMap((el) => ["title", "aria-label", "placeholder", "content"].map((a) => el.getAttribute(a) ?? ""));
  return [document.body?.textContent ?? "", document.title, ...attrs].join("\n");
}

const problems: string[] = [];
for (const file of [...files, ...runtime]) {
  for (const p of voiceProblems(visibleText(file))) problems.push(`${file}:${p.line}: ${p.rule}: "${p.match}" in "${p.text}"`);
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Voice lint: ${files.length} built files and ${runtime.length} editor and dictionary modules read clean.`);
