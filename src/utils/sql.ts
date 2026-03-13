import type { DatabaseAdapter } from "../adapters/database-adapter.ts";
import { BOLD, DIM, GREEN, RED, RESET } from "./display.ts";

// ---------------------------------------------------------------------------
// Parse a raw SQL string into individual statements (split on ";")
// ---------------------------------------------------------------------------

export function parseStatements(raw: string): string[] {
  return raw
    .split(";")
    .map((s) => s.trim())
    .filter((s) => {
      const withoutComments = s
        .split("\n")
        .filter((line) => !line.trimStart().startsWith("--"))
        .join("\n")
        .trim();
      return withoutComments.length > 0;
    });
}

// ---------------------------------------------------------------------------
// Determine if a SQL statement is a read query (SELECT, PRAGMA, EXPLAIN, WITH)
// ---------------------------------------------------------------------------

export function isReadQuery(sql: string): boolean {
  const firstMeaningfulLine = sql
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join(" ");

  return /^\s*(SELECT|PRAGMA|EXPLAIN|WITH)\b/i.test(firstMeaningfulLine);
}

// ---------------------------------------------------------------------------
// Execute a list of SQL statements against a DatabaseAdapter and print results
// ---------------------------------------------------------------------------

export async function executeStatements(
  adapter: DatabaseAdapter,
  statements: string[],
  options: { labelPrefix?: string } = {},
): Promise<void> {
  const prefix = options.labelPrefix ?? "📝";

  for (const sql of statements) {
    console.log(`\n${BOLD}${prefix} ${RESET}${DIM}${sql};${RESET}\n`);

    try {
      if (isReadQuery(sql)) {
        const rows = await adapter.query(sql);
        if (rows.length === 0) {
          console.log(`  ${DIM}(no results)${RESET}`);
        } else {
          console.log(`${BOLD}${GREEN}📤 Résultat :${RESET}`);
          console.table(rows);
        }
      } else {
        const result = await adapter.run(sql);
        console.log(`  ✅ ${result.changes} row(s) affected`);
      }
    } catch (e: any) {
      console.log(`  ${RED}❌ ${e.message}${RESET}`);
    }
  }
}
