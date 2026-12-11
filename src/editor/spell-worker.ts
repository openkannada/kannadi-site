// The speller in a module Web Worker, so checking a long document stays off the typing thread.
import { fetched, gunzipped } from "./download.ts";
import init, { Speller } from "./spell/kannada_spell_wasm.js";
import { answer, type SpellReply, type SpellRequest } from "./spell.ts";

// Each speller file is named by the format version it is in; the module reads only its own.
const FILES = import.meta.glob<string>("./spell/kn_IN-web.v*.kspell.gz", { query: "?url", import: "default", eager: true });

let speller: Speller | null = null;

async function load(words: string[]): Promise<void> {
  await init();
  const url = Object.entries(FILES).find(([name]) => name.endsWith(`.v${Speller.formatVersion()}.kspell.gz`))?.[1];
  if (!url) throw new Error(`No speller file in format ${Speller.formatVersion()}.`);
  speller = Speller.load(new Uint8Array(await gunzipped(await fetched(url, "speller"))));
  speller.addWords(words);
}

self.addEventListener("message", (e: MessageEvent<SpellRequest>) => {
  const request = e.data;
  const reply = (r: { ok: true; value: unknown } | { ok: false; error: string }) => self.postMessage({ ...r, id: request.id } satisfies SpellReply);
  if (request.type === "load") {
    load(request.words).then(
      () => reply({ ok: true, value: null }),
      (error: unknown) => reply({ ok: false, error: String(error) }),
    );
    return;
  }
  if (!speller) return reply({ ok: false, error: "The speller has not loaded." });
  try {
    reply({ ok: true, value: answer(speller, request) });
  } catch (error) {
    reply({ ok: false, error: String(error) });
  }
});
