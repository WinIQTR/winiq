import "dotenv/config";

import {
  loadOddsResearchBoard,
  writeOddsResearchSnapshot,
} from "@/modules/odds-research";

async function main() {
  const board = await loadOddsResearchBoard({
    daysAhead: Number.parseInt(process.env.ODDS_RESEARCH_DAYS_AHEAD ?? "14", 10) || 14,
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
