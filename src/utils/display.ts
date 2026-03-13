// ---------------------------------------------------------------------------
// ANSI color codes & shared display helpers
// ---------------------------------------------------------------------------

export const RESET = "\x1b[0m";
export const BOLD = "\x1b[1m";
export const DIM = "\x1b[2m";
export const CYAN = "\x1b[36m";
export const YELLOW = "\x1b[33m";
export const GREEN = "\x1b[32m";
export const MAGENTA = "\x1b[35m";
export const RED = "\x1b[31m";

export function separator(length = 60): string {
  return "─".repeat(length);
}

export function printTableList(
  tables: { name: string }[],
  countFn: (name: string) => Promise<number>,
): Promise<void> {
  return (async () => {
    console.log(`\n${BOLD}📊 Tables:${RESET}`);
    for (const t of tables) {
      const count = await countFn(t.name);
      console.log(`   • ${t.name} ${DIM}(${count} rows)${RESET}`);
    }
  })();
}
