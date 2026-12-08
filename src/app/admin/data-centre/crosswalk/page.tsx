import { AdminMetric, AdminPageHeader, adminUiStyles } from "@/components/admin-ui";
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
      <AdminPageHeader
        eyebrow="VERİ"
        title="Entity crosswalk"
        subtitle={`API-Football odaklı kimlik köprüsü — yerel seed + config overlay. Toplu API refetch yok. Sürüm ${registry.version}.`}
        actions={[{ href: "/admin/data-centre", label: "← Veri merkezi" }]}
        metric={
          <AdminMetric
            value={registry.size}
            label={`${teamCount} takım · ${competitions.length} lig`}
            tone="info"
          />
        }
      />

      <div className={adminUiStyles.stack}>
        <article className={adminUiStyles.section}>
          <h2 className={adminUiStyles.sectionTitle}>İsim / alias ara</h2>
          <p className={adminUiStyles.sectionSubtitle}>
            Reep tarzı normalizer: diakritik, FC/AS önekleri, soft alias.
          </p>
          <form method="get" className="admin-inline-form">
            <input
              name="q"
              defaultValue={q}
              placeholder="örn. Man Utd, Galatasaray, Süper Lig"
            />
            <select name="kind" defaultValue={kind ?? ""}>
              <option value="">Tüm türler</option>
              <option value="team">Takım</option>
              <option value="competition">Lig</option>
            </select>
            <button type="submit" className={adminUiStyles.actionLink}>
              Ara
            </button>
          </form>

          {q && nameHits.length === 0 ? (
            <p className={adminUiStyles.sectionSubtitle}>Eşleşme yok.</p>
          ) : null}

          {nameHits.length > 0 ? (
            <ul className="admin-result-list">
              {nameHits.map((hit) => (
                <li key={`${hit.entity.id}-${hit.matchedAs}`}>
                  <strong>{hit.entity.name}</strong>{" "}
                  <span>
                    ({hit.entity.kind} · skor {hit.score} · “{hit.matchedAs}”)
                  </span>
                  <div>
                    api_football={hit.entity.externalIds.api_football ?? "—"} ·
                    tm={hit.entity.externalIds.transfermarkt ?? "—"} · fbref=
                    {hit.entity.externalIds.fbref ?? "—"}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </article>

        <article className={adminUiStyles.section}>
          <h2 className={adminUiStyles.sectionTitle}>Provider ID çöz</h2>
          <p className={adminUiStyles.sectionSubtitle}>
            Bir kaynaktaki ID → api_football / diğer anahtarlar (batch resolve
            çekirdeği).
          </p>
          <form method="get" className="admin-inline-form">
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
            />
            <select name="kind" defaultValue={kind ?? ""}>
              <option value="">Tür (ops.)</option>
              <option value="team">Takım</option>
              <option value="competition">Lig</option>
            </select>
            <button type="submit" className={adminUiStyles.actionLink}>
              Çöz
            </button>
          </form>

          {idHit && "entity" in idHit ? (
            <div>
              <strong>{idHit.entity.name}</strong>
              <pre className="admin-code-block">
                {JSON.stringify(idHit.entity.externalIds, null, 2)}
              </pre>
            </div>
          ) : null}

          {idHit && "error" in idHit ? (
            <p className={adminUiStyles.sectionSubtitle}>Sonuç: {idHit.error}</p>
          ) : null}
        </article>

        <article className={adminUiStyles.section}>
          <h2 className={adminUiStyles.sectionTitle}>Kapsanan ligler (seed)</h2>
          <ul className="admin-result-list">
            {competitions.map((c) => (
              <li key={c.id}>
                {c.name}{" "}
                <span>api_football={c.externalIds.api_football ?? "—"}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </PageShell>
  );
}
