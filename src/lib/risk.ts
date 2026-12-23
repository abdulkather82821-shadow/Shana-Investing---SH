export type Level = 'Very low' | 'Low' | 'Moderate' | 'High' | 'Very high';
export const LEVELS: Level[] = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];
export const RISK_DIMENSIONS = ['Market volatility', 'Concentration', 'Liquidity', 'Credit', 'Interest rate', 'Inflation'] as const;

export interface Instrument {
  id: string;
  name: string;
  levels: [number, number, number, number, number, number]; // 0..4 in RISK_DIMENSIONS order
  minYears: number;
  /** Illustrative stress-test fall used for drawdown scenarios (assumption, not a forecast). */
  stressFallPct: number;
  notes: string;
}

export const INSTRUMENTS: Instrument[] = [
  { id: 'savings', name: 'Savings account', levels: [0, 0, 0, 0, 0, 4], minYears: 0, stressFallPct: 0, notes: 'Insured by DICGC up to ₹5 lakh per bank. Interest usually trails inflation.' },
  { id: 'fd', name: 'Bank fixed / recurring deposit', levels: [0, 1, 1, 1, 1, 3], minYears: 0, stressFallPct: 0, notes: 'Premature withdrawal penalty. DICGC cover is capped at ₹5 lakh per bank.' },
  { id: 'smallsave', name: 'PPF / small savings', levels: [0, 0, 3, 0, 1, 2], minYears: 5, stressFallPct: 0, notes: 'Government-backed, but locked in (PPF 15 years). Rates reset quarterly.' },
  { id: 'tbill', name: 'Treasury bills', levels: [0, 0, 1, 0, 0, 2], minYears: 0.25, stressFallPct: 1, notes: 'Sovereign credit. Price can move slightly if sold before maturity.' },
  { id: 'gsec', name: 'Long-term government bonds', levels: [2, 0, 2, 0, 3, 2], minYears: 5, stressFallPct: 10, notes: 'No default risk in rupee terms, but prices fall when rates rise.' },
  { id: 'liquid', name: 'Liquid / overnight mutual fund', levels: [0, 0, 0, 1, 0, 3], minYears: 0, stressFallPct: 1, notes: 'Not a bank deposit — no insurance. Small credit risk.' },
  { id: 'debt', name: 'Debt mutual fund', levels: [1, 1, 1, 2, 2, 2], minYears: 3, stressFallPct: 8, notes: 'Depends on credit quality and duration; check the factsheet and risk-o-meter.' },
  { id: 'hybrid', name: 'Hybrid mutual fund', levels: [2, 1, 1, 1, 2, 1], minYears: 3, stressFallPct: 25, notes: 'Mix of shares and bonds; still falls in bad markets.' },
  { id: 'index', name: 'Broad index fund / ETF', levels: [3, 1, 1, 0, 1, 1], minYears: 7, stressFallPct: 40, notes: 'Diversified, low cost, but follows the whole market down.' },
  { id: 'equity', name: 'Active equity mutual fund', levels: [3, 2, 1, 0, 1, 1], minYears: 7, stressFallPct: 45, notes: 'Manager risk in addition to market risk. Mid/small-cap funds swing more.' },
  { id: 'stock', name: 'Single company share', levels: [4, 4, 2, 2, 2, 1], minYears: 7, stressFallPct: 70, notes: 'A company can fail completely. Small caps can be hard to sell.' },
  { id: 'gold', name: 'Gold (ETF / physical)', levels: [2, 3, 1, 0, 1, 1], minYears: 5, stressFallPct: 25, notes: 'No income; long flat periods are common.' },
  { id: 'fno', name: 'Futures & options (F&O)', levels: [4, 4, 2, 2, 2, 2], minYears: 0, stressFallPct: 100, notes: 'SEBI studies found about 9 in 10 individual traders lost money. Losses can exceed your deposit.' },
  { id: 'crypto', name: 'Crypto assets', levels: [4, 4, 3, 4, 1, 2], minYears: 0, stressFallPct: 85, notes: 'Not regulated as securities; no investor protection. Gains taxed at 30%, plus 1% TDS.' },
];

export function analyseRisk(inst: Instrument, amount: number, years: number, shareOfSavingsPct: number) {
  const levels = RISK_DIMENSIONS.map((d, i) => ({ dimension: d, level: inst.levels[i] as number }));
  if (shareOfSavingsPct > 25 && inst.levels[1] >= 1) levels[1].level = Math.min(4, inst.levels[1] + (shareOfSavingsPct > 60 ? 2 : 1));
  const warnings: string[] = [];
  if (years < inst.minYears) warnings.push(`Your ${years}-year horizon is shorter than the usual minimum of ${inst.minYears} years for this type of investment.`);
  if (inst.id === 'fno') warnings.push('For most people, F&O is speculation, not investing. Do not use savings or borrowed money.');
  if (inst.id === 'crypto') warnings.push('There is no regulator to compensate you if an exchange fails or funds are stolen.');
  if (shareOfSavingsPct > 50 && inst.stressFallPct >= 20) warnings.push(`Putting ${shareOfSavingsPct}% of your savings here means a fall could seriously damage your finances.`);
  const fall = (amount * inst.stressFallPct) / 100;
  return { levels: levels.map((l) => ({ ...l, label: LEVELS[l.level] })), warnings, stressLoss: fall, valueAfterStress: amount - fall };
}
