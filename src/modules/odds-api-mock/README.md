# odds-api-mock (V4 #10)

OpenAPI-shaped **mock** harness inspired by [odds-api/odds-api](https://github.com/odds-api/odds-api) (`ODDS_API_MOCK=1`).

## Purpose

- Contract-validate a soccer odds snapshot fixture
- Map → WinIQ `OddsQuote[]`
- Run bookmaker comparison (`oran sapması`) without network or paid vendors

## Not for production feed

Live odds remain **API-Football + Neon**. This module never calls `api.odds-api.net`.

## Verify

```powershell
$env:ODDS_API_MOCK="1"
npm run test:odds-api-mock-v4
npm run test:odds-research
```

Admin: `/admin/data-centre/odds-api-mock`
