import Link from "next/link";

import {
  ACTIVE_COMPETITIONS,
  sortLeaguesByCompetitionPriority,
} from "@/config/competitions";

export type ProfessionalLeagueOption = {
  id: number;
  name: string;
  apiId: number;
};

type ProfessionalLeagueTabsProps = {
  view: string;
  selectedLeagueId: number;
  leagues: ProfessionalLeagueOption[];
  className?: string;
  /** Extra query string (without leading &) kept when switching leagues, e.g. week=1&team=12 */
  preserveQuery?: string;
};

/**
 * Shared horizontal league chip row for /member/professional tabs.
 * No "Tümü" chip — order and default come from ACTIVE_COMPETITIONS (EPL first).
 */
export function ProfessionalLeagueTabs({
  view,
  selectedLeagueId,
  leagues,
  className,
  preserveQuery = "",
}: ProfessionalLeagueTabsProps) {
  const ordered = sortLeaguesByCompetitionPriority(leagues);
  const suffix = preserveQuery ? `&${preserveQuery}` : "";

  return (
    <nav className={className} aria-label="Lig seçimi">
      {ordered.map((league) => {
        const meta = ACTIVE_COMPETITIONS.find(
          (item) => item.apiId === league.apiId,
        );
        return (
          <Link
            data-active={league.id === selectedLeagueId}
            href={`/member/professional?view=${view}&league=${league.id}${suffix}`}
            key={league.id}
          >
            {meta?.shortName ?? league.name.slice(0, 3).toUpperCase()}
            <span>{league.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}
