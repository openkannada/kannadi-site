// Tests for Kannada find and replace: npm test
import assert from "node:assert/strict";
import { test } from "node:test";

import { EditorState, TextSelection, type Transaction } from "prosemirror-state";

import {
  currentMatch,
  drawnMatches,
  equivalentPattern,
  type FindOptions,
  findPattern,
  findPlugin,
  matchCount,
  matchesIn,
  replaceAllWith,
  replaceCommand,
  searchForm,
  setFind,
  stepCommand,
} from "../src/editor/find.ts";
import { schema } from "../src/editor/rich.ts";
import { textOf } from "../src/editor/textindex.ts";

const ZWNJ = "\u200C";
const ZWJ = "\u200D";
const NUKTA = "\u0CBC";

/** The matches as the find bar finds them: Unicode, case-insensitive unless asked. */
const matches = (query: string, text: string, aksharas = false) =>
  [...text.matchAll(new RegExp(equivalentPattern(query, { aksharas }), "gui"))].map((m) => [m.index, m[0]]);

const OPTIONS: FindOptions = { aksharas: false, caseSensitive: false };

/** A document of `lines`, searched for `query`, with the search plugin's highlights. */
function searched(lines: string[], query: string, options = OPTIONS, drawLimit?: number): EditorState {
  const doc = schema.node(
    "doc",
    null,
    lines.map((line) => schema.node("paragraph", null, line ? schema.text(line) : undefined)),
  );
  const state = EditorState.create({ schema, doc, plugins: [findPlugin({ drawLimit })] });
  return state.apply(setFind(state.tr, findPattern(query, options)));
}

/** Runs a command and returns the state after it. */
function run(state: EditorState, command: (s: EditorState, d: (tr: Transaction) => void) => boolean): EditorState {
  let next = state;
  command(state, (tr) => (next = state.apply(tr)));
  return next;
}

test("a query matches every spelling Unicode treats as the same", () => {
  const KO = "ಕೊ";
  const KO_SPLIT = "ಕ\u0CC6\u0CC2";
  // ೊ is also ೆ followed by ೂ, and ೋ is ೊ or ೆ ೂ, followed by ೕ.
  assert.deepEqual(matches(KO, `${KO} ${KO_SPLIT}`), [
    [0, KO],
    [3, KO_SPLIT],
  ]);
  assert.equal(matches("ಕೋ", "ಕೋ ಕ\u0CCA\u0CD5 ಕ\u0CC6\u0CC2\u0CD5").length, 3);
  // A query typed in the decomposed form finds the composed one.
  assert.equal(matches(KO_SPLIT, KO).length, 1);
  assert.equal(matches("ಕೀ", "ಕೀ ಕ\u0CBF\u0CD5").length, 2);
  assert.equal(matches("ಕೈ", "ಕೈ ಕ\u0CC6\u0CD6").length, 2);
  assert.equal(matches("ಕೇ", "ಕೇ ಕ\u0CC6\u0CD5").length, 2);
});

test("half of a vowel sign written in 2 parts is not a match, so replacing never splits one", () => {
  const E = "\u0CC6";
  // ಕೊ, ಕೇ, ಕೀ and ಕೋ, each written with its sign in parts.
  const KO = `ಕ${E}\u0CC2`;
  const KEE = `ಕ${E}\u0CD5`;
  const KII = "ಕ\u0CBF\u0CD5";
  const KOO = `ಕ${E}\u0CC2\u0CD5`;
  assert.deepEqual(matches("ಕೆ", `${KO} ${KEE} ಕೆ`), [[8, "ಕೆ"]]);
  assert.deepEqual(matches("ಕಿ", `${KII} ಕಿ`), [[4, "ಕಿ"]]);
  assert.deepEqual(matches("ಕೊ", `${KOO} ${KO}`), [[5, KO]]);
  // A sign on its own is not found in the second half of one either.
  assert.deepEqual(matches("\u0CC2", `${KO} ಕು\u0CC2`), [[6, "\u0CC2"]]);
  // Not even with an invisible character between the halves, which the search form takes out.
  assert.deepEqual(matches("ಕೆ", `ಕ${E}${ZWNJ}\u0CC2`), []);
  // And the halves still make the whole sign with an invisible character or a nukta between them.
  assert.equal(matches("ಕೀ", `ಕ\u0CBF${ZWNJ}\u0CD5`).length, 1);
  assert.equal(matches("ಕೀ", `ಕ\u0CBF${NUKTA}\u0CD5`).length, 1);
  let state = searched([`${KO}ಡು ಕೆಲಸ`], "ಕೆ");
  replaceAllWith(state, (tr) => (state = state.apply(tr)), "ಕಿ");
  assert.equal(textOf(state.doc), `${KO}ಡು ಕಿಲಸ`);
});

test("ZWNJ, ZWJ and other invisible characters count for nothing, in the text and in the query", () => {
  // ಕನ್ ZWNJ ನಡ, with a ZWNJ for an explicit virama, is ಕನ್ನಡ in the search form.
  assert.deepEqual(matches("ಕನ್ನಡ", `ಕನ್${ZWNJ}ನಡ ಕನ್ನಡ`), [
    [0, `ಕನ್${ZWNJ}ನಡ`],
    [7, "ಕನ್ನಡ"],
  ]);
  assert.equal(matches(`ಕನ್${ZWNJ}ನಡ`, "ಕನ್ನಡ").length, 1);
  // ZWJ for an eyelash ra, a zero width space and a soft hyphen.
  assert.equal(matches("ಕಾರ್ಯ", `ಕಾರ್${ZWJ}ಯ`).length, 1);
  assert.equal(matches("ಕಾಂಗ್ರೆಸ್ನಿಂದ", "ಕಾಂಗ್ರೆಸ್\u200Bನಿಂದ").length, 1);
  assert.equal(matches("ಬೆಂಗಳೂರು", "ಬೆಂಗ\u00ADಳೂರು").length, 1);
  // A match does not take in the invisible characters around it.
  assert.deepEqual(matches("ಕನ್", `${ZWJ}ಕನ್${ZWNJ}`), [[1, "ಕನ್"]]);
  // A query of invisible characters only has nothing to find.
  assert.equal(equivalentPattern(ZWNJ, { aksharas: false }), "");
  assert.equal(findPattern(`${ZWNJ}${ZWJ}`, OPTIONS), null);
});

test("the nukta counts for nothing, and a match takes in a nukta after its last letter", () => {
  assert.equal(matches("ಜೀರೋ", `ಜ${NUKTA}ೀರೋ`).length, 1);
  assert.equal(matches(`ಜ${NUKTA}ೀರೋ`, "ಜೀರೋ").length, 1);
  // The nukta after the vowel sign, as some keyboards put it, is the same.
  assert.equal(matches("ಜೀ", `ಜೀ${NUKTA}`).length, 1);
  assert.deepEqual(matches("ಫ", `ಫ${NUKTA} ಫ`), [
    [0, `ಫ${NUKTA}`],
    [3, "ಫ"],
  ]);
});

test("old letters are found by their modern ones", () => {
  assert.equal(matches("ಬಾಳ್", "ಬಾೞ್").length, 1);
  assert.equal(matches("ಅರಿವು", "ಅಱಿವು").length, 1);
  assert.equal(matches("ಅವನ್", "ಅವೝ").length, 1);
  assert.equal(matches("ಕಂ", "ಕೳ").length, 1);
  assert.equal(matches("ಶ್ರೀ", "\u0CDC ಶ್ರೀ").length, 2);
  // And the old letter in a query finds both.
  assert.equal(matches("ಬಾೞ್", "ಬಾೞ್ ಬಾಳ್").length, 2);
  // An old letter inside a longer old spelling, as ಱ in ಶ್ಱೀ.
  assert.equal(matches("ಶ್ರೀ", "ಶ್ಱೀ").length, 1);
  assert.equal(matches("ಶ್ಱೀ", "ಶ್ಱೀ ಶ್ರೀ \u0CDC").length, 3);
  assert.equal(searchForm(`ಅವೝ ಜ${NUKTA}ೀ`), "ಅವನ್ ಜೀ");
});

test("whole aksharas leave out a letter with a sign after it, or inside a conjunct", () => {
  assert.deepEqual(matches("ಕ", "ಕ ಕಾ ಕ್ಕ ಸ್ಕ", true), [[0, "ಕ"]]);
  assert.equal(matches("ಕ", "ಕ ಕಾ ಕ್ಕ ಸ್ಕ").length, 5);
  assert.deepEqual(matches("ಕ್", "ಕ್ ಕ್ಕ", true), [[0, "ಕ್"]]);
  // An akshara boundary is not a word boundary: ನಾಡು starts ನಾಡುಗಳು, and ನಾಡ, missing its ು, matches neither.
  assert.deepEqual(matches("ನಾಡು", "ನಾಡು ನಾಡುಗಳು", true), [
    [0, "ನಾಡು"],
    [5, "ನಾಡು"],
  ]);
  assert.deepEqual(matches("ನಾಡ", "ನಾಡು ನಾಡುಗಳು", true), []);
  // A joiner between the virama and the next letter still makes a conjunct in the search form.
  assert.deepEqual(matches("ಕ", `ಸ್${ZWNJ}ಕ ಕ`, true), [[5, "ಕ"]]);
  assert.deepEqual(matches("ಕ", `ಕ${ZWNJ}ಾ ಕ`, true), [[4, "ಕ"]]);
});

test("characters that mean something in a pattern are taken as typed", () => {
  assert.deepEqual(matches("1.5 (x)", "1.5 (x) 105 x"), [[0, "1.5 (x)"]]);
  for (const query of ["a-b", "[ಕ]", "a|b", "\\d", "/", "x{2}", "^$", "*+?"]) {
    assert.ok(findPattern(query, OPTIONS), query);
    assert.deepEqual(matches(query, `.${query}.`), [[1, query]], query);
  }
});

test("Latin letters match in any case unless asked", () => {
  assert.equal(matches("Nudi", "nudi NUDI").length, 2);
  const state = searched(["nudi NUDI Nudi"], "Nudi", {
    aksharas: false,
    caseSensitive: true,
  });
  assert.equal(matchCount(state), 1);
});

/** The selected text. */
const picked = (state: EditorState) => state.doc.textBetween(state.selection.from, state.selection.to);

test("the editor's search highlights every match, across lines, and steps through them both ways, going round", () => {
  const state = searched(["ಕೊಡು ಬಾ", "ಕೊಡು ಹೋಗು", `ಕನ್${ZWNJ}ನಡ ಕೊ${NUKTA}ಡು`], "ಕೊಡು");
  assert.equal(matchCount(state), 3);
  assert.equal(currentMatch(state), 0);
  const first = run(state, stepCommand(false));
  assert.equal(picked(first), "ಕೊಡು");
  assert.equal(currentMatch(first), 1);
  const third = run(run(first, stepCommand(false)), stepCommand(false));
  assert.equal(picked(third), `ಕೊ${NUKTA}ಡು`);
  assert.equal(currentMatch(third), 3);
  assert.equal(currentMatch(run(third, stepCommand(false))), 1);
  assert.equal(currentMatch(run(first, stepCommand(true))), 3);
  assert.equal(currentMatch(run(third, stepCommand(true))), 2);
});

test("a match in whole aksharas looks at the letter after it, wherever the search starts", () => {
  const state = searched(["ಕಾ ಕ ಕಾ"], "ಕ", {
    aksharas: true,
    caseSensitive: false,
  });
  assert.deepEqual(matchesIn(state), [{ from: 4, to: 5 }]);
  assert.equal(currentMatch(run(state, stepCommand(true))), 1);
});

test("Replace takes the selected match and picks the next; with none picked it picks the next match first", () => {
  const state = searched(["ಹಳೆ ಮನೆ, ಹಳೆ ಊರು, ಹಳೆ ಕತೆ"], "ಹಳೆ");
  const first = run(state, replaceCommand("ಹೊಸ"));
  assert.equal(textOf(first.doc), "ಹಳೆ ಮನೆ, ಹಳೆ ಊರು, ಹಳೆ ಕತೆ");
  assert.equal(currentMatch(first), 1);
  const replaced = run(first, replaceCommand("ಹೊಸ"));
  assert.equal(textOf(replaced.doc), "ಹೊಸ ಮನೆ, ಹಳೆ ಊರು, ಹಳೆ ಕತೆ");
  assert.equal(currentMatch(replaced), 1);
  assert.equal(matchesIn(replaced).length, 2);
  // A replacement that has the query in it is not found again in its place.
  const longer = run(run(searched(["ಹಳೆ ಹಳೆ"], "ಹಳೆ"), replaceCommand("ಹಳೆಯ")), replaceCommand("ಹಳೆಯ"));
  assert.equal(textOf(longer.doc), "ಹಳೆಯ ಹಳೆ");
  assert.equal(longer.selection.from, 6);
  // A replacement typed decomposed goes in composed.
  const composed = run(run(searched(["ಕ"], "ಕ"), replaceCommand("ಕ\u0CC6\u0CC2")), replaceCommand("ಕ\u0CC6\u0CC2"));
  assert.equal(textOf(composed.doc), "ಕೊ");
  // The last match replaced leaves the caret after it.
  const last = run(run(searched(["ಹಳೆ"], "ಹಳೆ"), replaceCommand("ಹೊಸ")), replaceCommand("ಹೊಸ"));
  assert.equal(textOf(last.doc), "ಹೊಸ");
  assert.equal(last.selection.empty, true);
});

test("Replace all puts in the replacement as typed, $ and backslashes too, in every spelling, as 1 step", () => {
  let after = searched([`ಹಳೆ ಮನೆ, ಹಳೆ ಊರು`, `ಹ${ZWNJ}ಳೆ ಕತೆ`], "ಹಳೆ");
  const steps: number[] = [];
  const n = replaceAllWith(after, (tr) => (steps.push(tr.steps.length), (after = after.apply(tr))), "$$1 $& \\n ಹೊಸ");
  assert.equal(n, 3);
  assert.equal(steps.length, 1);
  assert.equal(textOf(after.doc), "$$1 $& \\n ಹೊಸ ಮನೆ, $$1 $& \\n ಹೊಸ ಊರು\n$$1 $& \\n ಹೊಸ ಕತೆ");
  // A replacement typed decomposed goes in composed, and an empty one takes the matches away.
  let composed = searched(["ಕ"], "ಕ");
  replaceAllWith(composed, (tr) => (composed = composed.apply(tr)), "ಕ\u0CC6\u0CC2");
  assert.equal(textOf(composed.doc), "ಕೊ");
  let emptied = searched(["ಹಳೆ ಮನೆ"], "ಹಳೆ ");
  replaceAllWith(emptied, (tr) => (emptied = emptied.apply(tr)), "");
  assert.equal(textOf(emptied.doc), "ಮನೆ");
  assert.equal(
    replaceAllWith(emptied, () => assert.fail("nothing to replace"), "x"),
    0,
  );
});

test("after any edit or move, the count is a fresh search's, and the drawn matches are all of them or those around the selection", () => {
  const pieces = ["ಹಳೆ", "ಹ", "ಳೆ", " ", "ಮನೆ", ZWNJ, NUKTA, "ಹಳೆಯ", "x", "ಹಳೆ ಹಳೆ ಹಳೆ"];
  const options = { aksharas: true, caseSensitive: false };
  const pattern = findPattern("ಹಳೆ", options);
  // Seeded, so a failure repeats; a limit of 3 draws around the selection most of the time, 10 now and then, 2000 never.
  const start = Array.from({ length: 12 }, (_, i) => (i % 3 === 2 ? "" : i % 2 ? "ಮತ್ತೆ ಹಳೆ" : "ಹಳೆ ಮನೆ ಹಳೆಹಳೆ"));
  for (const drawLimit of [3, 10, 2000]) {
    for (const first of [7, 11, 23, 42, 99]) {
      let seed = first;
      const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
      let state = searched(start, "ಹಳೆ", options, drawLimit);
      for (let i = 0; i < 400; i++) {
        const where = `limit ${drawLimit}, seed ${first}, step ${i}`;
        const size = state.doc.content.size;
        // A position inside a paragraph's text.
        const at = () => {
          let pos = 1 + rand(Math.max(1, size - 1));
          while (!state.doc.resolve(pos).parent.isTextblock) pos--;
          return pos;
        };
        const tr = state.tr;
        const kind = rand(7);
        if (kind === 0) tr.insertText(pieces[rand(pieces.length)]!, at());
        else if (kind === 1) {
          const [a, b] = [at(), at()].sort((x, y) => x - y);
          tr.delete(a!, b!);
        } else if (kind === 2) tr.split(at());
        else if (kind === 3) tr.replaceWith(0, size, state.doc.content);
        else if (kind === 4) tr.insertText(pieces[rand(pieces.length)]!, at()).insertText(pieces[rand(pieces.length)]!, at());
        else if (kind === 5) tr.setSelection(TextSelection.create(tr.doc, at()));
        else stepCommand(rand(2) === 1)(state, (t) => (state = state.apply(t)));
        if (kind !== 6) state = state.apply(tr);
        const all = matchesIn(state.apply(setFind(state.tr, pattern)));
        assert.deepEqual(matchesIn(state), all, where);
        assert.equal(matchCount(state), all.length, where);
        const drawn = drawnMatches(state);
        const head = state.selection.head;
        assert.ok(drawn.from <= head && head <= drawn.to, `${where}: the selection is in the drawn span`);
        if (all.length <= drawLimit) assert.deepEqual(drawn.matches, all, `${where}: all drawn`);
        else
          assert.deepEqual(
            drawn.matches,
            all.filter((m) => m.from >= drawn.from && m.to <= drawn.to),
            `${where}: all in the span drawn`,
          );
      }
    }
  }
});
