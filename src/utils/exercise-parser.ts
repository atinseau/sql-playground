// ---------------------------------------------------------------------------
// Exercise file parser — extract metadata, sections, and user query
// ---------------------------------------------------------------------------

import path from "node:path";
import { BOLD, CYAN, DIM, RESET, YELLOW } from "./display.ts";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ExerciseMeta {
  title: string;
  scenario: string;
  difficulty: string;
  enonce: string;
  aide: string | null;
  expectedOutput: string;
}

// ---------------------------------------------------------------------------
// Parse exercise file metadata + sections
// ---------------------------------------------------------------------------

export function parseExerciseMeta(raw: string): ExerciseMeta {
  const lines = raw.split("\n");

  let title = "";
  let scenario = "";
  let difficulty = "";

  // Extract metadata from comment header lines
  for (const line of lines) {
    const trimmed = line.replace(/^--\s?/, "").trim();

    if (trimmed.startsWith("🎯 Exercice :")) {
      title = trimmed.replace("🎯 Exercice :", "").trim();
    } else if (trimmed.startsWith("📊 Scénario :")) {
      scenario = trimmed.replace("📊 Scénario :", "").trim();
    } else if (trimmed.startsWith("🔥 Difficulté :")) {
      difficulty = trimmed.replace("🔥 Difficulté :", "").trim();
    }
  }

  // Extract sections
  const enonce = extractSection(raw, "## Énoncé", [
    "## Aide",
    "## Output attendu",
    "## Expected Output",
    "✏️",
  ]);
  const aide =
    extractSection(raw, "## Aide", [
      "## Output attendu",
      "## Expected Output",
      "✏️",
    ]) || null;
  const expectedOutput =
    extractSection(raw, "## Output attendu", ["✏️"]) ||
    extractSection(raw, "## Expected Output", ["✏️"]);

  return { title, scenario, difficulty, enonce, aide, expectedOutput };
}

// ---------------------------------------------------------------------------
// Extract a section between a header and the next stop-header
// ---------------------------------------------------------------------------

function extractSection(
  raw: string,
  sectionHeader: string,
  stopHeaders: string[],
): string {
  const lines = raw.split("\n");
  let capturing = false;
  const captured: string[] = [];

  for (const line of lines) {
    const stripped = line.replace(/^--\s?/, "").trim();

    if (stripped.startsWith(sectionHeader)) {
      capturing = true;
      continue;
    }

    if (capturing) {
      const shouldStop = stopHeaders.some((h) => stripped.startsWith(h));
      if (shouldStop) break;
      // Strip leading "-- " comment prefix
      const content = line.replace(/^-- ?/, "");
      captured.push(content);
    }
  }

  // Trim leading/trailing blank lines
  while (captured.length > 0 && captured[0]!.trim() === "") captured.shift();
  while (captured.length > 0 && captured[captured.length - 1]!.trim() === "")
    captured.pop();

  return captured.join("\n");
}

// ---------------------------------------------------------------------------
// Extract user query (everything after the ✏️ marker, outside comments)
// ---------------------------------------------------------------------------

export function extractUserQuery(raw: string): string {
  const marker = "✏️";
  const idx = raw.lastIndexOf(marker);
  if (idx === -1) return "";

  // Find the end of the marker line
  const afterMarker = raw.substring(idx);
  const newlineIdx = afterMarker.indexOf("\n");
  if (newlineIdx === -1) return "";

  const querySection = afterMarker.substring(newlineIdx + 1).trim();

  // Filter out comment-only lines and get actual SQL
  const statements = querySection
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

  return statements.join(";\n");
}

// ---------------------------------------------------------------------------
// List available exercise files
// ---------------------------------------------------------------------------

export async function listExercises(): Promise<void> {
  const glob = new Bun.Glob("exercices/*.sql");
  const files: string[] = [];

  for await (const file of glob.scan(".")) {
    files.push(file);
  }

  files.sort();

  if (files.length === 0) {
    console.log("\n⚠️  No exercises found in exercices/ directory.\n");
    return;
  }

  console.log(`\n${BOLD}📋 Exercices disponibles :${RESET}\n`);

  for (const file of files) {
    const raw = await Bun.file(file).text();
    const meta = parseExerciseMeta(raw);
    const name = file.replace("exercices/", "").replace(".sql", "");
    console.log(
      `  ${DIM}${name}${RESET}  ${YELLOW}${meta.difficulty}${RESET}  ${meta.title} ${DIM}(${meta.scenario})${RESET}`,
    );
  }

  console.log(
    `\n${DIM}💡 Usage: bun run exercice exercices/<file>.sql${RESET}\n`,
  );
}

// ---------------------------------------------------------------------------
// Print exercise header — title + clickable link to scenario file
// ---------------------------------------------------------------------------

export function printExerciseHeader(meta: ExerciseMeta): void {
  const scenarioFile = path.resolve(`src/scenarios/${meta.scenario}.ts`);
  const link = `\x1b]8;;file://${scenarioFile}\x1b\\${DIM}src/scenarios/${meta.scenario}.ts${RESET}\x1b]8;;\x1b\\`;

  console.log("");
  console.log(`${BOLD}${CYAN}╔${"═".repeat(58)}╗${RESET}`);
  console.log(`${BOLD}${CYAN}║${RESET}  🎯 ${BOLD}${meta.title}${RESET}`);
  console.log(`${BOLD}${CYAN}║${RESET}  ${link}`);
  console.log(`${BOLD}${CYAN}╚${"═".repeat(58)}╝${RESET}`);
}
