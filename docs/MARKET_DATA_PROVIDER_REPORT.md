# Market data provider evaluation

Checked 23 December 2026. This is desk research from public documents, not legal advice.
No provider was contacted, no account was opened and no feed was tested.

## Verdict

**Do not integrate live data.** We found no lawful route to show real-time NSE or BSE
prices in a public virtual-trading game. A licence fee or a different vendor does not
change this. Only written permission from the regulator or exchange could.

## The rules

| Source | What it says |
| --- | --- |
| [SEBI circular, 24 May 2024](https://nsearchives.nseindia.com/content/circulars/COMP62283.pdf) | Real-time price data may be shared with third parties only for orderly market functioning or regulatory needs. |
| [SEBI circular, 8 May 2026](https://www.sebi.gov.in/sebi_data/attachdocs/may-2026/1778242522289.pdf), in force 1 July 2026 | Data for investor education: **30-day lag**, no monetary incentive to participants, legal agreement and audit trail. NISM's simulation lab alone gets a one-day lag. |
| [NSE Data Usage and Data Sharing Policy](https://nsearchives.nseindia.com/web/sites/default/files/inline-files/NSE_Data_Sharing&Usage_Policy.pdf), clause 7.4 | NSE market data "shall not be provided" to apps or websites engaging in online gaming, virtual trading or simulation, or fantasy games. |
| Same policy, clause 7.3 | No redistribution except as the agreement allows. |

## Providers

| Provider | Real-time / WebSocket | Use in this game | Published price |
| --- | --- | --- | --- |
| NSE Data & Analytics (direct) | Yes | Barred by clause 7.4 | [Tariff from 1 April 2026](https://nsearchives.nseindia.com/web/mediaattachment/2026-03/NSE_Pricing_file_-_Domestic_clients_20260309171343.pdf), excluding tax: website snapshot ₹29,20,000 a year; mobile ₹23,45,000 |
| [TrueData](https://www.truedata.in/blog/sebi-norms-on-sharing-real-time-price-data) | REST and WebSocket | Says it supplies no data for gaming, virtual trading or simulation | API on quote |
| [Global Datafeeds](https://globaldatafeeds.in/global-datafeeds-apis/global-datafeeds-apis/pricing-sales/api-pricing/) | WebSocket, 1-second Level 1 | Listed API plans are for personal use; bound by exchange rules | On quote |
| [Zerodha Kite Connect](https://kite.trade/terms/) | Yes | Terms prohibit public display and trading games | ₹500 a month |
| [Upstox](https://upstox.com/developer/api-documentation/api-usage-policy/) | Yes | Private paper trading allowed; showing data to other users is not | Not checked |

## Unresolved (not verified)

- BSE's own policy on games and simulations. Its tariff was seen only through a secondary summary.
- Coverage, rate limits, symbol limits, history depth and authentication for each vendor.
  These were not evaluated in detail because the use is barred first.
- Licensing for index data (NIFTY, SENSEX), government securities and T-bills.
- Whether a private, single-user tool using your own broker API key raises any SEBI
  issue beyond the broker's terms.
- Whether NSE or SEBI would grant an exception on application.

## Options

1. **Historical replay** with data at least 30 days old. Needs a legal agreement with the
   data source and written confirmation from NSE that a simulation game may use it, since
   clause 7.4 does not mention an exception for old data.
2. **Synthetic market**: invented companies and prices, clearly labelled. No exchange data,
   so no data licence. Does not meet a "real prices" requirement.
3. **Private paper trading** for one person with their own broker API key. Not a public or
   multiplayer game.
4. **Apply for written permission** from SEBI and NSE before building live mode.
