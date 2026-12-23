import { recoveryGainPct } from './finance.js';

export interface RecoveryInput {
  invested: number;
  currentValue: number;
  borrowed: number;
  monthlySurplus: number;
  emergencyMonths: number;
  urge: boolean; // wants to trade to win it back
}

export function recoveryAssessment(i: RecoveryInput) {
  const loss = Math.max(0, i.invested - i.currentValue);
  const lossPct = i.invested > 0 ? (loss / i.invested) * 100 : 0;
  const needed = lossPct < 100 ? recoveryGainPct(lossPct) : null;
  const rebuildMonths = loss === 0 ? 0 : i.monthlySurplus > 0 ? Math.ceil(loss / i.monthlySurplus) : null;
  const severity: 'urgent' | 'serious' | 'manageable' =
    i.borrowed > 0 || i.monthlySurplus <= 0 || (i.urge && lossPct > 30) ? 'urgent' : lossPct > 30 || i.emergencyMonths < 1 ? 'serious' : 'manageable';
  const steps = [
    'Pause: no new trades or investments for at least 7 days.',
    ...(i.urge ? ['Remove trading apps or turn off F&O access for now. Tell someone you trust.'] : []),
    ...(i.borrowed > 0 ? ['List every borrowed amount and rate. Pay the costliest first; talk to lenders early.'] : []),
    ...(i.emergencyMonths < 1 ? ['Rebuild one month of expenses in a savings account before investing again.'] : []),
    'Write down what happened and which rule would have prevented it.',
    rebuildMonths
      ? `Rebuild from income, not bets: saving your full surplus restores the lost amount in about ${rebuildMonths} months.`
      : loss > 0
        ? 'First create a monthly surplus by reviewing expenses and EMIs.'
        : 'No money lost: fix the habit before it costs you.',
  ];
  return { loss, lossPct, neededGainPct: needed, rebuildMonths, severity, steps };
}
