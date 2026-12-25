// Copy and share on a library text's page. The WhatsApp link is built here from the page's own address,
// so it works on a branch Preview too; without script the link built at build time stays.

/** The text as it reads on the page: stanzas apart by a blank line, a verse's number after it. */
export function poemText(poem: HTMLElement): string {
  const blocks = [...poem.querySelectorAll<HTMLElement>(":scope > p, .verses li")].map((el) => {
    const lines = [...el.querySelectorAll("p")].concat(el.matches("p") ? [el as HTMLParagraphElement] : []);
    const text = lines.map((p) => p.innerText.trim()).join("\n");
    const n = el.querySelector(".verse-n")?.textContent;
    return n ? `${text} ${n}` : text;
  });
  return blocks.filter(Boolean).join("\n\n");
}

function wire(bar: HTMLElement): void {
  const poem = document.querySelector<HTMLElement>("[data-poem]");
  if (!poem) return;
  const status = bar.querySelector<HTMLElement>("[data-status]");
  const say = (msg: string) => {
    if (status) status.textContent = msg;
  };
  const url = location.origin + location.pathname;
  const title = document.querySelector("h1")?.textContent?.trim() ?? document.title;
  // The page sets what a link shares: long texts are clipped, and a sandhi shares its name.
  const shared = () => bar.dataset.text ?? poemText(poem);
  const whatsapp = bar.querySelector<HTMLAnchorElement>("[data-whatsapp]");
  if (whatsapp) whatsapp.href = `https://wa.me/?text=${encodeURIComponent(`${shared()}\n\n${url}`)}`;
  bar.querySelector("[data-copy]")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${poemText(poem)}\n\n${url}`);
      say("Copied");
    } catch {
      say("Select the text to copy it");
    }
  });
  const native = bar.querySelector<HTMLButtonElement>("[data-native]");
  if (native && typeof navigator.share === "function") {
    native.hidden = false;
    native.addEventListener("click", () => navigator.share({ title, text: shared(), url }).catch(() => {}));
  }
}

for (const bar of document.querySelectorAll<HTMLElement>("[data-share]")) wire(bar);
