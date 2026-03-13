/**
 * DatabaseAdapter — common contract for all database engines.
 *
 * Every adapter (SQLite, PostgreSQL, MySQL, file-based, etc.) must implement
 * this interface. Scenarios hold a DatabaseAdapter, and `index.ts` talks
 * exclusively through this abstraction — it never touches engine-specific APIs.
 */

/** A single row returned by a query — plain key/value object */
export type Row = Record<string, unknown>;

/** Result of a write operation (INSERT, UPDATE, DELETE, etc.) */
export interface WriteResult {
  /** Number of rows affected by the statement */
  changes: number;
}

/** Metadata about a table in the database */
export interface TableInfo {
  name: string;
}

export interface DatabaseAdapter {
  /**
   * Human-readable label for the adapter type (e.g. "sqlite", "postgresql", "mysql").
   * Useful for logging / debugging.
   */
  readonly type: string;

  /**
   * Execute a read query (SELECT, PRAGMA, EXPLAIN, WITH, etc.)
   * and return the result rows.
   */
  query(sql: string): Promise<Row[]>;

  /**
   * Execute a write statement (INSERT, UPDATE, DELETE, CREATE, DROP, etc.)
   * and return the number of affected rows.
   */
  run(sql: string): Promise<WriteResult>;

  /**
   * Execute a raw SQL string — the adapter decides whether it's a read or write.
   * Primarily used for setup / seeding where we just want to fire DDL/DML
   * without caring about the result.
   */
  exec(sql: string): Promise<void>;

  /**
   * List all user-defined tables in the database.
   * Each adapter knows how to introspect its own engine
   * (sqlite_master, information_schema, etc.)
   */
  listTables(): Promise<TableInfo[]>;

  /**
   * Count the number of rows in a given table.
   */
  countRows(tableName: string): Promise<number>;

  /**
   * Close the connection / free resources.
   * Called once when the process is shutting down.
   */
  dispose(): Promise<void>;
}
