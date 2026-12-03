/** API-Football bookmaker ids ingested into WinIQ odds (others are skipped). */
export const PREFERRED_BOOKMAKERS = [
  { apiId: 8, name: "Bet365" },
  { apiId: 4, name: "Pinnacle" },
  { apiId: 32, name: "Betano" },
  { apiId: 7, name: "William Hill" },
  { apiId: 1, name: "10Bet" },
  { apiId: 16, name: "Unibet" },
  { apiId: 3, name: "Betfair" },
  { apiId: 2, name: "Marathonbet" },
  { apiId: 11, name: "1xBet" },
] as const;

export const PREFERRED_BOOKMAKER_IDS: ReadonlySet<number> = new Set(
  PREFERRED_BOOKMAKERS.map((book) => book.apiId),
);

/** Lower number = higher priority when ranking quotes. */
export const BOOKMAKER_PRIORITY = new Map<number, number>([
  [4, 1], // Pinnacle
  [8, 2], // Bet365
  [32, 3], // Betano
  [7, 4], // William Hill
  [16, 5], // Unibet
  [3, 6], // Betfair
  [1, 7], // 10Bet
  [2, 8], // Marathonbet
  [11, 9], // 1xBet
]);

export const PREFERRED_BOOKMAKER_NAMES = PREFERRED_BOOKMAKERS.map(
  (book) => book.name,
);
