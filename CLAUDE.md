
# SQL Playground

Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun test` instead of `jest` or `vitest`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Use `bunx <package> <command>` instead of `npx <package> <command>`
- Bun automatically loads .env, so don't use dotenv.

## APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- Bun.$`ls` instead of execa.

## Testing

Use `bun test` to run tests.

```ts#index.test.ts
import { test, expect } from "bun:test";

test("hello world", () => {
  expect(1).toBe(1);
});
```

## Frontend

Use HTML imports with `Bun.serve()`. Don't use `vite`. HTML imports fully support React, CSS, Tailwind.

Server:

```ts#index.ts
import index from "./index.html"

Bun.serve({
  routes: {
    "/": index,
    "/api/users/:id": {
      GET: (req) => {
        return new Response(JSON.stringify({ id: req.params.id }));
      },
    },
  },
  // optional websocket support
  websocket: {
    open: (ws) => {
      ws.send("Hello, world!");
    },
    message: (ws, message) => {
      ws.send(message);
    },
    close: (ws) => {
      // handle close
    }
  },
  development: {
    hmr: true,
    console: true,
  }
})
```

HTML files can import .tsx, .jsx or .js files directly and Bun's bundler will transpile & bundle automatically. `<link>` tags can point to stylesheets and Bun's CSS bundler will bundle.

```html#index.html
<html>
  <body>
    <h1>Hello, world!</h1>
    <script type="module" src="./frontend.tsx"></script>
  </body>
</html>
```

With the following `frontend.tsx`:

```tsx#frontend.tsx
import React from "react";
import { createRoot } from "react-dom/client";

// import .css files directly and it works
import './index.css';

const root = createRoot(document.body);

export default function Frontend() {
  return <h1>Hello, world!</h1>;
}

root.render(<Frontend />);
```

Then, run index.ts

```sh
bun --hot ./index.ts
```

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.

## SQL Playground

### Architecture

```
src/
├── index.ts                 # Single entry point — playground mode & exercise mode
├── scenario.ts              # Abstract base class — all scenarios extend this
├── adapters/
│   ├── index.ts             # Barrel export for all adapters
│   ├── database-adapter.ts  # DatabaseAdapter interface (query, run, exec, listTables, countRows, dispose)
│   ├── sqlite-adapter.ts    # SQLiteAdapter — wraps bun:sqlite in-memory DB
│   ├── postgresql-adapter.ts# PostgreSQLAdapter — wraps Bun.SQL (postgres://)
│   └── file-adapter.ts      # FileAdapter — loads .sql files into a backing adapter
├── utils/
│   ├── display.ts           # ANSI colors, separator, printTableList
│   ├── sql.ts               # parseStatements, isReadQuery, executeStatements
│   └── exercise-parser.ts   # parseExerciseMeta, extractUserQuery, listExercises, print helpers
├── scenarios/
│   ├── index.ts             # Registry (register, getScenario, listScenarios)
│   ├── ecommerce.ts         # class EcommerceScenario extends Scenario
│   ├── library.ts           # class LibraryScenario extends Scenario
│   └── ...                  # one file per scenario
exercices/
├── 001-nombre-commandes-par-client.sql
├── 002-top-5-aeroports-depart.sql
└── ...                      # NNN-slug.sql
```

Each scenario is a **class** that extends the abstract `Scenario` base class (`src/scenario.ts`).
A scenario contains a **`DatabaseAdapter`** — the common interface for all DB engines.

- It creates a `DatabaseAdapter` in `setup()` (SQLiteAdapter, PostgreSQLAdapter, FileAdapter, etc.)
- It seeds the data in `setup()`
- It exposes the adapter via `getAdapter()`
- It cleans up in `dispose()` (delegates to the adapter)

`src/index.ts` is the **single entry point** for both playground and exercise modes. It detects the mode from the CLI argument: if it ends with `.sql` it's an exercise, otherwise it's a scenario name for the playground. It loads the scenario by name, calls `setup()`, gets the `DatabaseAdapter`, and runs user queries through the adapter interface. It never touches engine-specific APIs (`bun:sqlite`, `Bun.SQL`, etc.).

### Adapters

- **`SQLiteAdapter`** — wraps `bun:sqlite` `Database`. Creates an in-memory DB with `PRAGMA foreign_keys = ON` by default. Exposes `.db` for direct access during seeding (`.prepare()`, `.query()`, etc.)
- **`PostgreSQLAdapter`** — wraps `Bun.SQL` with a `postgres://` connection string. Falls back to `DATABASE_URL` / `POSTGRES_URL` env vars if no URL is provided.
- **`FileAdapter`** — loads one or more `.sql` files into a backing adapter (SQLite by default, or any other `DatabaseAdapter`). Useful for scenarios seeded from SQL dumps instead of faker.

### How it works

**Playground mode** — `src/index.ts` loads a scenario, calls `setup()` to initialize the adapter & seed the DB, then reads and executes `playground.sql` through the `DatabaseAdapter` interface. The process watches `playground.sql` with `fs.watch` — every save re-executes all queries instantly (no restart needed, DB stays in memory). `playground.sql` is gitignored and gets auto-created on first run.

**Exercise mode** — When the argument ends with `.sql`, `src/index.ts` parses the exercise file metadata (`-- 📊 Scénario :`) to auto-load the matching scenario, then watches the exercise file for changes. The user writes their SQL below the `✏️` marker.

Each scenario is in `src/scenarios/<name>.ts`. The block comment `/* */` at the top describes the dataset introduction, the schema, and the relations.

### Exercises

Each exercise is a `.sql` file in the `exercices/` directory. The file contains:
1. **Metadata** in comment headers: title, scenario name, difficulty
2. **Énoncé** — the problem statement (in French)
3. **Aide** (optional) — a hint for harder exercises, never the solution
4. **Output attendu** — the expected columns and shape of the result
5. **Marker** `✏️ Écris ta requête ci-dessous :` — the user writes their SQL below this line

The user never needs to specify which scenario to load — the runner reads it from the exercise file.

### Running

```sh
bun src/index.ts ecommerce                                     # playground mode — watches playground.sql
bun src/index.ts                                               # list scenarios + exercises
bun run exercice exercices/001-nombre-commandes-par-client.sql  # exercise mode
bun run play ecommerce                                         # playground mode (via script)
```

## Skills

### Adding a new scenario (SQLite)

1. Create a new file `src/scenarios/my-scenario.ts`
2. Start the file with a `/* */` block comment containing:
   - The scenario name (must match the filename without `.ts`)
   - A short description of the dataset
   - The full schema (`## Schema`) with tables, columns, types, and constraints
   - A relations diagram (`## Relations`) showing FK links in ASCII
   - **No** Practice Goals or Example Queries — keep it to intro + schema + relations only
3. Create a class extending `Scenario` with `name`, `protected adapter`, and `setup()`
4. Use `SQLiteAdapter` from `src/adapters/index.ts` — it creates an in-memory DB with foreign keys enabled
5. Use `@faker-js/faker` to generate realistic data
6. Register it in `src/scenarios/index.ts`: import, instantiate, and call `register()`

Template:

```ts
// src/scenarios/my-scenario.ts
/*
 * 🏷️ My Scenario Title
 *
 * Short description of what this dataset represents.
 *
 * ## Schema
 *
 * TABLE_A — Description of what this table holds.
 *   id, col1, col2
 *
 * TABLE_B — Description of this table.
 *   id, table_a_id FK→table_a, col3
 *
 * ## Relations
 *
 *   table_a ←── table_b
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class MyScenario extends Scenario {
  readonly name = "my-scenario";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    sqlite.db.run(`CREATE TABLE table_a (...)`);
    sqlite.db.run(`CREATE TABLE table_b (...)`);

    // Use faker + sqlite.db.prepare() to insert data
  }
}

export default MyScenario;
```

Then in `src/scenarios/index.ts`, add:
```ts
import MyScenario from "./my-scenario.ts";
// ... inside the registration block:
register(new MyScenario());
```

### Adding a new exercise

1. Create a new file `exercices/NNN-slug.sql` where `NNN` is the next number (zero-padded to 3 digits) and `slug` is a short kebab-case description.
2. Follow the **exact** template below — all text in French:
3. The `📊 Scénario` value must match an existing scenario name exactly.
4. Difficulty goes from ⭐ (1/5) to ⭐⭐⭐⭐⭐ (5/5).
5. The `## Aide` section is optional — include it only for ⭐⭐⭐+ exercises. Give a hint, **never** the solution.
6. The `## Output attendu` must describe the expected columns and the shape of the result (number of rows, sort order). Since data is randomly generated by faker, use example values to illustrate the format but add a parenthetical note describing the actual shape (e.g. "20 lignes — une par action, trié par avg DESC").
7. **Never** include the solution query.

Template:

```sql
-- exercices/NNN-my-exercise.sql
-- ============================================
-- 🎯 Exercice : Titre de l'exercice
-- 📊 Scénario : scenario-name
-- 🔥 Difficulté : ⭐⭐ (2/5)
-- ============================================
--
-- ## Énoncé
--
-- Description claire de ce qu'on demande. Quelles tables interroger,
-- quels calculs faire, quel tri appliquer, combien de résultats.
--
-- ## Aide
--
-- 💡 Un indice pour guider sans donner la réponse.
--    (section optionnelle — seulement pour ⭐⭐⭐+)
--
-- ## Output attendu
--
-- col_a      | col_b     | col_c
-- -----------+-----------+------
-- example    | value     | 42
-- ...        | ...       | ...
--
-- (description du nombre de lignes, du tri, etc.)
--
-- ✏️ Écris ta requête ci-dessous :

```

Run an exercise:
```sh
bun run exercice exercices/NNN-my-exercise.sql
```

### Adding a scenario with a different DB engine

A scenario can use any database — it just needs to extend `Scenario` and set `this.adapter` to a `DatabaseAdapter` in `setup()`. The adapter handles all engine-specific logic.

Available adapters:
- **`SQLiteAdapter`** — in-memory SQLite (default). Access raw `bun:sqlite` DB via `sqlite.db` for `.prepare()` etc.
- **`PostgreSQLAdapter`** — connects to PostgreSQL via `Bun.SQL`. Pass a `postgres://` URL or rely on env vars.
- **`FileAdapter`** — loads `.sql` seed files into a backing adapter (SQLite by default).

Example with PostgreSQL:
```ts
import { Scenario } from "../scenario.ts";
import { PostgreSQLAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";

class MyPgScenario extends Scenario {
  readonly name = "my-pg-scenario";
  protected adapter!: DatabaseAdapter;

  async setup() {
    const pg = new PostgreSQLAdapter("postgres://user:pass@localhost:5432/mydb");
    this.adapter = pg;
    await pg.exec(`CREATE TABLE ...`);
    // seed data...
  }
}
```

Example with FileAdapter (load SQL dump into SQLite):
```ts
import { Scenario } from "../scenario.ts";
import { FileAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";

class MyFileScenario extends Scenario {
  readonly name = "my-file-scenario";
  protected adapter!: DatabaseAdapter;

  async setup() {
    const file = new FileAdapter(["./data/schema.sql", "./data/seed.sql"]);
    this.adapter = file;
    await file.init();
  }
}
```
