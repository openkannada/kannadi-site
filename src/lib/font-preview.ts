// The live preview on the font pages: the visitor's text in every sample, at the size and weight they pick.

/** Sets every [data-sample] inside target to the text typed in root, or back to its first text when the box is empty. */
export function wirePreview(root: ParentNode, target: HTMLElement): void {
  const input = root.querySelector<HTMLTextAreaElement>("[data-preview-text]");
  const size = root.querySelector<HTMLInputElement>("[data-preview-size]");
  const samples = [...target.querySelectorAll<HTMLElement>("[data-sample]")];
  const first = samples.map((s) => s.textContent ?? "");
  input?.addEventListener("input", () => {
    const text = input.value.replace(/\s+/g, " ").trim();
    samples.forEach((s, i) => (s.textContent = text || first[i]!));
  });
  const resize = () => size && target.style.setProperty("--sample-size", `${size.value}px`);
  size?.addEventListener("input", resize);
  resize();
  for (const radio of root.querySelectorAll<HTMLInputElement>("input[name='preview-weight']")) {
    radio.addEventListener("change", () => target.classList.toggle("is-bold", radio.checked && radio.value === "700"));
  }
}

export interface CardTags {
  /** A font style, or "linked" for a font hosted elsewhere. */
  style: string;
  encoding: string;
  bold: boolean;
}
export interface Filter {
  style: string;
  encoding: string;
  onlyBold: boolean;
}

/** Whether the catalog shows a card: linked fonts show only while no style or bold filter is on, as they carry neither. */
export function showCard(card: CardTags, f: Filter): boolean {
  if (card.encoding !== f.encoding) return false;
  if (card.style === "linked") return f.style === "all" && !f.onlyBold;
  return (f.style === "all" || card.style === f.style) && (!f.onlyBold || card.bold);
}
