import { OddsResearchBoardView } from "@/components/odds-research-board";
import {
  emptyBoardMessage,
  loadOddsResearchBoard,
} from "@/modules/odds-research";

export async function OddsResearchMatchSection({
  matchId,
  matchHrefBase = "/member/matches",
}: {
  matchId: number;
  matchHrefBase?: string;
}) {
  const board = await loadOddsResearchBoard({
    filters: { matchId },
    daysAhead: 60,
  });
  const emptyMessage = emptyBoardMessage(board);

  return (
    <section aria-label="Oran Araştırması">
      <OddsResearchBoardView
        board={board}
        title="Oran Araştırması"
        compact
        filterAction={`${matchHrefBase}/${matchId}`}
        matchHref={(id) => `${matchHrefBase}/${id}`}
        filters={{}}
        leagueOptions={[]}
        marketOptions={[]}
        emptyMessage={emptyMessage}
      />
    </section>
  );
}
