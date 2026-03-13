import type {
  DatabaseAdapter,
  Row,
  WriteResult,
  TableInfo,
} from "./database-adapter.ts";
import { SQLiteAdapter } from "./sqlite-adapter.ts";

/**
 * FileAdapter — loads a `.sql` seed file into a backing DatabaseAdapter.
 *
 * This adapter wraps another adapter (SQLite by default, but can be any
 * DatabaseAdapter like PostgreSQL) and seeds it by executing the contents
 * of one or more `.sql` files during initialization.
 *
 * Useful for scenarios where the schema + data are defined in plain SQL
 * files rather than programmatically with faker, or for loading dumps
 * from real databases.
 *
 * Usage:
 *   const adapter = new FileAdapter("./data/seed.sql");              // SQLite in-memory
 *   const adapter = new FileAdapter("./data/seed.sql", pgAdapter);   // into Postgres
 *   const adapter = new FileAdapter(["./schema.sql", "./data.sql"]); // multiple files
 */
export class FileAdapter implements DatabaseAdapter {
  readonly type = "file";
  private backing: DatabaseAdapter;
  private filePaths: string[];
  private initialized = false;

  /**
   * @param filePaths  One or more `.sql` file paths to load during `init()`.
   * @param backing    The underlying adapter to execute against.
   *                   Defaults to a fresh SQLiteAdapter (in-memory).
   */
  constructor(
    filePaths: string | string[],
    backing?: DatabaseAdapter,
  ) {
    this.filePaths = Array.isArray(filePaths) ? filePaths : [filePaths];
    this.backing = backing ?? new SQLiteAdapter();
  }

  /**
   * Read and execute all SQL files into the backing adapter.
   * Must be called once before any queries. Scenarios should call
   * this inside their `setup()` method.
   */
  async init(): Promise<void> {
    if (this.initialized) return;

    for (const filePath of this.filePaths) {
      const file = Bun.file(filePath);

      if (!(await file.exists())) {
        throw new Error(`FileAdapter: SQL file not found: ${filePath}`);
      }

      const sql = await file.text();

      if (sql.trim().length === 0) {
        continue;
      }

      // Execute the entire file contents as raw SQL.
      // Most engines support multi-statement exec.
      await this.backing.exec(sql);
    }

    this.initialized = true;
  }

  /**
   * Returns the underlying adapter (e.g. SQLiteAdapter or PostgreSQLAdapter).
   * Useful if the scenario needs direct access to engine-specific features.
   */
  getBackingAdapter(): DatabaseAdapter {
    return this.backing;
  }

  async query(sql: string): Promise<Row[]> {
    return this.backing.query(sql);
  }

  async run(sql: string): Promise<WriteResult> {
    return this.backing.run(sql);
  }

  async exec(sql: string): Promise<void> {
    return this.backing.exec(sql);
  }

  async listTables(): Promise<TableInfo[]> {
    return this.backing.listTables();
  }

  async countRows(tableName: string): Promise<number> {
    return this.backing.countRows(tableName);
  }

  async dispose(): Promise<void> {
    return this.backing.dispose();
  }
}
