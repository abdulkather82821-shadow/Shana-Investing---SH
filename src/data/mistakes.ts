export interface Mistake {
  id: string;
  title: string;
  why: string;
  signs: string[];
  doNow: string[];
  rebuild: string[];
}

export const MISTAKES: Mistake[] = [
  { id: 'rumour', title: 'Buying on rumours or tips', why: 'Tips often reach you after others have bought; you may be the exit for them.', signs: ['You could not explain why you bought', 'Source was a message, video or friend'], doNow: ['Do not buy more just to “average down”', 'Check exchange filings for real news', 'Leave tip groups'], rebuild: ['Write a one-paragraph reason before any future purchase', 'Cap direct shares at a small part of savings'] },
  { id: 'panic', title: 'Panic selling', why: 'Selling in a fall locks in the loss and often misses the recovery.', signs: ['Sold because prices fell, not because facts changed', 'Checking prices many times a day'], doNow: ['Pause for 48 hours before any more trades', 'Separate money needed soon from long-term money'], rebuild: ['Hold only as much equity as lets you sleep', 'Check the portfolio monthly or quarterly, not hourly'] },
  { id: 'chasing', title: 'Chasing high returns', why: 'Last year’s best fund or sector is often not next year’s. Very high promised returns are a fraud signal.', signs: ['Picked the top of a 1-year return list', 'Attracted by “double your money”'], doNow: ['Stop new money into the product until you understand its risks', 'Verify SEBI/RBI registration'], rebuild: ['Choose by goal, horizon, cost and risk — not by recent returns'] },
  { id: 'borrowed', title: 'Investing borrowed money', why: 'Losses remain yours while interest keeps growing.', signs: ['Used credit card, personal loan, gold loan or money from family to trade', 'Using margin funding'], doNow: ['Stop further borrowing immediately', 'List every loan and rate; pay costliest first', 'Speak to your lender about restructuring; free help from RBI-recognised financial literacy centres'], rebuild: ['Invest only surplus income after EMIs and emergency savings'] },
  { id: 'concentration', title: 'Overconcentration', why: 'One company or sector can fall and stay down for years.', signs: ['One holding above 25%', 'Mostly your employer’s shares'], doNow: ['Stop adding to the large holding', 'Check tax before selling'], rebuild: ['Spread new money across asset classes until no single share exceeds ~10%'] },
  { id: 'costs', title: 'Ignoring costs', why: 'Fees, taxes and frequent trading quietly compound against you.', signs: ['Frequent switching', 'Unaware of expense ratio or brokerage'], doNow: ['Total last year’s brokerage, DP, STT and fees', 'Check exit loads'], rebuild: ['Prefer low-cost direct or index options where suitable', 'Trade less'] },
  { id: 'social', title: 'Following social media tips', why: 'Many influencers are paid or unregistered; losses are not their problem.', signs: ['Followed a channel’s calls', 'Paid for a “premium group”'], doNow: ['Stop paying for calls', 'Report unregistered advisers to SEBI'], rebuild: ['Use official sources; verify anyone offering advice is SEBI-registered'] },
  { id: 'noefund', title: 'Investing without emergency savings', why: 'A surprise bill forces selling at a loss or borrowing.', signs: ['Less than 1 month of expenses in cash', 'Redeemed investments for bills'], doNow: ['Pause new risk investments', 'Direct surplus to a savings account'], rebuild: ['Build 3–6 months, then restart small SIPs'] },
];
