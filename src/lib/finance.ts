/**
 * Pure financial formulas. Rates are annual percentages unless stated otherwise.
 * Every result is a mathematical illustration from the inputs given, not a forecast.
 */

const req = (ok: boolean, msg: string) => {
  if (!ok) throw new RangeError(msg);
};
const finite = (...v: number[]) => req(v.every(Number.isFinite), 'Enter valid numbers');

/** Effective monthly rate equivalent to an annual return (compounds back to exactly the annual figure). */
export const monthlyRate = (annualPct: number) => Math.pow(1 + annualPct / 100, 1 / 12) - 1;

/** SIP with instalments at the start of each month. */
export function sipFutureValue(monthly: number, annualPct: number, months: number, stepUpPct = 0) {
  finite(monthly, annualPct, months, stepUpPct);
  req(monthly >= 0 && months >= 0 && annualPct > -100 && stepUpPct >= 0, 'Values out of range');
  const r = monthlyRate(annualPct);
  let value = 0;
  let invested = 0;
  const yearly: { year: number; invested: number; value: number }[] = [];
  for (let m = 0; m < months; m++) {
    const contribution = monthly * Math.pow(1 + stepUpPct / 100, Math.floor(m / 12));
    value = (value + contribution) * (1 + r);
    invested += contribution;
    if ((m + 1) % 12 === 0 || m === months - 1) yearly.push({ year: Math.ceil((m + 1) / 12), invested, value });
  }
  return { value, invested, gain: value - invested, yearly };
}

export function lumpSumFutureValue(principal: number, annualPct: number, years: number) {
  finite(principal, annualPct, years);
  req(principal >= 0 && years >= 0 && annualPct > -100, 'Values out of range');
  const value = principal * Math.pow(1 + annualPct / 100, years);
  return { value, gain: value - principal };
}

export function compoundInterest(principal: number, ratePct: number, years: number, timesPerYear: number) {
  finite(principal, ratePct, years, timesPerYear);
  req(principal >= 0 && years >= 0 && ratePct >= 0 && timesPerYear >= 1, 'Values out of range');
  const amount = principal * Math.pow(1 + ratePct / 100 / timesPerYear, timesPerYear * years);
  return { amount, interest: amount - principal, effectiveAnnualPct: (Math.pow(1 + ratePct / 100 / timesPerYear, timesPerYear) - 1) * 100 };
}

/** Fisher relation: (1+nominal)/(1+inflation) − 1. */
export function realReturnPct(nominalPct: number, inflationPct: number) {
  finite(nominalPct, inflationPct);
  req(inflationPct > -100, 'Inflation out of range');
  return ((1 + nominalPct / 100) / (1 + inflationPct / 100) - 1) * 100;
}

export function futureCost(todayCost: number, inflationPct: number, years: number) {
  finite(todayCost, inflationPct, years);
  return todayCost * Math.pow(1 + inflationPct / 100, years);
}

export function cagrPct(begin: number, end: number, years: number) {
  finite(begin, end, years);
  req(begin > 0 && end >= 0 && years > 0, 'Start value and years must be positive');
  return (Math.pow(end / begin, 1 / years) - 1) * 100;
}

export interface CashFlow {
  date: string; // YYYY-MM-DD
  amount: number; // negative = money invested, positive = money received / current value
}

const DAY = 86_400_000;

/** XIRR: the annual rate that makes the net present value of dated cash flows zero (365-day basis, as in spreadsheets). */
export function xirrPct(flows: CashFlow[]): number {
  req(flows.length >= 2, 'Add at least two cash flows');
  const items = flows.map((f) => ({ t: Date.parse(f.date), a: f.amount })).sort((a, b) => a.t - b.t);
  req(items.every((i) => Number.isFinite(i.t) && Number.isFinite(i.a)), 'Every cash flow needs a valid date and amount');
  req(items.some((i) => i.a < 0) && items.some((i) => i.a > 0), 'Need at least one investment (negative) and one value or withdrawal (positive)');
  const t0 = items[0].t;
  req(items[items.length - 1].t > t0, 'Cash flows must span more than one day');
  const npv = (r: number) => items.reduce((s, i) => s + i.a / Math.pow(1 + r, (i.t - t0) / DAY / 365), 0);
  // Bisection is slower than Newton but cannot diverge.
  let lo = -0.999999;
  let hi = 1;
  while (npv(lo) * npv(hi) > 0 && hi < 1e7) hi *= 10;
  req(npv(lo) * npv(hi) <= 0, 'Could not find a rate for these cash flows');
  for (let k = 0; k < 300; k++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
    if (hi - lo < 1e-10) break;
  }
  return ((lo + hi) / 2) * 100;
}

/** Reducing-balance loan EMI (monthly rest, rate = annual/12, the convention Indian lenders quote). */
export function loanEmi(principal: number, annualPct: number, months: number) {
  finite(principal, annualPct, months);
  req(principal > 0 && months >= 1 && annualPct >= 0, 'Values out of range');
  const r = annualPct / 1200;
  const emi = r === 0 ? principal / months : (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
  let balance = principal;
  const yearly: { year: number; principalPaid: number; interestPaid: number; balance: number }[] = [];
  let p = 0;
  let i = 0;
  for (let m = 1; m <= months; m++) {
    const interest = balance * r;
    const part = Math.min(emi - interest, balance);
    balance -= part;
    p += part;
    i += interest;
    if (m % 12 === 0 || m === months) {
      yearly.push({ year: Math.ceil(m / 12), principalPaid: p, interestPaid: i, balance: Math.max(0, balance) });
      p = 0;
      i = 0;
    }
  }
  const total = emi * months;
  return { emi, totalPaid: total, totalInterest: total - principal, yearly };
}

export function emergencyFundPlan(monthlyEssential: number, months: number, current: number, monthlySaving: number) {
  finite(monthlyEssential, months, current, monthlySaving);
  req(monthlyEssential >= 0 && months > 0 && current >= 0 && monthlySaving >= 0, 'Values out of range');
  const target = monthlyEssential * months;
  const gap = Math.max(0, target - current);
  const monthsToTarget = gap === 0 ? 0 : monthlySaving > 0 ? Math.ceil(gap / monthlySaving) : null;
  return { target, gap, coveredMonths: monthlyEssential > 0 ? current / monthlyEssential : 0, monthsToTarget };
}

/** Monthly SIP (start of month) needed to reach a target, given money already set aside. */
export function requiredSip(target: number, annualPct: number, months: number, existing = 0) {
  finite(target, annualPct, months, existing);
  req(target >= 0 && months >= 1 && annualPct > -100 && existing >= 0, 'Values out of range');
  const r = monthlyRate(annualPct);
  const fvExisting = existing * Math.pow(1 + r, months);
  const gap = Math.max(0, target - fvExisting);
  const factor = r === 0 ? months : ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
  return gap / factor;
}

export function goalPlan(todayCost: number, inflationPct: number, years: number, returnPct: number, existing: number) {
  const target = futureCost(todayCost, inflationPct, years);
  const months = Math.max(1, Math.round(years * 12));
  const monthly = requiredSip(target, returnPct, months, existing);
  return { target, monthly, months, totalContributed: monthly * months + existing };
}

export interface RetirementInput {
  age: number;
  retireAge: number;
  lifeExpectancy: number;
  monthlyExpenseToday: number;
  inflationPct: number;
  preReturnPct: number;
  postReturnPct: number;
  existingCorpus: number;
}

export function retirementPlan(i: RetirementInput) {
  finite(...Object.values(i));
  req(i.age >= 0 && i.retireAge > i.age && i.lifeExpectancy > i.retireAge, 'Check ages: current < retirement < life expectancy');
  const yearsToRetire = i.retireAge - i.age;
  const retiredMonths = Math.round((i.lifeExpectancy - i.retireAge) * 12);
  const monthlyExpenseAtRetirement = futureCost(i.monthlyExpenseToday, i.inflationPct, yearsToRetire);
  // Present value (at retirement) of an inflation-growing monthly expense paid in advance.
  const realMonthly = monthlyRate(realReturnPct(i.postReturnPct, i.inflationPct));
  const factor = realMonthly === 0 ? retiredMonths : ((1 - Math.pow(1 + realMonthly, -retiredMonths)) / realMonthly) * (1 + realMonthly);
  const corpus = monthlyExpenseAtRetirement * factor;
  const monthlySip = requiredSip(corpus, i.preReturnPct, Math.round(yearsToRetire * 12), i.existingCorpus);
  return { yearsToRetire, monthlyExpenseAtRetirement, corpus, monthlySip };
}

/** Gain needed to get back to the starting value after a fall of `lossPct`. */
export function recoveryGainPct(lossPct: number) {
  finite(lossPct);
  req(lossPct >= 0 && lossPct < 100, 'Loss must be between 0% and 100%');
  return (1 / (1 - lossPct / 100) - 1) * 100;
}
