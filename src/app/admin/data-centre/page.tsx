import Link from "next/link";

import { PageShell } from "@/components/page-shell";
import { requireAdmin } from "@/lib/auth-session";

const links = [
  { href: "/fixtures", title: "Fikstürler", desc: "Haftalık maçlar, skorlar, detay." },
  { href: "/teams", title: "Takımlar", desc: "Puan durumu ve takım verileri." },
  { href: "/players", title: "Oyuncular", desc: "Kadro ve oyuncu istatistikleri." },
  { href: "/top-scorers", title: "Gol krallığı", desc: "Sezon golcüleri." },
  { href: "/admin/data-coverage", title: "Veri kapsamı", desc: "Import ve lig kapsama durumu." },
  {
    href: "/admin/data-centre/crosswalk",
    title: "Entity crosswalk",
    desc: "API-Football kimlik köprüsü / alias (Reep tarzı, yerel).",
  },
  {
    href: "/admin/data-centre/vaep",
    title: "VAEP / xT foundation",
    desc: "socceraction offline StatsBomb → SPADL → xT örnek (API kotası yok).",
  },
  {
    href: "/admin/data-centre/odds-api-mock",
    title: "odds-api mock harness",
    desc: "OpenAPI mock fixture → oran sapması test (ücretli vendor yok).",
  },
] as const;

export default async function AdminDataCentrePage() {
  await requireAdmin();

  return (
    <PageShell>
      <header className="topbar dashboard-topbar">
        <div>
          <p className="eyebrow">VERİ</p>
          <h1>Veri merkezi</h1>
          <p className="subtitle">Fikstür, takım, oyuncu ve kapsam — tek giriş.</p>
        </div>
      </header>

      <section className="admin-grid" style={{ padding: "0 24px 32px" }}>
        {links.map((item) => (
          <article className="admin-card" key={item.href}>
            <h2>{item.title}</h2>
            <p className="admin-description">{item.desc}</p>
            <Link className="member-plan-link" href={item.href}>
              Aç →
            </Link>
          </article>
        ))}
      </section>
    </PageShell>
  );
}
