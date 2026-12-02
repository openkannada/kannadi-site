// D1's API on Node's built-in SQLite, with every migration applied, so reader review's tests run its real SQL.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import type { ReviewDb, Stmt } from "../src/lib/review/store.ts";

export function reviewDb(): ReviewDb & { sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(":memory:");
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) sqlite.exec(readFileSync(new URL(f, dir), "utf8"));
  const stmt = (sql: string, values: unknown[] = []): Stmt => {
    const s = () => sqlite.prepare(sql);
    // D1 refuses undefined with D1_TYPE_ERROR, so the stand-in does too.
    if (values.some((v) => v === undefined)) throw new TypeError(`D1_TYPE_ERROR: undefined bound to ${sql.slice(0, 60)}`);
    const args = () => values as never[];
    return {
      bind: (...v) => stmt(sql, v),
      first: async <T>() => (s().get(...args()) ?? null) as T | null,
      all: async <T>() => ({ results: s().all(...args()) as T[] }),
      run: async () => ({ meta: { changes: Number(s().run(...args()).changes) } }),
    };
  };
  return {
    sqlite,
    prepare: (sql) => stmt(sql),
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const out = [];
        for (const st of statements) out.push(await st.run());
        sqlite.exec("COMMIT");
        return out;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
