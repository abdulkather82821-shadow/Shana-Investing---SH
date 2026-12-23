import { emptyData, NOTICE_VERSION, type UserData } from '../lib/types.js';

/** SYNTHETIC data for the demo account. Names are deliberately fictional; no value is a real market price. */
export function demoData(today: string): UserData {
  return {
    ...emptyData('Demo User'),
    isDemo: true,
    consents: [{ purpose: 'core', granted: true, at: new Date().toISOString(), noticeVersion: NOTICE_VERSION }],
    profile: {
      age: 27,
      monthlyIncome: 32000,
      monthlyExpenses: 21000,
      savings: 68000,
      emergencyFund: 40000,
      dependants: 1,
      hasHealthCover: false,
      hasTermCover: false,
      loans: [{ id: 'l1', name: 'Two-wheeler loan (synthetic)', outstanding: 28000, emi: 2600, ratePct: 11 }],
      experience: 'beginner',
      horizonYears: 6,
      riskTolerance: 'medium',
      updatedAt: today,
    },
    goals: [
      { id: 'g1', name: 'Professional course', target: 60000, saved: 18000, years: 2 },
      { id: 'g2', name: 'Home down payment', target: 500000, saved: 25000, years: 7 },
    ],
    holdings: [
      { id: 'h1', name: 'Demo Index Fund (synthetic)', assetClass: 'index_fund', invested: 18000, currentValue: 19650, valueAsOf: today, startDate: shift(today, -500), expenseRatioPct: 0.2, plan: 'direct', topHoldings: [{ name: 'Alpha Bank', weight: 12 }, { name: 'Bharat Energy', weight: 9 }, { name: 'Coastal Tech', weight: 8 }, { name: 'Deccan Foods', weight: 5 }] },
      { id: 'h2', name: 'Demo Large Cap Fund (synthetic)', assetClass: 'equity_fund', invested: 12000, currentValue: 12480, valueAsOf: today, startDate: shift(today, -420), expenseRatioPct: 1.9, plan: 'regular', topHoldings: [{ name: 'Alpha Bank', weight: 10 }, { name: 'Bharat Energy', weight: 8 }, { name: 'Coastal Tech', weight: 9 }, { name: 'Eastern Motors', weight: 6 }] },
      { id: 'h3', name: 'Demo Metals Ltd (synthetic)', assetClass: 'equity_stock', invested: 9000, currentValue: 6900, valueAsOf: today, startDate: shift(today, -400) },
      { id: 'h4', name: 'Demo Bank RD (synthetic)', assetClass: 'fd_rd', invested: 15000, currentValue: 15700, valueAsOf: today, startDate: shift(today, -430) },
    ],
    watchlist: [{ id: 'w1', kind: 'stock', name: 'Demo Metals Ltd (synthetic)' }],
  };
}

function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}
