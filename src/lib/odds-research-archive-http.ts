import { NextResponse } from "next/server";

import {
  parseOddsResearchFilters,
  resolveOddsResearchBoard,
} from "@/lib/odds-research-page";
import {
  appendOddsResearchArchive,
  buildArchiveEntry,
  buildArchiveExportPayload,
  listOddsResearchArchives,
} from "@/modules/odds-research";

function paramsFromSearch(url: URL): Record<string, string | string[] | undefined> {
  const out: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    out[key] = value;
  }
  return out;
}

async function paramsFromForm(
  request: Request,
): Promise<Record<string, string | string[] | undefined>> {
  const form = await request.formData();
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

export async function handleOddsResearchArchivePost(options: {
  request: Request;
  redirectBase: string;
}) {
  const params = await paramsFromForm(options.request);
  const note = typeof params.note === "string" ? params.note : null;
  const filters = parseOddsResearchFilters(params);
  const { board } = await resolveOddsResearchBoard({ filters });
  const entry = buildArchiveEntry({ board, filters, note });
  const result = await appendOddsResearchArchive(entry);

  const redirectUrl = new URL(options.redirectBase, options.request.url);
  for (const [key, value] of Object.entries(params)) {
    if (key === "note") continue;
    if (typeof value === "string" && value) redirectUrl.searchParams.set(key, value);
  }
  redirectUrl.searchParams.set(
    "archived",
    result.persisted ? "1" : "download-only",
  );
  redirectUrl.searchParams.set("archiveId", entry.id);

  return NextResponse.redirect(redirectUrl, 303);
}

export async function handleOddsResearchArchiveGet(options: {
  request: Request;
}) {
  const url = new URL(options.request.url);
  const archiveId = url.searchParams.get("id");

  if (archiveId) {
    const entries = await listOddsResearchArchives();
    const entry = entries.find((item) => item.id === archiveId);
    if (!entry) {
      return NextResponse.json({ error: "Arşiv bulunamadı" }, { status: 404 });
    }
    const payload = buildArchiveExportPayload(entry);
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${entry.id}.json"`,
      },
    });
  }

  const filters = parseOddsResearchFilters(paramsFromSearch(url));
  const { board } = await resolveOddsResearchBoard({ filters });
  const entry = buildArchiveEntry({
    board,
    filters,
    note: url.searchParams.get("note"),
  });
  const payload = buildArchiveExportPayload(entry);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${entry.id}.json"`,
    },
  });
}
