import Link from "next/link";
import { notFound } from "next/navigation";

import { MemberPortalHeader } from "@/components/member-smart-dashboard";
import member from "@/components/member-smart-dashboard.module.css";
import { TeamFullComparePanel } from "@/components/team-full-compare-panel";
import { translateUiText } from "@/i18n/dictionaries";
import { readAppLocale } from "@/lib/app-locale-server";
import { requireMember } from "@/lib/auth-session";
import { loadTeamFullCompare } from "@/lib/team-full-compare";

import styles from "../member-match.module.css";
import compareStyles from "./compare.module.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type PageProps = {
  params: Promise<{ matchId: string }>;
};

export default async function MemberTeamComparePage({ params }: PageProps) {
  const user = await requireMember();
  const locale = await readAppLocale();
  const tr = (source: string) => translateUiText(source, locale);

  const resolved = await params;
  const matchId = Number(resolved.matchId);
  if (!Number.isInteger(matchId) || matchId <= 0) notFound();

  const compare = await loadTeamFullCompare(matchId);
  if (!compare) notFound();

  return (
    <main className={`${member.shell} member-plan-${user.plan.toLowerCase()}`}>
      <MemberPortalHeader plan={user.plan} active="home" memberName={user.name} />
      <div className={`${member.page} ${styles.page} ${compareStyles.page}`}>
        <div className={compareStyles.nav}>
          <Link className={styles.back} href={`/member/matches/${matchId}`}>
            ← {tr("Back to match")}
          </Link>
        </div>
        <TeamFullComparePanel compare={compare} />
      </div>
    </main>
  );
}
