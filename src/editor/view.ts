// Keeps the text clear of the toolbar. On desktop the toolbar sticks to the top of the window, and on phones it
// docks at the bottom; while text runs under it, a band in the sheet's color hides that text. The caret line stays
// in the clear part of the window, between the band and the suggestions, as the caret moves.
import type { EditorSurface } from "./editor.ts";

export interface ViewParts {
  dock: HTMLElement;
  toolbar: HTMLElement;
  sheet: HTMLElement;
  strip: HTMLElement;
}

/** Space kept between the caret line and the band or the suggestions. */
const MARGIN = 12;
const PHONE = "(max-width: 47.99rem)";
/** A focus this soon after a tap on the sheet came from the tap. */
const TAP_MS = 1000;
/**
 * Where the part of the window a person can see starts: iOS pans it down the page while the keyboard is open. Under a
 * pinch zoom the person moves the view, and main.ts leaves the keyboard alone too.
 */
const seenTop = () => {
  const vv = window.visualViewport;
  return vv && vv.scale === 1 ? vv.offsetTop : 0;
};

export class View {
  private readonly editor: EditorSurface;
  private readonly parts: ViewParts;
  private frame = 0;
  /** A pointer is down, as in a drag selection: scrolling now would move the page under it. */
  private pressed = false;
  /** A press ended with no pointerup, so the browser may still scroll the page as if a selection were being dragged. */
  private stuck = false;
  private waiting = false;
  private tappedAt = -Infinity;
  private revealing = 0;
  /** A bar over the text while it is open, such as find: the caret, the suggestions and a found match stay clear of it. */
  cover: HTMLElement | null = null;

  constructor(editor: EditorSurface, parts: ViewParts) {
    this.editor = editor;
    this.parts = parts;
    const band = () => this.band();
    addEventListener("scroll", band, { passive: true });
    addEventListener("resize", band);
    // Only a primary mouse button drags a selection; touch and pens move the caret their own way.
    addEventListener("pointerdown", (e) => (this.pressed = e.pointerType === "mouse" && e.button === 0), { capture: true, passive: true });
    const release = (e: Event) => {
      // A click in the text has moved the caret by now, but its selectionchange can come frames later on a busy machine.
      const clicked = this.pressed && e.type === "pointerup" && editor.el.contains(e.target as Node);
      if (this.pressed) this.stuck = e.type !== "pointerup" && e.type !== "pointercancel";
      else if (e.type === "pointerup" || e.type === "pointercancel") this.stuck = false;
      this.pressed = false;
      if (this.waiting || clicked) this.keepCaret();
    };
    // The wheel scrolls the page on purpose, so the caret no longer pulls it back.
    for (const type of ["pointerdown", "wheel"]) addEventListener(type, () => (this.stuck = false), { capture: true, passive: true });
    addEventListener("pointermove", (e) => e.buttons === 0 && (this.stuck = false), { capture: true, passive: true });
    // Chromium scrolls on its own under a press that never ended, after the last key has kept the caret in view.
    addEventListener("scroll", () => this.stuck && this.keepCaret(), { passive: true });
    // A press can end with no pointerup, as when a context menu or a drag takes over, or the window loses focus.
    for (const type of ["pointerup", "pointercancel", "contextmenu", "dragstart", "keydown", "beforeinput", "blur"]) {
      addEventListener(type, release, { capture: true, passive: true });
    }
    parts.sheet.addEventListener("pointerdown", () => (this.tappedAt = performance.now()), { passive: true });
    // A finger that pans the page was never a tap.
    parts.sheet.addEventListener("pointercancel", () => (this.tappedAt = -Infinity), { passive: true });
    editor.el.addEventListener("focus", () => requestAnimationFrame(() => this.fill()));
    band();
  }

  /**
   * On phones, a tap into the sheet brings its top up to the top of the screen, so the writing area fills it down to
   * the toolbar. A focus with no tap, as when the person comes back to the page, leaves the page where it is.
   */
  private fill(): void {
    if (!this.phone || document.activeElement !== this.editor.el || performance.now() - this.tappedAt > TAP_MS) return;
    const below = this.parts.sheet.getBoundingClientRect().top - seenTop();
    if (below > 1) scrollBy({ top: below, behavior: "instant" });
  }

  private get phone(): boolean {
    return matchMedia(PHONE).matches;
  }

  /** Shows the band while the sheet's text runs under the toolbar. */
  band(): void {
    const { dock, toolbar, sheet } = this.parts;
    const bar = toolbar.getBoundingClientRect();
    const page = sheet.getBoundingClientRect();
    // On desktop the toolbar rests on the sheet's top edge, over its padding; text reaches it once it sticks.
    const under = this.phone ? page.top < bar.top && page.bottom > bar.top : dock.getBoundingClientRect().top <= 0.5 && page.bottom > bar.top;
    dock.toggleAttribute("data-stuck", under);
  }

  /** The bottom of the band on desktop, which reaches below the dock's own box. */
  private bandBottom(): number {
    const { dock } = this.parts;
    return dock.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(dock, "::before").bottom) || 0);
  }

  /** The cover's box while it is open. */
  private covered(): { top: number; bottom: number } | null {
    if (!this.cover?.matches(":popover-open")) return null;
    const r = this.cover.getBoundingClientRect();
    if (this.phone) return r;
    // On desktop it hangs under the toolbar, where it goes even while its anchored box is a frame behind a scroll.
    const under = this.parts.toolbar.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(this.cover).marginTop) || 0) + this.cover.offsetHeight;
    return { top: r.top, bottom: Math.max(r.bottom, under) };
  }

  /** The screen area the suggestions must stay out of on desktop: the toolbar, the band when it shows, and the cover under them. */
  avoid(): { top: number; bottom: number } {
    const bar = this.parts.toolbar.getBoundingClientRect();
    const area = this.parts.dock.hasAttribute("data-stuck") ? { top: 0, bottom: this.bandBottom() } : { top: bar.top, bottom: bar.bottom };
    const cover = this.covered();
    if (cover && !this.phone) area.bottom = Math.max(area.bottom, cover.bottom);
    return area;
  }

  /** The part of the window where the caret line is in the clear. */
  private clear(): { top: number; bottom: number } {
    const { dock, strip } = this.parts;
    const stuck = dock.hasAttribute("data-stuck");
    const cover = this.covered();
    if (this.phone) {
      let bottom = this.parts.toolbar.getBoundingClientRect().top;
      if (!strip.hidden) bottom = Math.min(bottom, strip.getBoundingClientRect().top);
      if (cover) bottom = Math.min(bottom, cover.top);
      return { top: seenTop() + MARGIN, bottom: bottom - MARGIN };
    }
    const top = stuck ? this.bandBottom() + MARGIN : MARGIN;
    return { top: cover ? Math.max(top, cover.bottom + MARGIN) : top, bottom: innerHeight - MARGIN };
  }

  /** Scrolls the caret line into the clear part of the window, after the browser has laid out the latest change. */
  keepCaret(): void {
    this.waiting = this.pressed;
    if (this.pressed) return;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      if (document.activeElement !== this.editor.el) return;
      const sel = document.getSelection();
      if (!sel?.isCollapsed) return;
      // A scroll can change whether the band shows, and so the clear part; 1 more pass settles it.
      for (let pass = 0; pass < 2; pass++) {
        this.band();
        const caret = this.editor.caretRect();
        if (!caret) return;
        const zone = this.clear();
        if (caret.top < zone.top) scrollBy({ top: caret.top - zone.top, behavior: "instant" });
        else if (caret.bottom > zone.bottom) scrollBy({ top: caret.bottom - zone.bottom, behavior: "instant" });
        else break;
      }
      this.band();
    });
  }

  /** Scrolls text start..end, such as a found match, into the clear part of the window. */
  reveal(start: number, end: number): void {
    cancelAnimationFrame(this.revealing);
    this.revealing = requestAnimationFrame(() => {
      for (let pass = 0; pass < 2; pass++) {
        this.band();
        const r = this.editor.rect(start, end);
        const zone = this.clear();
        if (r.top < zone.top) scrollBy({ top: r.top - zone.top, behavior: "instant" });
        else if (r.bottom > zone.bottom) scrollBy({ top: r.bottom - zone.bottom, behavior: "instant" });
        else break;
      }
      this.band();
    });
  }
}
