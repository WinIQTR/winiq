# socceraction-vaep (V4 foundation)

MIT-inspired offline path from [ML-KULeuven/socceraction](https://github.com/ML-KULeuven/socceraction).

## What this ships

- StatsBomb open-data **shaped** event types
- SPADL-ish normalizer stub (`pass` / `cross` / `dribble` / `shot` / …)
- Deterministic **12×8 foundation xT** grid (demo only)
- Bundled offline sample: `src/modules/socceraction-vaep/fixtures/sample-possession.json`
- Member gate: live matches → “insight coming” (no invented scores)
- Admin: `/admin/data-centre/vaep`

## What this does not do

- Call API-Football / burn Free quota
- Scrape Sofascore / Understat
- Train or serve full VAEP models (`vaep.status = foundation_pending`)
- Attach fake VAEP/xT to live WinIQ matches without offline events

## Verify

```powershell
npm run test:socceraction-vaep-v4
```
