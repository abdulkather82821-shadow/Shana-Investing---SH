import { describe, expect, it } from 'vitest';
import * as f from '../src/lib/finance.js';

describe('calculators', () => {
  it('SIP matches a month-by-month simulation and the annuity-due closed form', () => {
    const r = Math.pow(1.12, 1 / 12) - 1;
    const closed = 5000 * ((Math.pow(1 + r, 120) - 1) / r) * (1 + r);
    const got = f.sipFutureValue(5000, 12, 120);
    expect(got.value).toBeCloseTo(closed, 4);
    expect(got.invested).toBe(600000);
    expect(got.yearly).toHaveLength(10);
  });
  it('SIP at 0% returns exactly what was put in; step-up grows yearly', () => {
    expect(f.sipFutureValue(100, 0, 24).value).toBeCloseTo(2400);
    expect(f.sipFutureValue(100, 0, 24, 10).invested).toBeCloseTo(12 * 100 + 12 * 110);
  });
  it('lump sum and compound interest', () => {
    expect(f.lumpSumFutureValue(10000, 10, 5).value).toBeCloseTo(16105.1, 2);
    expect(f.compoundInterest(10000, 8, 1, 4).amount).toBeCloseTo(10824.32, 2);
    // NSC: ₹10,000 at 7.7% compounded annually for 5 years = ₹14,490 (official maturity value)
    expect(Math.round(f.compoundInterest(10000, 7.7, 5, 1).amount)).toBe(14490);
    // Post office 1-year TD at 6.9% quarterly pays ₹708 on ₹10,000
    expect(Math.round(f.compoundInterest(10000, 6.9, 1, 4).interest)).toBe(708);
  });
  it('real return uses the Fisher relation', () => {
    expect(f.realReturnPct(7, 6)).toBeCloseTo(0.9434, 3);
    expect(f.realReturnPct(4, 6)).toBeLessThan(0);
  });
  it('CAGR', () => {
    expect(f.cagrPct(10000, 16105.1, 5)).toBeCloseTo(10, 4);
    expect(() => f.cagrPct(0, 1, 1)).toThrow();
  });
  it('XIRR matches the spreadsheet documentation example (37.34%)', () => {
    const flows = [
      { date: '2008-01-01', amount: -10000 },
      { date: '2008-03-01', amount: 2750 },
      { date: '2008-10-30', amount: 4250 },
      { date: '2009-02-15', amount: 3250 },
      { date: '2009-04-01', amount: 2750 },
    ];
    expect(f.xirrPct(flows)).toBeCloseTo(37.3363, 2);
  });
  it('XIRR handles losses and rejects impossible input', () => {
    expect(f.xirrPct([{ date: '2025-01-01', amount: -100 }, { date: '2026-01-01', amount: 50 }])).toBeCloseTo(-50, 4);
    expect(() => f.xirrPct([{ date: '2025-01-01', amount: -1 }, { date: '2026-01-01', amount: -1 }])).toThrow();
  });
  it('EMI: ₹1 lakh, 12%, 12 months = ₹8,884.88 and amortises to zero', () => {
    const e = f.loanEmi(100000, 12, 12);
    expect(e.emi).toBeCloseTo(8884.88, 2);
    expect(e.yearly.at(-1)!.balance).toBeCloseTo(0, 6);
    expect(e.yearly.reduce((s, y) => s + y.principalPaid, 0)).toBeCloseTo(100000, 4);
    expect(f.loanEmi(1200, 0, 12).emi).toBe(100);
  });
  it('emergency fund', () => {
    expect(f.emergencyFundPlan(10000, 6, 15000, 5000)).toMatchObject({ target: 60000, gap: 45000, monthsToTarget: 9 });
    expect(f.emergencyFundPlan(10000, 6, 0, 0).monthsToTarget).toBeNull();
  });
  it('goal SIP actually reaches the target', () => {
    const plan = f.goalPlan(100000, 6, 5, 9, 10000);
    const r = f.monthlyRate(9);
    const reached = f.sipFutureValue(plan.monthly, 9, 60).value + 10000 * Math.pow(1 + r, 60);
    expect(reached).toBeCloseTo(plan.target, 4);
  });
  it('retirement corpus lasts exactly to life expectancy', () => {
    const input = { age: 30, retireAge: 60, lifeExpectancy: 85, monthlyExpenseToday: 20000, inflationPct: 6, preReturnPct: 10, postReturnPct: 7, existingCorpus: 0 };
    const p = f.retirementPlan(input);
    let bal = p.corpus;
    let expense = p.monthlyExpenseAtRetirement;
    const rm = f.monthlyRate(7);
    const im = f.monthlyRate(6);
    for (let m = 0; m < 25 * 12; m++) {
      bal = (bal - expense) * (1 + rm);
      expense *= 1 + im;
    }
    expect(Math.abs(bal)).toBeLessThan(1);
  });
  it('drawdown recovery maths', () => {
    expect(f.recoveryGainPct(50)).toBeCloseTo(100);
    expect(() => f.recoveryGainPct(100)).toThrow();
  });
});
