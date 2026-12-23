import { assess } from '../assessment.js';
import type { FinancialProfile } from '../types.js';

/** Rounded, identifier-free summary sent to the AI model — only with explicit consent. */
export function profileContext(p: FinancialProfile) {
  const a = assess(p);
  const k = (v: number) => Math.round(v / 1000) * 1000;
  return [
    `Age ${p.age}, dependants ${p.dependants}, experience ${p.experience}, risk tolerance ${p.riskTolerance}, horizon ${p.horizonYears} years.`,
    `Monthly income about ₹${k(p.monthlyIncome)}, expenses about ₹${k(p.monthlyExpenses)}, surplus about ₹${k(a.monthlySurplus)}.`,
    `Emergency fund ${a.emergencyMonths.toFixed(1)} months; EMI ratio ${(a.emiRatio * 100).toFixed(0)}%; high-interest debt about ₹${k(a.highInterestDebt)}.`,
    `Health cover ${p.hasHealthCover ? 'yes' : 'no'}; term cover ${p.hasTermCover ? 'yes' : 'no'}.`,
  ].join(' ');
}
