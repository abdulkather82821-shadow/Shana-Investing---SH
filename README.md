# Shana Investing

**Play the market. Master the money. Understand the risk.**

A market strategy game with virtual money, plus money-education tools for first-time Indian investors.

> The market is **simulated**: invented companies, indices and prices. No NSE/BSE data is used, no real
> order can be placed, and nothing has monetary value. See
> [why live prices are not used](docs/MARKET_DATA_PROVIDER_REPORT.md).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit, database-policy and API tests
npm run test:e2e   # browser workflows; needs the dev server running
npm run build
```

With no configuration, accounts are encrypted in the browser. `.env.example` lists the optional
Supabase (cloud accounts) and AI model settings. For Supabase, apply `supabase/migrations`.

## How the game works

- **Account:** ₹1,00,000 virtual cash. A saved game is its seed, settings and your actions; cash
  ledger, holdings and trades are recalculated from these, so they always reconcile.
- **Clock:** 375 one-minute steps from 09:15 to 15:30 IST, weekends and holidays skipped, short
  Muhurat session. Sim calendar starts in 2031. Edit holidays in `src/game/market.ts`.
- **Execution:** buys pay the ask, sells get the bid. Market and stop orders add slippage of 0.1% per
  ₹1 crore (maximum 0.5%) and fill from the next minute. Limit orders fill at the limit or better.
  Orders last one day. Funds fill at the closing NAV. No short selling or margin. Sale cash is usable
  at once (real settlement takes a day). No dividends or corporate actions.
- **Charges:** configurable per account. Defaults are illustrative delivery rates.
- **Progress:** XP comes from lessons and discipline missions, never from trade count.
- **Modes:** career, two portfolio challenges, four hypothetical crisis scenarios.
- **Multiplayer:** result codes that the receiver's app replays to recompute the score.
- **Mentor:** rule-based, labelled Fact / Calculation / Estimate / Hypothetical; optional AI model.

Engine code is in `src/game/`.

## Not built, and why

| Item | Reason |
| --- | --- |
| Live NSE/BSE mode, WebSocket feed, exchange adapter | Not permitted for a virtual-trading game without written permission |
| Historical replay | Needs licensed data at least 30 days old |
| Server-side orders, ledger and leaderboard; separate database tables | Game state is one per-user document. It is computed in the browser, so a determined player can alter it |
| Live head-to-head multiplayer | Needs that server; result codes are friendly competition only |
| Roles, admin screens, Redis, background jobs, server logging, backups | Nothing server-side needs them yet; backups are a setting of the hosting database |
| Independent security review | Tests cover access rules and input checks only |

Before any competitive or prize use, orders must move to a server. Do not add prizes without legal advice.
