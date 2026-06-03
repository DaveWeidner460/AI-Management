import { sql } from "@vercel/postgres";
import type { QueryResultRow } from "@vercel/postgres";

export { sql };

// Re-export a tagged template helper for raw queries
export async function query<T extends QueryResultRow = QueryResultRow>(
  strings: TemplateStringsArray,
  ...values: unknown[]
) {
  const result = await sql<T>(strings, ...(values as never[]));
  return result;
}
