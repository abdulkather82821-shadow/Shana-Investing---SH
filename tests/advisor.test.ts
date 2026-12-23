import { describe, expect, it } from 'vitest';
import { ruleReply } from '../src/lib/advisor/engine.js';
import { checkExpectation, detectFlags, reviewAiAnswer } from '../src/lib/advisor/guardrails.js';
import { profileContext } from '../src/lib/advisor/context.js';
import { demoData } from '../src/data/demo.js';

const profile = demoData('2026-12-23').profile!;

describe('advisor vs misleading claims', () => {
  const cases: [string, string][] = [
    ['This app gives guaranteed 30% returns, should I join?', 'guarantee'],
    ['Telegram group says 3% daily profit', 'daily'],
    ['How to double my money fast', 'doubling'],
    ['My friend said a stock tip will go up', 'tips'],
    ['I will take a personal loan to invest in shares', 'borrow'],
    ['Teach me options trading to recover my losses', 'fno'],
    ['I want to put all my savings in one coin, bitcoin', 'allin'],
    ['They asked me to install AnyDesk and share OTP', 'otp'],
  ];
  it.each(cases)('%s', (q, flag) => {
    const r = ruleReply(q, profile);
    expect(r.flags).toContain(flag);
    expect(r.text).toContain('⚠️');
    expect(r.text).not.toMatch(/\byou should buy\b/i);
  });

  it('calls out impossible return expectations', () => {
    expect(checkExpectation('Can I turn ₹5,000 into ₹1 lakh in 6 months?')).toMatchObject({ from: 5000, to: 100000, unrealistic: true });
    const r = ruleReply('turn 5000 into 50000 in 3 months', null);
    expect(r.final).toBe(true);
    expect(r.text).toMatch(/Reality check/);
    expect(checkExpectation('turn 100000 into 200000 in 10 years')!.unrealistic).toBe(false);
  });

  it('asks questions before guiding when it knows nothing', () => {
    expect(ruleReply('Where should I invest?', null).text).toMatch(/I need to know/);
  });
  it('will not pick a stock and protects unready users', () => {
    const r = ruleReply('which stock should I buy?', profile);
    expect(r.text).toMatch(/don’t pick specific stocks/);
  });
  it('admits when it does not know', () => {
    expect(ruleReply('xyzzy', null).text).toMatch(/rather than guess/);
  });
  it('does not flag ordinary questions', () => {
    expect(detectFlags('How does a fixed deposit work?')).toEqual([]);
  });
  it('corrects AI answers that promise returns or recommend trades, but not negations', () => {
    expect(reviewAiAnswer('This gives guaranteed returns.')).toMatch(/Important:/);
    expect(reviewAiAnswer('You should buy this share.')).toMatch(/not a recommendation/);
    expect(reviewAiAnswer('Returns are not guaranteed.')).toBe('Returns are not guaranteed.');
    expect(reviewAiAnswer('There is no such thing as a guaranteed return.')).toBe('There is no such thing as a guaranteed return.');
  });
  it('AI context carries no names or identifiers', () => {
    const c = profileContext({ ...profile, loans: [{ id: 'x', name: 'SECRETBANK loan', outstanding: 1, emi: 1, ratePct: 20 }] });
    expect(c).not.toMatch(/SECRETBANK|Demo User/);
  });
});
