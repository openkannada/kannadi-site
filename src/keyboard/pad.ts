// Types the KGP layout into a textarea, from the physical keyboard or the on-screen keys, keeping the
// layout's deadkeys for the text before the caret until the caret moves or the text changes another way.
import { backspace, typeKey, visible } from "./kgp.ts";

export interface KgpPad {
  /** Types 1 key of the layout at the caret. */
  press(key: string): void;
  /** Deletes the character before the caret, or the selection. */
  erase(): void;
  /** Whether keys from the physical keyboard go through the layout. */
  enabled: boolean;
}

export function kgpPad(area: HTMLTextAreaElement, onChange: () => void): KgpPad {
  let ctx = "";
  const before = () => area.value.slice(0, area.selectionStart);
  // The deadkeys are only good while the visible text before the caret is what they were typed after.
  const sync = () => {
    if (area.selectionStart !== area.selectionEnd) area.setRangeText("", area.selectionStart, area.selectionEnd, "end");
    if (visible(ctx) !== before()) ctx = before();
  };
  const write = (next: string) => {
    const old = before();
    const shown = visible(next);
    let same = 0;
    while (same < old.length && same < shown.length && old[same] === shown[same]) same++;
    area.setRangeText(shown.slice(same), same, old.length, "end");
    ctx = next;
    onChange();
  };
  const pad: KgpPad = {
    enabled: true,
    press(key) {
      sync();
      write(typeKey(ctx, key));
    },
    erase() {
      if (area.selectionStart !== area.selectionEnd) {
        area.setRangeText("", area.selectionStart, area.selectionEnd, "end");
        ctx = before();
        onChange();
        return;
      }
      sync();
      write(backspace(ctx));
    },
  };
  area.addEventListener("keydown", (e) => {
    if (!pad.enabled || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || [...e.key].length !== 1) return;
    e.preventDefault();
    pad.press(e.key);
  });
  area.addEventListener("input", () => {
    ctx = before();
    onChange();
  });
  return pad;
}

/** Words as a typist counts them: runs of letters between spaces. */
export const words = (text: string) => text.normalize("NFC").split(/\s+/).filter(Boolean);
