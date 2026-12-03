// The browser side of /review/: sign in with an invite code, then answer 1 item at a time.
// All text from the server is set with textContent, never as HTML.
import type { BatchProgress, ItemOut } from "./store.ts";

type Kind = ItemOut["kind"];
type Verdict = "accept" | "fix" | "unsure";
interface Copy {
  kinds: Record<Kind, { ask: string; source: string; output: string; link: string }>;
  verdicts: Record<Verdict, { en: string; kn: string }>;
  done: string;
  left: string;
  allDone: string;
  saved: string;
  failed: string;
  wrong: string;
  checking: string;
  checkAgain: string;
  checkFailed: string;
  slow: string;
  empty: string;
  signedInAs: string;
  switchAsk: string;
  correction: string;
  unsureNote: string;
  correctionHint: string;
}

interface Turnstile {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}

const API = "/api/review/";
const BATCH_KEY = "openkannada.review.batch";
/** The invite code in a link, after #invite= so it never reaches a server log or a Referer header. */
export const inviteFrom = (hash: string) => /^#invite=([A-Za-z0-9-]{8,40})$/.exec(hash)?.[1] ?? null;

async function api(path: string, init?: { method?: string; body?: unknown }) {
  const res = await fetch(API + path, {
    method: init?.method ?? "GET",
    headers: init?.body === undefined ? {} : { "content-type": "application/json" },
    body: init?.body === undefined ? null : JSON.stringify(init.body),
    credentials: "same-origin",
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

let turnstileScript: Promise<Turnstile> | null = null;
function loadTurnstile(): Promise<Turnstile> {
  turnstileScript ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve((globalThis as unknown as { turnstile: Turnstile }).turnstile);
    s.onerror = (e) => {
      turnstileScript = null;
      s.remove();
      reject(e);
    };
    document.head.append(s);
  });
  return turnstileScript;
}

/** How long a person has to finish a Turnstile check that asks them to act. */
const CHECK_WAIT_MS = 120_000;

/** A fresh Turnstile token from a widget drawn in `el`; it shows only if Turnstile needs the person to act.
 *  It fails on an error, an expired or timed-out widget, or after CHECK_WAIT_MS, and always removes the widget. */
async function token(siteKey: string, el: HTMLElement): Promise<string> {
  const t = await loadTurnstile();
  el.replaceChildren();
  return new Promise((resolve, reject) => {
    let id = "";
    let timer = 0;
    const finish = (ok: boolean, tok = "") => {
      clearTimeout(timer);
      setTimeout(() => {
        if (id) t.remove(id);
        el.replaceChildren();
      }, 0);
      if (ok) resolve(tok);
      else reject(new Error("turnstile"));
    };
    timer = setTimeout(() => finish(false), CHECK_WAIT_MS) as unknown as number;
    id = t.render(el, {
      sitekey: siteKey,
      appearance: "interaction-only",
      callback: (tok: string) => finish(true, tok),
      "error-callback": () => finish(false),
      "expired-callback": () => finish(false),
      "timeout-callback": () => finish(false),
    });
  });
}

export async function start(root: HTMLElement): Promise<void> {
  const copy = JSON.parse(root.dataset.copy ?? "{}") as Copy;
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const closed = $("rv-closed");
  const signin = $<HTMLFormElement>("rv-signin");
  const work = $("rv-work");
  const batchSelect = $<HTMLSelectElement>("rv-batch");
  const card = $("rv-card");
  const fix = $<HTMLFormElement>("rv-fix");
  const fixText = $<HTMLTextAreaElement>("rv-fix-text");
  const status = $("rv-status");
  const back = $<HTMLButtonElement>("rv-back");
  const answers = [...root.querySelectorAll<HTMLButtonElement>(".rv-answer")];

  const config = await api("config");
  if (config.status !== 200) {
    closed.hidden = false;
    return;
  }
  const siteKey = String(config.data.siteKey ?? "");
  let batches: BatchProgress[] = [];
  let item: ItemOut | null = null;
  let pending: Verdict | null = null;
  const visited: number[] = [];
  let busy = false;

  const say = (text: string) => (status.textContent = text);

  function showProgress() {
    const current = batches.find((b) => b.id === batchSelect.value);
    $("rv-progress").textContent = current ? `${current.mine} of ${current.total} ${copy.done}, ${current.untouched} ${copy.left}.` : "";
    for (const opt of batchSelect.options) {
      const b = batches.find((x) => x.id === opt.value);
      if (b) opt.textContent = `${b.name} (${b.mine} of ${b.total})`;
    }
  }

  async function refreshProgress() {
    const me = await api("me");
    if (me.status === 401) return showSignin();
    $("rv-who").textContent = `${copy.signedInAs} ${String(me.data.label ?? "")}`;
    batches = (me.data.batches as BatchProgress[]) ?? [];
    showProgress();
  }

  function render(next: ItemOut | null) {
    item = next;
    pending = null;
    fix.hidden = true;
    $("rv-done").hidden = !!next;
    card.hidden = !next;
    if (!next) return;
    const k = copy.kinds[next.kind];
    $("rv-ask").textContent = k.ask;
    const q = $("rv-question");
    q.hidden = !next.question;
    q.querySelector("span")!.textContent = next.question;
    $("rv-source-label").textContent = k.source;
    $("rv-output-label").textContent = k.output;
    const zoom = $<HTMLButtonElement>("rv-source-zoom");
    const img = $<HTMLImageElement>("rv-source-img");
    zoom.hidden = !next.source.image;
    $("rv-zoom-hint").hidden = !next.source.image;
    zoom.setAttribute("aria-pressed", "false");
    if (next.source.image) {
      // The sideways-scroll hint shows only for a line wider than the screen.
      img.onload = () => ($("rv-zoom-hint").hidden = zoom.scrollWidth <= zoom.clientWidth);
      img.src = next.source.image;
      img.alt = k.source;
    }
    const srcText = $("rv-source-text");
    srcText.textContent = next.source.text;
    srcText.lang = next.source.lang;
    srcText.hidden = !next.source.text;
    $("rv-no-picture").hidden = !(next.kind === "converter" && !next.source.image);
    const link = $<HTMLAnchorElement>("rv-source-link");
    link.hidden = !next.source.link;
    link.textContent = k.link;
    if (next.source.link) link.href = next.source.link;
    const outImg = $<HTMLImageElement>("rv-output-img");
    outImg.hidden = !next.output.image;
    if (next.output.image) {
      outImg.src = next.output.image;
      outImg.alt = k.output;
    }
    const out = $("rv-output-text");
    out.textContent = next.output.text;
    out.hidden = !next.output.text;
    const extras = $("rv-extras");
    extras.replaceChildren(
      ...next.extras.flatMap((e) => {
        const dt = document.createElement("dt");
        dt.textContent = e.label;
        const dd = document.createElement("dd");
        dd.textContent = e.text;
        dd.lang = "kn";
        return [dt, dd];
      }),
    );
    for (const b of answers) b.setAttribute("aria-pressed", String(next.answer?.verdict === b.dataset.verdict));
    back.disabled = visited.length === 0;
    card.scrollIntoView({ block: "nearest" });
  }

  async function loadNext() {
    localStorage.setItem(BATCH_KEY, batchSelect.value);
    const r = await api(`next?batch=${encodeURIComponent(batchSelect.value)}`);
    if (r.status === 401) return showSignin();
    render((r.data.item as ItemOut | null) ?? null);
  }

  async function recheck(): Promise<boolean> {
    say(copy.checkAgain);
    try {
      const tok = await token(siteKey, $("rv-recheck"));
      return (await api("session", { method: "POST", body: { turnstile: tok } })).status === 200;
    } catch {
      return false;
    }
  }

  async function answer(verdict: Verdict, correction = "") {
    if (!item || busy) return;
    busy = true;
    const answered = item;
    try {
      let r = await api("answer", { method: "POST", body: { item: answered.id, verdict, correction } });
      if (r.status === 401 && r.data.error === "check") {
        if (!(await recheck())) return say(copy.checkFailed);
        r = await api("answer", { method: "POST", body: { item: answered.id, verdict, correction } });
      }
      if (r.status === 401 && r.data.error === "signin") return showSignin();
      if (r.status === 429) return say(copy.slow);
      if (r.status !== 200) return say(copy.failed);
      say(copy.saved);
      if (visited.at(-1) !== answered.id) visited.push(answered.id);
      if (!answered.answer) {
        const b = batches.find((x) => x.id === answered.batch);
        if (b) b.mine++;
      }
      await loadNext();
      void refreshProgress();
    } catch {
      say(copy.failed);
    } finally {
      busy = false;
    }
  }

  function openForm(verdict: "fix" | "unsure") {
    if (!item) return;
    pending = verdict;
    for (const b of answers) b.setAttribute("aria-pressed", String(b.dataset.verdict === verdict));
    $("rv-fix-label").textContent = verdict === "fix" ? copy.correction : copy.unsureNote;
    $("rv-fix-hint").textContent = verdict === "fix" ? copy.correctionHint : "";
    const earlier = item.answer?.verdict === verdict ? item.answer.correction : "";
    fixText.value = earlier || (verdict === "fix" ? item.output.text : "");
    fixText.lang = verdict === "fix" && item.kind !== "llm" ? "kn" : "";
    fix.hidden = false;
    fixText.focus();
  }

  async function goBack() {
    if (busy) return;
    const id = visited.pop();
    if (id === undefined) return;
    busy = true;
    try {
      const r = await api(`item/${id}`);
      if (r.status === 200) render(r.data.item as ItemOut);
    } finally {
      busy = false;
      back.disabled = visited.length === 0;
    }
  }

  function showSignin() {
    work.hidden = true;
    $("rv-switch").hidden = true;
    signin.hidden = false;
  }

  async function showWork() {
    signin.hidden = true;
    $("rv-switch").hidden = true;
    work.hidden = false;
    await refreshProgress();
    batchSelect.replaceChildren(
      ...batches.map((b) => {
        const o = document.createElement("option");
        o.value = b.id;
        return o;
      }),
    );
    if (!batches.length) {
      card.hidden = true;
      $("rv-done").textContent = copy.empty;
      $("rv-done").hidden = false;
      return;
    }
    const saved = localStorage.getItem(BATCH_KEY);
    const firstOpen = batches.find((b) => b.mine < b.total)?.id;
    batchSelect.value = batches.some((b) => b.id === saved) ? saved! : (firstOpen ?? batches[0]?.id ?? "");
    showProgress();
    await loadNext();
  }

  // Sign-in: the code from the link, or typed; a Turnstile check each time.
  const codeInput = signin.querySelector<HTMLInputElement>("input[name=code]")!;
  const signinStatus = signin.querySelector<HTMLElement>(".rv-status")!;
  const fromLink = inviteFrom(location.hash);
  if (fromLink) history.replaceState(null, "", location.pathname);

  /** Signs in with a link's code, but asks first when this device is already signed in, maybe as someone else. */
  let linkCode = "";
  async function useLink(code: string) {
    const me = await api("me");
    if (me.status !== 200) return signInWith(code);
    linkCode = code;
    work.hidden = true;
    signin.hidden = true;
    $("rv-switch-text").textContent = copy.switchAsk.replace("{label}", String(me.data.label ?? ""));
    $("rv-switch").hidden = false;
    $("rv-switch").scrollIntoView({ block: "nearest" });
  }
  /** Set while a link's code is replacing a session, so a code that fails goes back to that session. */
  let switching = false;
  function signInWith(code: string) {
    codeInput.value = code;
    showSignin();
    signin.requestSubmit();
  }
  $("rv-switch-yes").addEventListener("click", () => {
    switching = true;
    signInWith(linkCode);
  });
  $("rv-switch-no").addEventListener("click", () => void showWork());
  signin.addEventListener("submit", async (e) => {
    e.preventDefault();
    signinStatus.textContent = copy.checking;
    const wasSwitching = switching;
    switching = false;
    try {
      const tok = await token(siteKey, $("rv-signin-check"));
      const r = await api("session", { method: "POST", body: { code: codeInput.value, turnstile: tok } });
      if (r.status !== 200) {
        signinStatus.textContent = copy.wrong;
        // The session the link was to replace still works, so go back to it.
        if (wasSwitching && (await api("me")).status === 200) {
          await showWork();
          say(copy.wrong);
        }
        return;
      }
      signinStatus.textContent = "";
      await showWork();
    } catch {
      signinStatus.textContent = copy.failed;
    }
  });

  for (const b of answers) {
    b.addEventListener("click", () => {
      const v = b.dataset.verdict as Verdict;
      if (v === "accept") void answer("accept");
      else openForm(v);
    });
  }
  fix.addEventListener("submit", (e) => {
    e.preventDefault();
    if (pending) void answer(pending, fixText.value);
  });
  fixText.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) fix.requestSubmit();
  });
  $("rv-fix-cancel").addEventListener("click", () => render(item));
  back.addEventListener("click", () => void goBack());
  batchSelect.addEventListener("change", async () => {
    if (busy) return;
    busy = true;
    visited.length = 0;
    say("");
    showProgress();
    try {
      await loadNext();
    } finally {
      busy = false;
    }
  });
  $("rv-source-zoom").addEventListener("click", (e) => {
    const z = e.currentTarget as HTMLElement;
    z.setAttribute("aria-pressed", String(z.getAttribute("aria-pressed") !== "true"));
  });
  $("rv-signout").addEventListener("click", async () => {
    await api("signout", { method: "POST", body: {} });
    showSignin();
  });
  document.addEventListener("keydown", (e) => {
    if (work.hidden || card.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const typing = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    if (e.key === "Escape" && !fix.hidden) return render(item);
    // While the fix form is open, keys belong to it: a stray 1 must not drop the typed fix.
    if (typing || e.repeat || !fix.hidden) return;
    if (e.key === "1") void answer("accept");
    else if (e.key === "2") (e.preventDefault(), openForm("fix"));
    else if (e.key === "3") (e.preventDefault(), openForm("unsure"));
    else if (e.key === "Backspace") void goBack();
  });

  // An invite link opened in a tab already on this page changes only the hash.
  addEventListener("hashchange", () => {
    const code = inviteFrom(location.hash);
    if (!code) return;
    history.replaceState(null, "", location.pathname);
    void useLink(code);
  });

  if (fromLink) await useLink(fromLink);
  else if ((await api("me")).status === 200) await showWork();
  else showSignin();
}
