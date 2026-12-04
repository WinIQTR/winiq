import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { MemberScoresBoard } from "@/components/member-scores-board";
import { requireMember } from "@/lib/auth-session";
import {
  loadNeonScoresBoard,
  parseScoresRange,
  parseScoresSlate,
} from "@/modules/golazo-scores";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = {
  range?: string | string[];
  slate?: string | string[];
  league?: string | string[];
};

function one(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function MemberScoresPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const user = await requireMember();
  const params = (await searchParams) ?? {};
  const range = parseScoresRange(one(params.range));
  const slate = parseScoresSlate(one(params.slate));
  const leagueRaw = one(params.league).trim();
  const leagueApiId =
    leagueRaw && /^\d+$/.test(leagueRaw) ? Number(leagueRaw) : null;

  const board = await loadNeonScoresBoard({
    range,
    slate,
    leagueApiId,
  });

  return (
    <main className={member.shell}>
      <MemberPortalHeader plan={user.plan} active="scores" memberName={user.name} />
      <div className={member.page}>
        <MemberScoresBoard board={board} />
      </div>
    </main>
  );
}
