import { ASSET_CLASSES, type AssetClass, type FinancialProfile, type Holding } from './types.js';
import { cagrPct, lumpSumFutureValue, xirrPct, type CashFlow } from './finance.js';
import { assess } from './assessment.js';
import { inr } from './format.js';

export const EQUITY_CLASSES: AssetClass[] = ['equity_stock', 'equity_fund', 'index_fund'];
const DIVERSIFIED: AssetClass[] = ['equity_fund', 'index_fund', 'debt_fund', 'hybrid_fund', 'govt', 'cash', 'fd_rd'];
const YEAR = 365 * 86_400_000;

export interface Finding {
  severity: 'high' | 'medium' | 'info';
  title: string;
  detail: string;
  options: string[];
}

export function normaliseName(n: string) {
  return n.toLowerCase().replace(/\b(ltd|limited)\b\.?/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Overlap = sum over common stocks of the smaller weight (on the holdings the user entered). */
export function overlapPct(a: Holding, b: Holding) {
  const mb = new Map((b.topHoldings ?? []).map((h) => [normaliseName(h.name), h.weight]));
  return (a.topHoldings ?? []).reduce((s, h) => s + Math.min(h.weight, mb.get(normaliseName(h.name)) ?? 0), 0);
}

export function holdingReturns(h: Holding, asOf = h.valueAsOf) {
  const absolutePct = h.invested > 0 ? ((h.currentValue - h.invested) / h.invested) * 100 : null;
  let cagr: number | null = null;
  if (h.startDate && h.invested > 0) {
    const years = (Date.parse(asOf) - Date.parse(h.startDate)) / YEAR;
    if (years >= 1) cagr = cagrPct(h.invested, h.currentValue, years);
  }
  return { absolutePct, cagrPct: cagr };
}

export function analysePortfolio(holdings: Holding[], profile: FinancialProfile | null) {
  const total = holdings.reduce((s, h) => s + h.currentValue, 0);
  const invested = holdings.reduce((s, h) => s + h.invested, 0);
  const share = (v: number) => (total > 0 ? (v / total) * 100 : 0);
  const allocation = (Object.keys(ASSET_CLASSES) as AssetClass[])
    .map((k) => {
      const value = holdings.filter((h) => h.assetClass === k).reduce((s, h) => s + h.currentValue, 0);
      return { key: k, label: ASSET_CLASSES[k], value, pct: share(value) };
    })
    .filter((a) => a.value > 0)
    .sort((a, b) => b.value - a.value);
  const equityPct = share(holdings.filter((h) => EQUITY_CLASSES.includes(h.assetClass)).reduce((s, h) => s + h.currentValue, 0));

  const findings: Finding[] = [];
  if (total <= 0) return { total, invested, allocation, equityPct, findings, overlaps: [], xirr: null as number | null, weightedExpense: null as number | null };

  for (const h of holdings) {
    const w = share(h.currentValue);
    if (h.assetClass === 'equity_stock' && w > 10)
      findings.push({
        severity: w > 25 ? 'high' : 'medium',
        title: `${h.name} is ${w.toFixed(0)}% of your portfolio`,
        detail: 'A single company can fall 50% or more and may not recover.',
        options: ['Direct new money elsewhere so the weight drops over time', 'Review whether you can explain how this company earns money', 'Check tax and exit costs before any sale'],
      });
    else if (!DIVERSIFIED.includes(h.assetClass) && w > 25)
      findings.push({ severity: 'high', title: `${h.name} is ${w.toFixed(0)}% of your portfolio`, detail: 'Heavy exposure to one asset.', options: ['Set a maximum share for this asset and stick to it'] });
    if (h.assetClass === 'other' && w > 5)
      findings.push({ severity: 'high', title: `Speculative / unregulated exposure: ${h.name}`, detail: 'Crypto and unlisted products may lack investor protection and can lose everything.', options: ['Only keep money you can afford to lose entirely', 'Verify the seller is SEBI/RBI regulated'] });
    if (h.expenseRatioPct != null) {
      const limit = h.assetClass === 'index_fund' ? 0.5 : h.assetClass === 'debt_fund' ? 1 : 1.5;
      if (h.expenseRatioPct > limit) {
        const drag = lumpSumFutureValue(h.currentValue, 10, 10).value - lumpSumFutureValue(h.currentValue, 10 - (h.expenseRatioPct - limit), 10).value;
        findings.push({
          severity: 'medium',
          title: `High expense ratio on ${h.name} (${h.expenseRatioPct}%)`,
          detail: `Above ${limit}% for this category. At an assumed 10% gross return, the extra cost could be about ${inr(drag)} over 10 years on today’s value.`,
          options: ['Compare a direct plan of the same or a similar fund', 'Check exit load and capital-gains tax before switching'],
        });
      }
    }
    if (h.plan === 'regular')
      findings.push({ severity: 'info', title: `${h.name} is a regular plan`, detail: 'Regular plans pay distributor commission from your money. Direct plans of the same scheme cost less.', options: ['If you don’t use the distributor’s service, consider direct for new SIPs'] });
  }

  const overlaps: { a: string; b: string; pct: number }[] = [];
  const funds = holdings.filter((h) => h.topHoldings?.length);
  for (let i = 0; i < funds.length; i++)
    for (let j = i + 1; j < funds.length; j++) {
      const o = overlapPct(funds[i], funds[j]);
      overlaps.push({ a: funds[i].name, b: funds[j].name, pct: o });
      if (o >= 25)
        findings.push({
          severity: o >= 40 ? 'medium' : 'info',
          title: `${funds[i].name} and ${funds[j].name} overlap by at least ${o.toFixed(0)}%`,
          detail: 'You may be paying two fees for much the same shares (based on the top holdings you entered).',
          options: ['Keep one and direct new SIPs there', 'Check exit load and tax before redeeming the other'],
        });
    }

  const equityFunds = holdings.filter((h) => h.assetClass === 'equity_fund' || h.assetClass === 'index_fund').length;
  if (equityFunds > 6)
    findings.push({ severity: 'info', title: `${equityFunds} equity funds`, detail: 'More funds rarely mean more diversification, and they are harder to track.', options: ['Consolidate new investments into 2–4 funds with different roles'] });

  if (profile) {
    const a = assess(profile);
    if (equityPct > a.suggestedEquityCeilingPct + 10)
      findings.push({
        severity: profile.horizonYears < 3 ? 'high' : 'medium',
        title: `Equity is ${equityPct.toFixed(0)}% — above your ${a.suggestedEquityCeilingPct}% comfort ceiling`,
        detail: `Based on a ${profile.horizonYears}-year horizon and ${profile.riskTolerance} risk tolerance. A 40% market fall would cut about ${((equityPct * 40) / 100).toFixed(0)}% from the portfolio.`,
        options: ['Add new money to safer assets until balanced', 'Move money needed within 3 years out of equity, after checking tax/exit costs'],
      });
    if (a.emergencyMonths < 3 && equityPct > 0)
      findings.push({ severity: 'medium', title: 'Investing with a thin emergency fund', detail: `Only ${a.emergencyMonths.toFixed(1)} months of expenses set aside. A job loss could force you to sell at a bad time.`, options: ['Pause or reduce new equity SIPs until the buffer reaches 3+ months'] });
  }

  const big = new Map<string, number>();
  for (const h of holdings) if (h.assetClass === 'fd_rd' || h.assetClass === 'cash') big.set(normaliseName(h.name), (big.get(normaliseName(h.name)) ?? 0) + h.currentValue);
  for (const [name, v] of big)
    if (v > 500000) findings.push({ severity: 'info', title: `Bank deposits above ₹5 lakh (${name})`, detail: 'DICGC insurance covers up to ₹5 lakh per depositor per bank, including interest.', options: ['Consider spreading large deposits across banks'] });

  const flows: CashFlow[] = [];
  const dated = holdings.filter((h) => h.startDate && h.invested > 0);
  for (const h of dated) flows.push({ date: h.startDate!, amount: -h.invested }, { date: h.valueAsOf, amount: h.currentValue });
  let xirr: number | null = null;
  try {
    const earliest = Math.min(...dated.map((h) => Date.parse(h.startDate!)));
    if (dated.length === holdings.length && Date.now() - earliest >= YEAR) xirr = xirrPct(flows);
  } catch {
    xirr = null;
  }

  const withEr = holdings.filter((h) => h.expenseRatioPct != null && h.currentValue > 0);
  const erBase = withEr.reduce((s, h) => s + h.currentValue, 0);
  const weightedExpense = erBase ? withEr.reduce((s, h) => s + h.expenseRatioPct! * h.currentValue, 0) / erBase : null;

  const rank = { high: 0, medium: 1, info: 2 };
  findings.sort((a, b) => rank[a.severity] - rank[b.severity]);
  return { total, invested, allocation, equityPct, findings, overlaps, xirr, weightedExpense };
}
