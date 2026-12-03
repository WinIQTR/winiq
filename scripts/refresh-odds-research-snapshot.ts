import "dotenv/config";

import {
  loadOddsResearchBoard,
  writeOddsResearchSnapshot,
} from "@/modules/odds-research";

async function main() {
  const board = await loadOddsResearchBoard({
    // resolveOddsResearchDaysAhead reads ODDS_RESEARCH_DAYS_AHEAD (default 60).
    filters: { timeScope: "future" },
  });

  await writeOddsResearchSnapshot(board);

  console.log(
    JSON.stringify(
      {
        ok: true,
        generatedAt: board.generatedAt.toISOString(),
        rows: board.rows.length,
        coverageNotes: board.coverageNotes,
        minBookmakers: board.config.minBookmakers,
      },
      null,
      2,
    ),
  );
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
});
