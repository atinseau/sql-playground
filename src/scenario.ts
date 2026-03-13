import type { DatabaseAdapter } from "./adapters/database-adapter.ts";

/**
 * Abstract base class for all scenarios.
 *
 * Each scenario is responsible for:
 * 1. Creating a DatabaseAdapter (SQLite, PostgreSQL, file-based, etc.)
 * 2. Seeding the database with realistic data
 * 3. Exposing the adapter so `index.ts` can run user queries against it
 *
 * This design allows each scenario to manage its own DB lifecycle independently,
 * and `index.ts` stays fully generic — it only talks through the DatabaseAdapter
 * interface, never touching engine-specific APIs.
 */
export abstract class Scenario {
  /** Unique name for this scenario (must match the filename without .ts) */
  abstract readonly name: string;

  /** The database adapter powering this scenario */
  protected abstract adapter: DatabaseAdapter;

  /**
   * Initialize the database adapter and seed it with data.
   * Called once at startup before any user queries are executed.
   */
  abstract setup(): void | Promise<void>;

  /**
   * Return the DatabaseAdapter instance ready for query execution.
   * Must be called after `setup()`.
   */
  getAdapter(): DatabaseAdapter {
    return this.adapter;
  }

  /**
   * Cleanup hook — close connections, free resources, etc.
   * Called when the process is shutting down.
   * Delegates to the adapter's dispose() by default.
   */
  async dispose(): Promise<void> {
    await this.adapter.dispose();
  }
}
