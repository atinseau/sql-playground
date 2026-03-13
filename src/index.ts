import { watch } from "fs";
import { getScenario, listScenarios } from "./scenarios/index.ts";
import type { DatabaseAdapter } from "./adapters/database-adapter.ts";
import { BOLD, DIM, RED, RESET, YELLOW, separator, printTableList } from "./utils/display.ts";
import { parseStatements, executeStatements } from "./utils/sql.ts";
import {
  parseExerciseMeta,
  extractUserQuery,
  listExercises,
  printExerciseHeader,
} from "./utils/exercise-parser.ts";

// ---------------------------------------------------------------------------
// CLI argument parsing
// ---------------------------------------------------------------------------

const arg = process.argv[2];
const MODE = arg?.endsWith(".sql") ? "exercice" : "playground";

// ---------------------------------------------------------------------------
// No argument → show help with both scenario list and exercise list
// ---------------------------------------------------------------------------

if (!arg || arg === "--list") {
  console.log(`\n${BOLD}📋 Scénarios disponibles :${RESET}\n`);
  for (const s of listScenarios()) {
    console.log(`  • ${s.name}`);
  }
  console.log(`\n${DIM}💡 Usage: bun src/index.ts <scenario-name>${RESET}`);
  console.log(`${DIM}   Then edit playground.sql and save to re-run.${RESET}`);

  await listExercises();

  process.exit(0);
}

// ===========================================================================
// EXERCISE MODE
// ===========================================================================

if (MODE === "exercice") {
  const exercisePath: string = arg;

  // Check the file exists
  const exerciseFile = Bun.file(exercisePath);
  if (!(await exerciseFile.exists())) {
    console.error(`\n${RED}❌ Exercise file not found: ${exercisePath}${RESET}\n`);
    process.exit(1);
  }

  const raw = await exerciseFile.text();
  const meta = parseExerciseMeta(raw);

  if (!meta.scenario) {
    console.error(`\n${RED}❌ Could not determine scenario from exercise file.${RESET}`);
    console.error(`   Make sure the file contains: -- 📊 Scénario : <name>\n`);
    process.exit(1);
  }

  // Load the scenario
  let scenario;
  try {
    scenario = getScenario(meta.scenario);
  } catch (e: any) {
    console.error(`\n${RED}❌ ${e.message}${RESET}\n`);
    process.exit(1);
  }

  await scenario.setup();
  const adapter: DatabaseAdapter = scenario.getAdapter();
  const tables = await adapter.listTables();

  async function runExercise() {
    const currentRaw = await Bun.file(exercisePath).text();
    const userQuery = extractUserQuery(currentRaw);

    console.clear();

    printExerciseHeader(meta);

    await printTableList(tables, (name) => adapter.countRows(name));

    console.log("");

    if (!userQuery) {
      console.log(
        `${YELLOW}⚠️  Pas encore de requête — écris ta solution en bas du fichier et sauvegarde.${RESET}`,
      );
    } else {
      console.log(separator());
      const statements = parseStatements(userQuery);
      await executeStatements(adapter, statements, { labelPrefix: "📝" });
      console.log(separator());
    }

    console.log(`\n${DIM}👀 Watching ${exercisePath} — save to re-run.${RESET}\n`);
  }

  // Initial run
  await runExercise();

  // Watch for changes and re-run
  let debounce: Timer | null = null;
  watch(exercisePath, () => {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => runExercise(), 100);
  });
}

// ===========================================================================
// PLAYGROUND MODE
// ===========================================================================

if (MODE === "playground") {
  const SCENARIO_NAME = arg || Bun.env.SCENARIO;

  if (!SCENARIO_NAME) {
    // Should not happen (caught above), but just in case
    process.exit(0);
  }

  const scenario = getScenario(SCENARIO_NAME);
  await scenario.setup();
  const adapter: DatabaseAdapter = scenario.getAdapter();
  const tables = await adapter.listTables();

  const playgroundPath = "playground.sql";

  // Ensure playground.sql exists
  if (!(await Bun.file(playgroundPath).exists())) {
    await Bun.write(
      playgroundPath,
      `-- 🏗️ Scenario: ${scenario.name}\n-- Write your SQL queries here. Save to re-run.\n-- Each query must end with a semicolon.\n\n`,
    );
  }

  async function runPlayground() {
    const raw = await Bun.file(playgroundPath).text();
    const content = raw.trim();

    console.clear();
    console.log(`\n${BOLD}🔧 Scenario: ${scenario.name} (${adapter.type})${RESET}`);

    await printTableList(tables, (name) => adapter.countRows(name));

    if (!content) {
      console.log(
        `\n${YELLOW}⚠️  playground.sql is empty — add some queries and save.${RESET}\n`,
      );
      return;
    }

    const statements = parseStatements(content);

    if (statements.length === 0) {
      console.log(
        `\n${YELLOW}⚠️  playground.sql has no queries — add some and save.${RESET}\n`,
      );
      return;
    }

    console.log("\n" + separator());
    await executeStatements(adapter, statements);
    console.log("\n" + separator());
    console.log(`\n${DIM}👀 Watching playground.sql — save to re-run.${RESET}\n`);
  }

  // Initial run
  await runPlayground();

  // Watch for changes and re-run
  let debounce: Timer | null = null;
  watch(playgroundPath, () => {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => runPlayground(), 100);
  });
}
