import "dotenv/config";

import { prisma } from "@/lib/prisma";
import {
  refreshSeriNotlarCache,
  SERI_NOTLAR_CACHE_PATH,
} from "@/lib/seri-notlar/refresh";

async function main() {
  const log = await refreshSeriNotlarCache();
  console.log("Seri Notlar cache refresh");
  console.table({
    Generated: log.generatedAt,
    Version: log.version,
    Processed: log.processed,
    Missing: log.missing,
    Errors: log.errors.length,
    Path: SERI_NOTLAR_CACHE_PATH,
  });
  if (log.errors.length) {
    for (const err of log.errors.slice(0, 10)) {
      console.error(`  match ${err.matchId}: ${err.message}`);
    }
    process.exitCode = 2;
  }
}

main()
  .catch((error: unknown) => {
    console.error("Seri Notlar refresh failed.");
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
