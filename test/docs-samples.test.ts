// Tests for how the developer docs mark their code samples: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { docPages, markingProblems, normalizeOutput, parseMeta, parsePage } from "../scripts/docs-samples.ts";
import { withInlineScriptHashes } from "../src/lib/docs-csp.ts";
import { buildsDocs, DOCS } from "../src/content/site.ts";
import { remarkBaseLinks } from "../src/lib/remark-base-links.ts";

const page = (body: string) => parsePage("src/content/docs/docs/x.md", body);

test("fence meta reads bare words, values and quoted values", () => {
  assert.deepEqual(parseMeta('test os=linux title="src/main.rs"'), { test: "", os: "linux", title: "src/main.rs" });
  assert.deepEqual(parseMeta('norun="Windows only"'), { norun: "Windows only" });
});

test("a page gives its fixtures and its blocks in order, with their lines", () => {
  const p = page("---\ntitle: X\nfixtures:\n  - src/assets/docs/page.png\n---\n\n```sh test\necho hi\n```\n\n```text output\nhi\n```\n");
  assert.equal(p.slug, "x");
  assert.deepEqual(p.fixtures, ["src/assets/docs/page.png"]);
  assert.deepEqual(
    p.blocks.map((b) => [b.lang, b.code, b.line]),
    [
      ["sh", "echo hi", 7],
      ["text", "hi", 11],
    ],
  );
});

test("every block must say whether and how it runs", () => {
  assert.deepEqual(markingProblems(page("```sh test\necho hi\n```\n```text output\nhi\n```\n")), []);
  assert.match(markingProblems(page("```sh\necho hi\n```\n"))[0]!, /exactly 1 of test, output/);
  assert.match(markingProblems(page("```text output\nhi\n```\n"))[0]!, /must follow a test sh block/);
  assert.match(markingProblems(page("```rust test\nfn main() {}\n```\n"))[0]!, /needs a title/);
  assert.match(markingProblems(page("```sh test os=windows\necho hi\n```\n"))[0]!, /os is linux or macos/);
  assert.match(markingProblems(page('```sh norun=""\necho hi\n```\n'))[0]!, /norun needs a reason/);
});

test("output compares without trailing spaces or blank lines", () => {
  assert.equal(normalizeOutput("a  \nb\t\n\n\n"), "a\nb");
  assert.notEqual(normalizeOutput("a\n b"), normalizeOutput("a\nb"));
});

test("every docs page marks every code block", () => {
  const pages = docPages();
  assert.ok(pages.length >= 6);
  assert.deepEqual(pages.flatMap(markingProblems), []);
  for (const p of pages) for (const f of p.fixtures) assert.ok(f.startsWith("src/assets/docs/"), `${p.file}: fixture ${f}`);
});

test("a docs page's CSP lists the hash of each inline script it carries, and nothing else changes", () => {
  const page = `<meta http-equiv="content-security-policy" content="default-src 'none'; script-src 'self' 'sha256-a'"><script>alert(1)</script><script src="/x.js"></script><script type="module">x()</script>`;
  const out = withInlineScriptHashes(page);
  assert.match(out, /script-src 'self' 'sha256-a' 'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF\+pI=' 'sha256-[^']+'"/);
  assert.equal(out.replace(/ 'sha256-[^a][^']*'/g, ""), page);
  assert.equal(withInlineScriptHashes(out), out);
});

test("links to /paths in the docs get the site's base path, and other links stay as they are", () => {
  const tree = { type: "root", children: [{ type: "paragraph", children: [
    { type: "link", url: "/docs/kannadi/" }, { type: "link", url: "https://example.org/" }, { type: "link", url: "//cdn.example.org/x" }, { type: "link", url: "#accuracy" },
  ] }, { type: "definition", url: "/editor/" }] };
  remarkBaseLinks("/kannada/")()(tree);
  const urls = JSON.stringify(tree).match(/"url":"[^"]+"/g);
  assert.deepEqual(urls, ['"url":"/kannada/docs/kannadi/"', '"url":"https://example.org/"', '"url":"//cdn.example.org/x"', '"url":"#accuracy"', '"url":"/kannada/editor/"']);
  const root = { type: "link", url: "/docs/" };
  remarkBaseLinks("/")()(root);
  assert.equal(root.url, "/docs/");
});

test("the docs are held: only a drafts build builds them until they are published", () => {
  assert.equal(DOCS.published, false);
  assert.equal(buildsDocs({}), false);
  assert.equal(buildsDocs({ KANNADA_DRAFTS: "1" }), true);
});
