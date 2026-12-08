/**
 * Minimal in-memory Supabase PostgREST-style query builder for unit tests.
 * Supports the query shapes used by RodaLens services:
 *   from(t).select(...).eq(c,v).is(c,v).order(col,{asc}).limit(n).maybeSingle()/single()
 *   from(t).insert(payload).select().single()/maybeSingle()
 *   from(t).update(payload).eq().eq().select().single()
 *   from(t).upsert(payload,{onConflict,ignoreDuplicates}).select().maybeSingle()
 */
export type Row = Record<string, unknown>;

export interface MockDb {
  setData(tables: Record<string, Row[]>): void;
  inserts(t: string): Row[];
  reset(): void;
}

export function createServerMock(ownerId: string) {  const tables: Record<string, Row[]> = {};
  const inserted: Record<string, Row[]> = {};

  function match(row: Row, filters: Array<[string, string, unknown]>): boolean {
    return filters.every(([op, col, val]) => {
      if (op === "eq") return row[col] === val;
      if (op === "is") return val === null ? row[col] === null || row[col] === undefined : row[col] === val;
      if (op === "in") return Array.isArray(val) && (val as unknown[]).includes(row[col]);
      return true;
    });
  }

  function builder(table: string) {
    return {
      // select is a terminal that returns a chainable read builder
      select: () => readBuilder(table),
      insert: (payload: Row | Row[]) =>
        ({
          select: () => ({
            single: async () => {
              const rows = Array.isArray(payload) ? payload : [payload];
              for (const r of rows) (inserted[table] ??= []).push(r);
              return { data: { id: "new-1", created_at: "2026-12-06T00:00:00Z", ...(Array.isArray(payload) ? payload[0] : payload) }, error: null };
            },
            maybeSingle: async () => {
              const rows = Array.isArray(payload) ? payload : [payload];
              for (const r of rows) (inserted[table] ??= []).push(r);
              return { data: { id: "new-1", created_at: "2026-12-06T00:00:00Z", ...(Array.isArray(payload) ? payload[0] : payload) }, error: null };
            },
          }),
        }) as never,
      upsert: (payload: Row, opts?: { onConflict?: string; ignoreDuplicates?: boolean }) =>
        ({
          select: () => ({
            maybeSingle: async () => {
              const cols = (opts?.onConflict ?? "id").split(",").map((s) => s.trim());
              const existing = (tables[table] ??= []).find((r) => cols.every((col) => r[col] === payload[col]));
              if (existing && opts?.ignoreDuplicates) return { data: null, error: null };
              if (existing) Object.assign(existing, payload);
              else (tables[table] ??= []).push(payload);
              return { data: payload, error: null };
            },
          }),
        }) as never,
      update: (payload: Row) => {
        const applyUpdate = (pred: (r: Row) => boolean): Row | null => {
          const target = (tables[table] ??= []).find(pred);
          if (target) Object.assign(target, payload);
          return target ?? null;
        };
        const sel = (pred: (r: Row) => boolean) => ({
          select: () => ({
            single: async () => ({ data: applyUpdate(pred), error: null }),
            maybeSingle: async () => ({ data: applyUpdate(pred), error: null }),
          }),
        });
        return {
          eq: (c1: string, v1: unknown) => ({
            ...sel((r) => r[c1] === v1),
            eq: (c2: string, v2: unknown) => sel((r) => r[c1] === v1 && r[c2] === v2),
          }),
        } as never;
      },
    };
  }

  function readBuilder(
    table: string,
    inheritedFilters: Array<[string, string, unknown]> = [],
  ) {
    const filters = [...inheritedFilters];
    const orders: Array<{ col: string; asc: boolean }> = [];
    const rowsFor = () => {
      let rows = [...(tables[table] ?? []), ...(inserted[table] ?? [])];
      rows = rows.filter((r) => match(r, filters));
      for (const o of [...orders].reverse()) {
        rows.sort((a, b) => {
          const av = a[o.col] as string | number | null;
          const bv = b[o.col] as string | number | null;
          if (av === bv) return 0;
          const cmp = av !== null && bv !== null && av < bv ? -1 : 1;
          return o.asc ? cmp : -cmp;
        });
      }
      return rows;
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chain: any = {
      eq: (col: string, val: unknown) => {
        filters.push(["eq", col, val]);
        return chain;
      },
      is: (col: string, val: unknown) => {
        filters.push(["is", col, val]);
        return chain;
      },
      in: (col: string, values: unknown[]) => {
        // Support IN filtering by expanding into a membership predicate.
        filters.push(["in", col, values]);
        return chain;
      },
      order: (col?: string, opts?: { ascending?: boolean }) => {
        if (col) orders.push({ col, asc: opts?.ascending !== false });
        return chain;
      },
      limit: async () => ({ data: rowsFor(), error: null }),
      maybeSingle: async () => ({ data: rowsFor()[0] ?? null, error: null }),
      single: async () => ({ data: rowsFor()[0] ?? null, error: null }),
      // Awaitable list read: `await query` resolves to { data, error }.
      then(resolve: (v: { data: Row[]; error: null }) => void) {
        resolve({ data: rowsFor(), error: null });
      },
    };
    return chain;
  }

  return {
    __odometer: [] as Row[],
    __setTables: (t: Record<string, Row[]>) => {
      for (const k of Object.keys(tables)) delete tables[k];
      for (const [k, v] of Object.entries(t)) tables[k] = v;
      for (const k of Object.keys(inserted)) delete inserted[k];
    },
    __inserted: inserted,
    requireAuthenticatedUser: async () => ({ id: ownerId }),
    createSupabaseServerClient: async () => ({ from: builder }),
  };
}

// Shared singleton used by vi.mock factories, whose bodies are hoisted above
// test-file top-level consts. State lives in this module, not the test file.
const singleton = createServerMock("singleton-owner");
export function sharedMock() {
  return singleton;
}
