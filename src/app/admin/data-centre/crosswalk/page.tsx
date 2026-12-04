import Link from "next/link";

import { PageShell } from "@/components/page-shell";
import { requireAdmin } from "@/lib/auth-session";
import { getEntityCrosswalk } from "@/lib/entity-crosswalk";
import {
  isKnownProvider,
  type CrosswalkProvider,
  type EntityKind,
} from "@/modules/entity-crosswalk";

type SearchParams = {
  q?: string | string[];
  provider?: string | string[];
  id?: string | string[];
  kind?: string | string[];
};

function one(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function EntityCrosswalkAdminPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  await requireAdmin();

  const params = (await searchParams) ?? {};
  const q = one(params.q).trim();
  const providerRaw = one(params.provider).trim() || "api_football";
  const id = one(params.id).trim();
  const kindRaw = one(params.kind).trim();
  const kind =
    kindRaw === "team" || kindRaw === "competition"
      ? (kindRaw as EntityKind)
      : undefined;

  const registry = await getEntityCrosswalk();

  const nameHits = q
    ? registry.searchByName(q, { kind, limit: 12 })
    : [];

  const provider = isKnownProvider(providerRaw)
    ? (providerRaw as CrosswalkProvider)
    : null;

  const idHit =
    provider && id
      ? registry.resolve({ provider, id, kind })
      : null;

  const competitions = registry.list("competition");
  const teamCount = registry.list("team").length;

  return (
    <PageShell>
      <header className="topbar dashboard-topbar">
        <div>
          <p className="eyebrow">VERİ</p>
          <h1>Entity crosswalk</h1>
          <p className="subtitle">
            API-Football odaklı kimlik köprüsü — yerel seed + config overlay.
            Toplu API refetch yok. Sürüm {registry.version} · {registry.size}{" "}
            kayıt ({teamCount} takım · {competitions.length} lig).
          </p>
        </div>
        <Link className="member-plan-link" href="/admin/data-centre">
          ← Veri merkezi
        </Link>
      </header>

      <section style={{ padding: "0 24px 16px", display: "grid", gap: 16 }}>
        <article className="admin-card">
          <h2>İsim / alias ara</h2>
          <p className="admin-description">
            Reep tarzı normalizer: diakritik, FC/AS önekleri, soft alias.
          </p>
          <form method="get" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <input
              name="q"
              defaultValue={q}
              placeholder="örn. Man Utd, Galatasaray, Süper Lig"
              style={{ minWidth: 220, flex: 1 }}
            />
            <select name="kind" defaultValue={kind ?? ""}>
              <option value="">Tüm türler</option>
              <option value="team">Takım</option>
              <option value="competition">Lig</option>
            </select>
            <button type="submit" className="member-plan-link">
              Ara
            </button>
          </form>

          {q && nameHits.length === 0 ? (
            <p className="admin-description" style={{ marginTop: 12 }}>
              Eşleşme yok.
            </p>
          ) : null}

          {nameHits.length > 0 ? (
            <ul style={{ marginTop: 12, paddingLeft: 18 }}>
              {nameHits.map((hit) => (
                <li key={`${hit.entity.id}-${hit.matchedAs}`}>
                  <strong>{hit.entity.name}</strong>{" "}
                  <span className="admin-description">
                    ({hit.entity.kind} · skor {hit.score} · “{hit.matchedAs}”)
                  </span>
                  <div className="admin-description">
                    api_football={hit.entity.externalIds.api_football ?? "—"} ·
                    tm={hit.entity.externalIds.transfermarkt ?? "—"} · fbref=
                    {hit.entity.externalIds.fbref ?? "—"}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </article>

        <article className="admin-card">
          <h2>Provider ID çöz</h2>
          <p className="admin-description">
            Bir kaynaktaki ID → api_football / diğer anahtarlar (batch resolve
            çekirdeği).
          </p>
          <form method="get" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <select name="provider" defaultValue={providerRaw}>
              <option value="api_football">api_football</option>
              <option value="transfermarkt">transfermarkt</option>
              <option value="fbref">fbref</option>
              <option value="clubelo">clubelo</option>
              <option value="wikidata">wikidata</option>
              <option value="fotmob">fotmob</option>
              <option value="winiq">winiq</option>
            </select>
            <input
              name="id"
              defaultValue={id}
              placeholder="örn. 645 veya 141"
              style={{ minWidth: 140 }}
            />
            <select name="kind" defaultValue={kind ?? ""}>
              <option value="">Tür (ops.)</option>
              <option value="team">Takım</option>
              <option value="competition">Lig</option>
            </select>
            <button type="submit" className="member-plan-link">
              Çöz
            </button>
          </form>

          {idHit && "entity" in idHit ? (
            <div style={{ marginTop: 12 }}>
              <strong>{idHit.entity.name}</strong>
              <pre
                style={{
                  marginTop: 8,
                  padding: 12,
                  overflow: "auto",
                  fontSize: 13,
                  background: "rgba(15, 23, 42, 0.04)",
                  borderRadius: 8,
                }}
              >
                {JSON.stringify(idHit.entity.externalIds, null, 2)}
              </pre>
            </div>
          ) : null}

          {idHit && "error" in idHit ? (
            <p className="admin-description" style={{ marginTop: 12 }}>
              Sonuç: {idHit.error}
            </p>
          ) : null}
        </article>

        <article className="admin-card">
          <h2>Kapsanan ligler (seed)</h2>
          <ul style={{ paddingLeft: 18 }}>
            {competitions.map((c) => (
              <li key={c.id}>
                {c.name}{" "}
                <span className="admin-description">
                  api_football={c.externalIds.api_football ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </PageShell>
  );
}
