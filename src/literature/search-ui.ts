// The search box on /literature/: loads the analyzer and the index files it needs, and lists what matches.

import { fetched, gunzipped } from "../editor/download.ts";
import { href } from "../lib/paths.ts";
import { type Results, markRanges, search } from "./search.ts";
import type { Meta } from "./search-index.ts";
import init, { analyze, latinKey, phoneticKey } from "./wasm/kannadi_search_wasm.js";
import wasmUrl from "./wasm/kannadi_search_wasm_bg.wasm.gz?url";

const form = document.querySelector<HTMLFormElement>("[data-search]");
const box = form?.querySelector<HTMLInputElement>("input[name=q]");
const out = document.querySelector<HTMLElement>("[data-results]");
const status = document.querySelector<HTMLElement>("[data-status]");
const say = (msg: string) => {
  if (status) status.textContent = msg;
};

let ready: Promise<void> | undefined;
const load = () => (ready ??= fetched(wasmUrl, "Search").then(gunzipped).then((bytes) => init({ module_or_path: bytes })).then(() => undefined));

const files = new Map<string, Promise<unknown>>();
function file(name: string): Promise<unknown> {
  let got = files.get(name);
  if (!got) {
    // A file missing from a listed index means this page predates a deploy; failing tells the reader to reload.
    got = fetch(href(`/literature/search/${form?.dataset.index}-${name}.json`))
      .then((r) => {
        if (!r.ok) throw new Error(`${name}: ${r.status}`);
        return r.json();
      })
      .catch((e: unknown) => {
        files.delete(name);
        throw e;
      });
    files.set(name, got);
  }
  return got;
}

const analyzer = {
  keys: (text: string) => analyze(text, true).keys,
  sound: (word: string) => phoneticKey(word, "medium"),
  latinSound: (word: string) => latinKey(word, "medium"),
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

/** A heading with the words the query matched in <mark>. */
function marked(text: string, keys: Set<string>): Node[] {
  const { keys: found, offsets } = analyze(text, true);
  const parts: Node[] = [];
  let at = 0;
  for (const [start, end] of markRanges(found, offsets, keys)) {
    parts.push(document.createTextNode(text.slice(at, start)), el("mark", { textContent: text.slice(start, end) }));
    at = end;
  }
  parts.push(document.createTextNode(text.slice(at)));
  return parts;
}

const PAGE = 30;
const texts = (n: number) => (n === 1 ? "1 text" : `${n.toLocaleString("en-US")} texts`);

function show(results: Results, meta: Meta, more: () => void): void {
  if (!out) return;
  const cards = [
    ...results.authors.filter((a) => a.count).map((a) => ({ path: a.path, kn: a.kn, en: `${a.en}, ${texts(a.count)}` })),
    ...results.shelves.filter(() => !results.authors.length).map((s) => ({ path: `/${s.id}/`, kn: s.kn, en: s.en })),
  ];
  const nodes: Node[] = [];
  if (cards.length) {
    nodes.push(el("ul", { className: "found-cards" }, ...cards.map((c) => el("li", {}, el("a", { href: href(c.path) }, el("span", { lang: "kn", textContent: c.kn }), el("span", { textContent: c.en }))))));
  }
  if (results.hits.length) {
    const shelf = (id: string) => meta.shelves.find((s) => id.startsWith(`${s.id}/`))?.en ?? "";
    nodes.push(el("p", { className: "found-count", textContent: texts(results.total) }));
    nodes.push(
      el(
        "ol",
        { className: "found" },
        ...results.hits.map(({ doc: [id, heading, author] }) =>
          el("li", {}, el("a", { href: href(`/${id}/`) }, el("span", { lang: "kn", className: "found-heading" }, ...marked(heading, results.keys)), el("span", { className: "found-meta", textContent: [meta.authors[author]?.en, shelf(id)].filter(Boolean).join(", ") }))),
        ),
      ),
    );
    const left = results.total - results.hits.length;
    if (left > 0) {
      const button = el("button", { type: "button", className: "btn found-more", textContent: `Show ${Math.min(PAGE, left)} more` });
      button.addEventListener("click", more);
      nodes.push(button);
    }
  } else if (!cards.length) {
    nodes.push(el("p", { className: "found-count", textContent: "No texts have these words. Try fewer words, or type the word in Kannada letters." }));
  }
  out.replaceChildren(...nodes);
  say(results.total ? texts(results.total) : cards.length ? `${cards.length} matching ${cards.length === 1 ? "name" : "names"}` : "No texts found");
}

let latest = 0;
/** Searches for `query` and lists `limit` texts; `focusFrom` moves focus to that result after "Show more". */
async function run(query: string, limit = PAGE, focusFrom?: number): Promise<void> {
  const q = query.trim();
  const url = new URL(location.href);
  if (q) url.searchParams.set("q", q);
  else url.searchParams.delete("q");
  history.replaceState(null, "", url);
  if (!q) {
    out?.replaceChildren();
    say("");
    return;
  }
  const mine = ++latest;
  out?.setAttribute("aria-busy", "true");
  try {
    await load();
    const results = await search(q, analyzer, file, limit);
    if (mine !== latest) return;
    show(results, (await file("meta")) as Meta, () => void run(q, limit + PAGE, results.hits.length));
    if (focusFrom !== undefined) out?.querySelectorAll<HTMLAnchorElement>(".found a")[focusFrom]?.focus();
  } catch {
    if (mine === latest) {
      out?.replaceChildren(el("p", { className: "found-count", textContent: "Search could not load. Reload the page to try again." }));
      say("Search could not load");
    }
  } finally {
    if (mine === latest) out?.removeAttribute("aria-busy");
  }
}

if (form && box) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(timer);
    void run(box.value);
  });
  box.addEventListener("focus", () => void load(), { once: true });
  box.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => void run(box.value), 300);
  });
  const q = new URLSearchParams(location.search).get("q");
  if (q) {
    box.value = q;
    void run(q);
  }
}
