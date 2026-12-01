import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { MemberShortlistTabs } from "@/components/member-shortlist-tabs";
import { LeagueSpecialCouponBoardView } from "@/components/league-special-coupon-board";
import { LeagueSpecialCouponHistoryView } from "@/components/league-special-coupon-history";
import { readAppLocale } from "@/lib/app-locale-server";
import { requireMember } from "@/lib/auth-session";
import {
  buildScoreLookupFromPredictions,
  syncLeagueSpecialCouponHistory,
} from "@/lib/league-special-coupon-history";
import {
  buildLeagueSpecialCouponDualBoard,
  serializeLeagueSpecialCouponDualBoard,
} from "@/lib/league-special-coupons";
import { loadSpecialListPredictions } from "@/lib/special-list";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MemberSpecialCouponPage({
  searchParams,
}: {
  searchParams?: Promise<{ league?: string | string[] }>;
}) {
  const user = await requireMember();
  const locale = await readAppLocale();
  const rawLeague = (await searchParams)?.league;
  const leagueValue = Array.isArray(rawLeague) ? rawLeague[0] : rawLeague;
  const selectedLeagueApiId =
    leagueValue && Number.isFinite(Number(leagueValue))
      ? Number(leagueValue)
      : null;

  const { predictions } = await loadSpecialListPredictions();
  const liveBoard = buildLeagueSpecialCouponDualBoard(predictions);
  const board = serializeLeagueSpecialCouponDualBoard(liveBoard);
  const synced = await syncLeagueSpecialCouponHistory(
    liveBoard,
    buildScoreLookupFromPredictions(predictions),
  );

  return (
    <main className={member.shell}>
      <MemberPortalHeader plan={user.plan} active="special" />
      <div className={member.page}>
        <MemberShortlistTabs active="special-coupon" />
        <LeagueSpecialCouponBoardView
          board={board}
          surface="member"
          selectedLeagueApiId={selectedLeagueApiId}
          basePath="/member/professional/special-coupon"
          matchHref={(matchId) => `/member/matches/${matchId}`}
          locale={locale === "tr" ? "tr" : "en"}
        />
        <LeagueSpecialCouponHistoryView
          coupons={synced.history.coupons}
          summary={synced.history.summary}
          selectedLeagueApiId={selectedLeagueApiId}
          locale={locale === "tr" ? "tr" : "en"}
        />
      </div>
    </main>
  );
}
