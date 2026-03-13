import { Database } from "bun:sqlite";
import type {
  DatabaseAdapter,
  Row,
  WriteResult,
  TableInfo,
} from "./database-adapter.ts";

/**
 * SQLite adapter — wraps a bun:sqlite Database instance.
 *
 * By default creates an in-memory database with `PRAGMA foreign_keys = ON`.
 * Can also wrap an existing Database instance if provided.
 */
export class SQLiteAdapter implements DatabaseAdapter {
  readonly type = "sqlite";
  readonly db: Database;

  constructor(db?: Database) {
    this.db = db ?? new Database(":memory:");
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  async query(sql: string): Promise<Row[]> {
    return this.db.query(sql).all() as Row[];
  }

  async run(sql: string): Promise<WriteResult> {
    const result = this.db.run(sql);
    return { changes: result.changes };
  }

  async exec(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async listTables(): Promise<TableInfo[]> {
    const rows = this.db
      .query(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      )
      .all() as { name: string }[];
    return rows.map((r) => ({ name: r.name }));
  }

  async countRows(tableName: string): Promise<number> {
    const row = this.db
      .query(`SELECT COUNT(*) as c FROM "${tableName}"`)
      .get() as { c: number };
    return row.c;
  }

  async dispose(): Promise<void> {
    this.db.close();
  }
}
