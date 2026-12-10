// Fetching the files the editor needs after the page loads: the word list, the typing model and the speller.

/** Fetches a file the editor needs; `what` names it in the error. */
export async function fetched(url: string, what: string): Promise<Response> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
  return res;
}

/** The bytes of a gzipped file, unpacked here unless something on the way already did. */
export async function gunzipped(res: Response): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
