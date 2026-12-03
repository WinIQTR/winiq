import { requireAdmin } from "@/lib/auth-session";
import {
  handleOddsResearchArchiveGet,
  handleOddsResearchArchivePost,
} from "@/lib/odds-research-archive-http";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  await requireAdmin();
  return handleOddsResearchArchiveGet({ request });
}

export async function POST(request: Request) {
  await requireAdmin();
  return handleOddsResearchArchivePost({
    request,
    redirectBase: "/admin/odds-research",
  });
}
