import type { FinancialProfile } from './types.js';
import { inr } from './format.js';

export interface Pillar {
  key: string;
  label: string;
  score: number; // 0..max
  max: number;
  detail: string;
}

export interface Assessment {
  score: number;
  band: 'Needs urgent attention' | 'Building foundations' | 'Reasonably stable' | 'Strong foundations';
  pillars: Pillar[];
  monthlySurplus: number;
  emergencyMonths: number;
  emergencyTargetMonths: number;
  emergencyTarget: number;
  emiRatio: number;
  savingsRate: number;
  highInterestDebt: number;
  priorities: { title: string; why: string }[];
  readiness: 'not_yet' | 'cautious' | 'ready';
  suggestedEquityCeilingPct: number;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const HIGH_INTEREST_PCT = 14;

/** A transparent, rule-of-thumb health check. Every point is explained to the user. */
export function assess(p: FinancialProfile): Assessment {
  const emi = p.loans.reduce((s, l) => s + l.emi, 0);
  const outflow = p.monthlyExpenses + emi;
  const monthlySurplus = p.monthlyIncome - outflow;
  const savingsRate = p.monthlyIncome > 0 ? monthlySurplus / p.monthlyIncome : 0;
  const emiRatio = p.monthlyIncome > 0 ? emi / p.monthlyIncome : emi > 0 ? 1 : 0;
  const emergencyMonths = outflow > 0 ? p.emergencyFund / outflow : 0;
  const emergencyTargetMonths = p.dependants > 0 || p.monthlyIncome < 30000 ? 6 : 4;
  const emergencyTarget = outflow * emergencyTargetMonths;
  const highInterestDebt = p.loans.filter((l) => l.ratePct >= HIGH_INTEREST_PCT).reduce((s, l) => s + l.outstanding, 0);

  const pillars: Pillar[] = [
    {
      key: 'emergency',
      label: 'Emergency fund',
      max: 30,
      score: Math.round(30 * clamp(emergencyMonths / emergencyTargetMonths, 0, 1)),
      detail: `${emergencyMonths.toFixed(1)} months covered; target ${emergencyTargetMonths} months (${inr(emergencyTarget)}).`,
    },
    {
      key: 'cashflow',
      label: 'Monthly surplus',
      max: 25,
      score: Math.round(25 * clamp(savingsRate / 0.2, 0, 1)),
      detail:
        monthlySurplus >= 0
          ? `You keep ${(savingsRate * 100).toFixed(0)}% of income (${inr(monthlySurplus)}/month). 20% earns full marks.`
          : `You spend ${inr(-monthlySurplus)} more than you earn each month.`,
    },
    {
      key: 'debt',
      label: 'Debt burden',
      max: 25,
      score: Math.round(25 * clamp(1 - emiRatio / 0.5, 0, 1) * (highInterestDebt > 0 ? 0.4 : 1)),
      detail:
        emi === 0 && highInterestDebt === 0
          ? 'No EMIs reported.'
          : `EMIs use ${(emiRatio * 100).toFixed(0)}% of income${highInterestDebt > 0 ? `; ${inr(highInterestDebt)} is high-interest (≥${HIGH_INTEREST_PCT}%)` : ''}.`,
    },
    {
      key: 'protection',
      label: 'Insurance protection',
      max: 20,
      score: (p.hasHealthCover ? 12 : 0) + (p.hasTermCover || p.dependants === 0 ? 8 : 0),
      detail: `${p.hasHealthCover ? 'Health cover in place' : 'No health cover'}; ${
        p.dependants === 0 ? 'term cover less urgent with no dependants' : p.hasTermCover ? 'term cover in place' : 'no term life cover despite dependants'
      }.`,
    },
  ];
  const score = pillars.reduce((s, x) => s + x.score, 0);

  const priorities: Assessment['priorities'] = [];
  if (monthlySurplus < 0)
    priorities.push({ title: 'Stop the monthly shortfall first', why: 'Investing while spending more than you earn usually means borrowing to invest. Review expenses and EMIs.' });
  if (emergencyMonths < 1)
    priorities.push({ title: 'Build a starter emergency buffer (1 month)', why: `Set aside about ${inr(outflow)} in a savings account or sweep FD before taking market risk.` });
  if (highInterestDebt > 0)
    priorities.push({ title: `Clear high-interest debt (${inr(highInterestDebt)})`, why: 'Paying off a 36% credit card is a sure saving that no investment can promise to match.' });
  if (!p.hasHealthCover) priorities.push({ title: 'Get basic health insurance', why: 'One hospital bill can wipe out years of small savings. Check government schemes you may be eligible for too.' });
  if (p.dependants > 0 && !p.hasTermCover) priorities.push({ title: 'Consider pure term life insurance', why: 'If others depend on your income, a simple term plan is far cheaper than investment-linked policies.' });
  if (emergencyMonths >= 1 && emergencyMonths < emergencyTargetMonths)
    priorities.push({ title: `Grow emergency fund to ${emergencyTargetMonths} months`, why: `${inr(Math.max(0, emergencyTarget - p.emergencyFund))} to go. Keep it liquid, not in shares.` });
  if (priorities.length === 0) priorities.push({ title: 'Invest regularly towards named goals', why: 'Match each goal’s time horizon to the risk you take, and review once or twice a year.' });

  const readiness: Assessment['readiness'] =
    monthlySurplus <= 0 || emergencyMonths < 1 || highInterestDebt > 0 ? 'not_yet' : emergencyMonths < emergencyTargetMonths ? 'cautious' : 'ready';

  // Horizon first, then tolerance. Short-term money should not be in equity.
  let equity = p.horizonYears < 3 ? 0 : p.horizonYears < 5 ? 30 : p.horizonYears < 7 ? 50 : 70;
  equity += p.riskTolerance === 'low' ? -20 : p.riskTolerance === 'high' ? 10 : 0;
  if (p.experience === 'none') equity = Math.min(equity, 50);
  if (p.age >= 55) equity = Math.min(equity, 40);

  const band =
    score < 35 ? 'Needs urgent attention' : score < 60 ? 'Building foundations' : score < 80 ? 'Reasonably stable' : 'Strong foundations';

  return {
    score,
    band,
    pillars,
    monthlySurplus,
    emergencyMonths,
    emergencyTargetMonths,
    emergencyTarget,
    emiRatio,
    savingsRate,
    highInterestDebt,
    priorities,
    readiness,
    suggestedEquityCeilingPct: clamp(equity, 0, 80),
  };
}
