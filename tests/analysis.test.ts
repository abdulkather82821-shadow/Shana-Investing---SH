import { describe, expect, it } from 'vitest';
import { assess } from '../src/lib/assessment.js';
import { holdingsFromCsv, parseCsv } from '../src/lib/csv.js';
import { analysePortfolio, holdingReturns, overlapPct } from '../src/lib/portfolio.js';
import { recoveryAssessment } from '../src/lib/recovery.js';
import { analyseRisk, INSTRUMENTS } from '../src/lib/risk.js';
import { demoData } from '../src/data/demo.js';
import type { FinancialProfile } from '../src/lib/types.js';

const profile: FinancialProfile = { age: 25, monthlyIncome: 30000, monthlyExpenses: 20000, savings: 10000, emergencyFund: 5000, dependants: 1, hasHealthCover: false, hasTermCover: false, loans: [{ id: '1', name: 'Card', outstanding: 20000, emi: 3000, ratePct: 40 }], experience: 'none', horizonYears: 2, riskTolerance: 'medium', updatedAt: '2026-12-23' };

describe('financial health', () => {
  it('puts safety before investing', () => {
    const a = assess(profile);
    expect(a.readiness).toBe('not_yet');
    expect(a.priorities[0].title).toMatch(/emergency/i);
    expect(a.priorities[1].title).toMatch(/high-interest/i);
    expect(a.suggestedEquityCeilingPct).toBe(0);
    expect(a.score).toBeLessThan(35);
  });
  it('scores a stable household highly and never exceeds 100', () => {
    const a = assess({ ...profile, emergencyFund: 200000, savings: 300000, loans: [], hasHealthCover: true, hasTermCover: true, monthlyIncome: 60000, horizonYears: 10 });
    expect(a.score).toBe(100);
    expect(a.readiness).toBe('ready');
  });
  it('copes with zero income', () => {
    const a = assess({ ...profile, monthlyIncome: 0, monthlyExpenses: 0, loans: [] });
    expect(Number.isFinite(a.score)).toBe(true);
  });
});

describe('portfolio doctor', () => {
  const d = demoData('2026-12-23');
  it('finds concentration, overlap, costs and regular plans', () => {
    const r = analysePortfolio(d.holdings, d.profile);
    const titles = r.findings.map((f) => f.title).join(' | ');
    expect(titles).toMatch(/Demo Metals Ltd.*% of your portfolio/);
    expect(titles).toMatch(/overlap by at least 26%/);
    expect(titles).toMatch(/High expense ratio/);
    expect(titles).toMatch(/regular plan/);
    expect(r.allocation.reduce((s, a) => s + a.pct, 0)).toBeCloseTo(100);
    expect(r.xirr).not.toBeNull();
  });
  it('overlap sums the smaller weights, ignoring "Ltd"', () => {
    const a = { ...d.holdings[0], topHoldings: [{ name: 'Alpha Bank Ltd.', weight: 10 }] };
    const b = { ...d.holdings[1], topHoldings: [{ name: 'alpha bank', weight: 7 }] };
    expect(overlapPct(a, b)).toBe(7);
  });
  it('does not annualise returns under one year', () => {
    expect(holdingReturns({ ...d.holdings[0], startDate: '2026-10-01' }).cagrPct).toBeNull();
  });
  it('handles an empty portfolio', () => {
    expect(analysePortfolio([], null)).toMatchObject({ total: 0, findings: [], xirr: null });
  });
});

describe('CSV import', () => {
  it('parses quotes and commas', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"']]);
  });
  it('imports valid rows and reports bad ones', () => {
    let n = 0;
    const { holdings, errors } = holdingsFromCsv('name,asset_class,invested,current_value,top_holdings\n"Fund, A",index_fund,"10,000",10500,"X: 10; Y: 5"\nBad,nothing,1,1,\n', '2026-12-23', () => String(n++));
    expect(holdings).toHaveLength(1);
    expect(holdings[0]).toMatchObject({ name: 'Fund, A', invested: 10000, currentValue: 10500, topHoldings: [{ name: 'X', weight: 10 }, { name: 'Y', weight: 5 }] });
    expect(errors).toHaveLength(1);
  });
  it('rejects a file missing columns', () => {
    expect(holdingsFromCsv('foo\n1', '2026-12-23', () => '1').errors[0]).toMatch(/Missing columns/);
  });
});

describe('risk and recovery', () => {
  it('raises concentration risk and warns on short horizons', () => {
    const r = analyseRisk(INSTRUMENTS.find((i) => i.id === 'index')!, 80000, 2, 80);
    expect(r.levels[1].level).toBeGreaterThan(1);
    expect(r.warnings.length).toBe(2);
    expect(r.valueAfterStress).toBe(48000);
  });
  it('every instrument lists all six risks', () => INSTRUMENTS.forEach((i) => expect(i.levels).toHaveLength(6)));
  it('recovery plan treats borrowed money as urgent and never suggests trading it back', () => {
    const r = recoveryAssessment({ invested: 50000, currentValue: 20000, borrowed: 10000, monthlySurplus: 5000, emergencyMonths: 0, urge: true });
    expect(r.severity).toBe('urgent');
    expect(r.rebuildMonths).toBe(6);
    expect(r.neededGainPct).toBeCloseTo(150);
    expect(r.steps.join(' ')).toMatch(/not bets/);
  });
});
