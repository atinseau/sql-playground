import { SQL } from "bun";
import type {
  DatabaseAdapter,
  Row,
  WriteResult,
  TableInfo,
} from "./database-adapter.ts";

/**
 * PostgreSQL adapter — wraps Bun.SQL with a postgres:// connection string.
 *
 * Uses Bun's built-in SQL client which supports connection pooling,
 * tagged template literals, transactions, and prepared statements.
 *
 * Can be configured via a connection URL or individual options.
 * If no URL is provided, it falls back to DATABASE_URL / POSTGRES_URL
 * environment variables (handled automatically by Bun.SQL).
 */
export class PostgreSQLAdapter implements DatabaseAdapter {
  readonly type = "postgresql";
  readonly sql: SQL;

  constructor(urlOrOptions?: string | URL) {
    if (urlOrOptions) {
      this.sql = new SQL(urlOrOptions);
    } else {
      // Falls back to env vars: DATABASE_URL, POSTGRES_URL, PGHOST, etc.
      this.sql = new SQL();
    }
  }

  async query(sql: string): Promise<Row[]> {
    const rows = await this.sql.unsafe(sql);
    return rows as Row[];
  }

  async run(sql: string): Promise<WriteResult> {
    const result = await this.sql.unsafe(sql);
    return { changes: result.count ?? 0 };
  }

  async exec(sql: string): Promise<void> {
    await this.sql.unsafe(sql);
  }

  async listTables(): Promise<TableInfo[]> {
    const rows = await this.sql.unsafe(
      `SELECT table_name as name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_type = 'BASE TABLE'
       ORDER BY table_name`
    );
    return rows.map((r: Record<string, unknown>) => ({
      name: r.name as string,
    }));
  }

  async countRows(tableName: string): Promise<number> {
    const rows = await this.sql.unsafe(
      `SELECT COUNT(*) as c FROM "${tableName}"`
    );
    const row = rows[0] as { c: number | string } | undefined;
    return row ? Number(row.c) : 0;
  }

  async dispose(): Promise<void> {
    await this.sql.close();
  }
}
