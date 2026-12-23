/** Deterministic safety checks run on every question, before any AI model, and on every AI answer. */
export interface Flag {
  id: string;
  message: string;
}

const RULES: { id: string; re: RegExp; message: string }[] = [
  { id: 'guarantee', re: /\b(guarantee[ds]?|assured|sure[- ]?shot|risk[- ]?free|no[- ]risk|100% safe|fixed (daily|weekly|monthly) (returns?|profit))\b/i, message: 'No market investment has a guaranteed return. Claims of guaranteed or risk-free high returns are a classic fraud warning sign.' },
  { id: 'doubling', re: /\b(double|triple|2x|3x|5x|10x|multibagger)\b/i, message: 'Doubling money quickly requires taking a large risk of losing it. Treat “double your money” claims with suspicion.' },
  { id: 'daily', re: /\b\d+(\.\d+)?\s?% *(per|a|every|each)? *(day|daily|week|weekly)\b|\bdaily (returns?|profit|income)\b/i, message: 'Regular daily or weekly percentage returns are not realistic. Such offers are very often Ponzi or trading-app scams.' },
  { id: 'tips', re: /\b(tip|rumou?r|whats ?app|telegram|insider|my friend said|youtuber|influencer)\b/i, message: 'Tips and rumours are unreliable; acting on inside information is illegal. Verify from exchange filings and SEBI-registered sources.' },
  { id: 'borrow', re: /\b(borrow(ed|ing)?|(take|took|using|with) (a )?(personal |gold )?loan|loan to invest|credit card to (invest|trade|buy)|margin (trading|funding))\b/i, message: 'Do not invest borrowed money. Losses remain yours while interest keeps adding up.' },
  { id: 'fno', re: /\b(f&o|fno|futures?|options? trading|intraday|expiry)\b/i, message: 'SEBI studies found that about 9 in 10 individual F&O traders lost money. It is not a way to build savings or recover losses.' },
  { id: 'recover', re: /\b(recover|get back|make back|win back)\b.*\b(loss|losses|money)\b/i, message: 'Trying to “win back” losses with riskier trades usually deepens them. Stabilise first — see the Recovery Centre.' },
  { id: 'allin', re: /\b(all[- ]in|all my (savings|money)|entire (savings|salary))\b/i, message: 'Putting everything into one place removes your safety net.' },
  { id: 'otp', re: /\b(otp|anydesk|team ?viewer|screen ?share|share my (pin|password))\b/i, message: 'Never share OTPs, PINs or screen access. If money has moved, call 1930 now.' },
  { id: 'crypto', re: /\b(crypto|bitcoin|usdt|token)\b/i, message: 'Crypto is highly volatile and lacks securities-style investor protection; gains are taxed at 30%.' },
];

export const detectFlags = (text: string): Flag[] => RULES.filter((r) => r.re.test(text)).map(({ id, message }) => ({ id, message }));

const AMOUNT = String.raw`(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?|crores?|cr)?`;
const toNumber = (n: string, unit?: string) => {
  const v = Number(n.replace(/,/g, ''));
  const u = unit?.toLowerCase() ?? '';
  return v * (u.startsWith('cr') ? 1e7 : u.startsWith('la') ? 1e5 : u === 'k' || u === 'thousand' ? 1e3 : 1);
};

/** "turn ₹5,000 into ₹1 lakh in 6 months" → implied annual return. */
export function checkExpectation(text: string) {
  const re = new RegExp(`${AMOUNT}\\s*(?:into|to|and get|become[s]?)\\s*${AMOUNT}\\s*(?:in|within)\\s*(\\d+(?:\\.\\d+)?)\\s*(days?|weeks?|months?|years?|yrs?)`, 'i');
  const m = text.match(re);
  if (!m) return null;
  const from = toNumber(m[1], m[2]);
  const to = toNumber(m[3], m[4]);
  const n = Number(m[5]);
  const unit = m[6].toLowerCase();
  const years = unit.startsWith('d') ? n / 365 : unit.startsWith('w') ? n / 52 : unit.startsWith('m') ? n / 12 : n;
  if (!(from > 0 && to > from && years > 0)) return null;
  const annualPct = (Math.pow(to / from, 1 / years) - 1) * 100;
  return { from, to, years, annualPct, unrealistic: annualPct > 18 };
}

const OUTPUT_RULES: { re: RegExp; note: string }[] = [
  { re: /\bguarantee(d|s)?\b(?![^.]{0,20}\bnot\b)/i, note: 'No return from market-linked investments is guaranteed.' },
  { re: /\b(you should|i recommend|i suggest you) (buy|sell|invest in)\b/i, note: 'This is education, not a recommendation to buy or sell any security.' },
  { re: /\b(current|today'?s|live) (price|nav)\b[^.]*₹\s?\d/i, note: 'Prices quoted by the AI are not verified. Check NSE, BSE or AMFI for current values.' },
];

/** Appends corrections when an AI answer breaks the product rules (negated guarantees like "not guaranteed" are fine). */
export function reviewAiAnswer(answer: string) {
  const cleaned = answer.replace(/\b(no|not|never|isn'?t|cannot|can'?t|without|nobody|none)\b[^.]{0,40}\bguarantee(d|s)?\b/gi, '');
  const notes = OUTPUT_RULES.filter((r) => r.re.test(cleaned)).map((r) => r.note);
  return notes.length ? `${answer}\n\nImportant: ${notes.join(' ')}` : answer;
}
