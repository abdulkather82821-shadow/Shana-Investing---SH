import { assess } from '../assessment.js';
import { loanEmi, sipFutureValue } from '../finance.js';
import { inr } from '../format.js';
import type { FinancialProfile } from '../types.js';
import { MACRO, SMALL_SAVINGS } from '../../data/reference.js';
import { checkExpectation, detectFlags } from './guardrails.js';

/**
 * Built-in guide used when no AI model is configured (and as the safety layer when one is).
 * It is deliberately rule-based: it only says things that are written here.
 */
export interface Reply {
  text: string;
  flags: string[];
  links?: { label: string; href: string }[];
  /** True when the answer is a firm safety response that an AI model must not override. */
  final?: boolean;
}

interface Topic {
  id: string;
  re: RegExp;
  answer: (p: FinancialProfile | null) => string;
  links?: { label: string; href: string }[];
}

const amountIn = (q: string) => {
  const m = q.match(/(?:₹|rs\.?\s?)\s*([\d,]+)|\b([\d,]{3,})\b/i);
  return m ? Number((m[1] ?? m[2]).replace(/,/g, '')) : null;
};

const need = 'To tailor this, complete your financial assessment (income, expenses, emergency fund, loans, goals and time horizon).';

const readinessText = (p: FinancialProfile) => {
  const a = assess(p);
  const first = a.priorities[0];
  return a.readiness === 'not_yet'
    ? `Fact from your inputs: you are not ready for market risk yet. First step: ${first.title}. ${first.why}`
    : a.readiness === 'cautious'
      ? `You can start small while finishing your emergency fund (${a.emergencyMonths.toFixed(1)} of ${a.emergencyTargetMonths} months). Assumption: your income stays stable.`
      : `Your basics look in place. With a ${p.horizonYears}-year horizon and ${p.riskTolerance} risk tolerance, a rule-of-thumb ceiling for equity is about ${a.suggestedEquityCeilingPct}%.`;
};

const TOPICS: Topic[] = [
  {
    id: 'where',
    re: /\b(where|how|what).{0,30}\b(invest|start)\b|\bstart investing\b|\bbest (investment|fund|stock|share)\b|which (stock|share|fund|sip)/i,
    answer: (p) => {
      if (!p) return `Before suggesting a direction I need to know: (1) when will you need this money? (2) do you have 3–6 months of expenses saved? (3) any credit-card or other high-interest debt? (4) how would you feel if it fell 30%?\n\n${need}`;
      return `${readinessText(p)}\n\nI don’t pick specific stocks or funds — that is regulated advice and this app is not SEBI-registered. Compare categories in Research, by goal date:\n• Under 3 years: savings, FD/RD, liquid fund, T-bills\n• 3–5 years: FD, high-quality short-duration debt, small savings\n• 7+ years: diversified index funds can be considered, accepting large falls along the way.`;
    },
  },
  {
    id: 'small',
    re: /\b(100|250|500|1000|1,000|small amount|little money|less money|low income)\b/i,
    answer: (p) => `Small amounts are fine — consistency matters more than size.\n• Emergency money first: a savings account or a recurring deposit (post office RD from ₹100/month at ${SMALL_SAVINGS.rows[1].rate}% for Q3 FY 2026-27).\n• Then, for 7+ year goals, many mutual funds allow SIPs of ₹100–₹500.\nHypothetical: ₹500 a month for 10 years at an assumed 10% would be about ${inr(sipFutureValue(500, 10, 120).value)} (₹60,000 invested). Actual returns could be much lower.${p ? `\n\n${readinessText(p)}` : ''}`,
  },
  { id: 'sip', re: /\bsip\b|systematic/i, answer: () => 'A SIP (Systematic Investment Plan) invests a fixed amount into a mutual fund at regular intervals. Fact: it spreads your purchase price over time. It does not guarantee profit or prevent loss. Choose the fund category by when you need the money, check expense ratio and risk-o-meter, and prefer consistency over timing.' },
  { id: 'emergency', re: /emergency/i, answer: (p) => { if (!p) return 'Keep 3–6 months of essential expenses (including EMIs) in a savings account, sweep FD or liquid fund. Start with one month. ' + need; const a = assess(p); return `You have about ${a.emergencyMonths.toFixed(1)} months covered. A target of ${a.emergencyTargetMonths} months is about ${inr(a.emergencyTarget)}. Keep it liquid — not in shares.`; } },
  { id: 'mf', re: /mutual fund|\bnav\b|index fund|\betf\b/i, answer: () => 'A mutual fund pools money from many investors; its value per unit is the NAV, published daily by AMFI. A low NAV does not mean a fund is “cheap”. Index funds copy an index at low cost; ETFs do the same but trade on the exchange and need a demat account. All can lose value.' },
  { id: 'fd', re: /\b(fd|fixed deposit|rd|recurring deposit)\b/i, answer: () => 'FDs and RDs give a contracted rate for a fixed term. Risks: inflation (CPI was ' + MACRO[1].value + ' in November 2026, source: MoSPI), tax on interest at your slab, penalties for early withdrawal, and DICGC insurance limited to ₹5 lakh per depositor per bank. Compare rates on official bank websites.' },
  { id: 'ppf', re: /\bppf\b|small savings|sukanya|\bnsc\b|scss/i, answer: () => `For ${SMALL_SAVINGS.period}: PPF 7.1%, NSC 7.7%, Sukanya Samriddhi 8.2%, SCSS 8.2% (Ministry of Finance). Government-backed but with lock-ins. Rates are reviewed every quarter — check the next notification.`, links: [{ label: 'India Post', href: 'https://www.indiapost.gov.in/' }] },
  { id: 'inflation', re: /inflation|repo/i, answer: () => `${MACRO[1].label}: ${MACRO[1].value}. ${MACRO[0].label}: ${MACRO[0].value} (as of 4 Dec 2026). If your after-tax return is below inflation, your purchasing power shrinks even though your balance grows.`, links: MACRO.map((m) => ({ label: m.source, href: m.url })) },
  { id: 'tax', re: /\btax\b|capital gain|ltcg|stcg/i, answer: () => 'For Tax Year 2026-27: equity and equity-fund gains held ≤12 months are taxed at 20%; longer-held gains above ₹1.25 lakh a year at 12.5% (plus cess/surcharge). Debt fund units bought after 1 April 2023 are taxed at your slab rate. This is general information — confirm with the Income Tax Department or a tax professional.', links: [{ label: 'Income Tax Department', href: 'https://www.incometax.gov.in/' }] },
  { id: 'loan', re: /\b(loan|emi|debt|credit card)\b/i, answer: (p) => { const e = loanEmi(100000, 36, 24); return `Pay high-interest debt before investing. Example: ₹1,00,000 at 36% over 24 months has an EMI of about ${inr(e.emi)} and costs ${inr(e.totalInterest)} in interest.${p && p.loans.length ? `\n\nYour costliest loan: ${[...p.loans].sort((a, b) => b.ratePct - a.ratePct)[0].name}.` : ''}`; } },
  { id: 'stocks', re: /\b(stock|share|equity|nifty|sensex|market)\b/i, answer: () => 'Shares are part-ownership of companies. They can fall 30–70% and individual companies can fail. I do not show prices (no licensed market-data feed is connected) and do not give buy/sell calls. Use the research checklist and official NSE/BSE filings.', links: [{ label: 'NSE', href: 'https://www.nseindia.com/' }, { label: 'BSE', href: 'https://www.bseindia.com/' }] },
  { id: 'insurance', re: /insurance|term plan|health cover/i, answer: () => 'Treat insurance as protection, not investment: health cover for everyone, and pure term cover if others depend on your income. Be cautious with endowment and ULIP products sold as “investment with returns”.' },
  { id: 'gold', re: /\bgold\b/i, answer: () => 'Gold can diversify but pays no income and can stay flat for years. Jewellery includes making charges; ETFs are usually cheaper to buy and sell. Many planners keep it a small part of a portfolio.' },
];

export function ruleReply(question: string, profile: FinancialProfile | null): Reply {
  const flags = detectFlags(question);
  const exp = checkExpectation(question);
  const parts: string[] = [];
  let final = false;

  if (exp?.unrealistic) {
    final = true;
    parts.push(`Reality check: turning ${inr(exp.from)} into ${inr(exp.to)} in that time needs about ${exp.annualPct > 1e6 ? 'over 1,000,000' : Math.round(exp.annualPct).toLocaleString('en-IN')}% a year. No legitimate investment can promise this. Offers like this are very often scams.`);
  }
  if (flags.length) {
    parts.push(flags.map((f) => `⚠️ ${f.message}`).join('\n'));
    if (flags.some((f) => ['daily', 'borrow', 'otp', 'guarantee'].includes(f.id))) final = true;
  }

  const links: Reply['links'] = [];
  if (flags.some((f) => ['otp', 'daily', 'guarantee'].includes(f.id))) links.push({ label: 'Report fraud: cybercrime.gov.in (1930)', href: 'https://cybercrime.gov.in/' }, { label: 'SEBI SCORES', href: 'https://scores.sebi.gov.in/' });

  const topic = !final || flags.length === 0 ? TOPICS.find((t) => t.re.test(question)) : undefined;
  if (topic && !exp?.unrealistic) {
    parts.push(topic.answer(profile));
    links.push(...(topic.links ?? []));
  } else if (!parts.length) {
    const amount = amountIn(question);
    parts.push(
      `I want to answer accurately rather than guess. Could you tell me: what the money is for, when you need it${amount ? `, and whether ${inr(amount)} is one-time or monthly` : ''}?\n\nI can explain SIPs, mutual funds, FDs, PPF, emergency funds, debt, tax basics, inflation, scams and recovering from mistakes.`,
    );
  } else if (final) {
    parts.push(profile ? readinessText(profile) : 'What is this money for, and when will you need it? Protect your emergency savings first.');
  }

  return { text: parts.join('\n\n'), flags: flags.map((f) => f.id), links, final };
}
