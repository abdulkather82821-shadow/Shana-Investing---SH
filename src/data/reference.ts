/**
 * Dated reference figures. Each has a source and a validity window; the UI marks them
 * "may be out of date" once the window passes. Update when the source publishes new values.
 * Last reviewed: 23 Dec 2026.
 */
export interface Sourced {
  asOf: string;
  validUntil: string;
  source: string;
  url: string;
}

export const SMALL_SAVINGS: Sourced & { period: string; rows: { name: string; rate: number; min: string; lockIn: string }[] } = {
  period: '1 October – 31 December 2026 (Q3 FY 2026-27)',
  asOf: '2026-09-30',
  validUntil: '2026-12-31',
  source: 'Ministry of Finance OM F.No.1/4/2019-NS dated 30 Sep 2026 (rates unchanged); India Post',
  url: 'https://www.indiapost.gov.in/',
  rows: [
    { name: 'Post Office Savings Account', rate: 4.0, min: '₹500', lockIn: 'None' },
    { name: '5-year Post Office Recurring Deposit', rate: 6.7, min: '₹100/month', lockIn: '5 years' },
    { name: '1-year Time Deposit', rate: 6.9, min: '₹1,000', lockIn: '1 year' },
    { name: '5-year Time Deposit', rate: 7.5, min: '₹1,000', lockIn: '5 years' },
    { name: 'Public Provident Fund (PPF)', rate: 7.1, min: '₹500/year', lockIn: '15 years' },
    { name: 'National Savings Certificate', rate: 7.7, min: '₹1,000', lockIn: '5 years' },
    { name: 'Kisan Vikas Patra', rate: 7.5, min: '₹1,000', lockIn: 'Matures in 115 months' },
    { name: 'Monthly Income Account', rate: 7.4, min: '₹1,000', lockIn: '5 years' },
    { name: 'Sukanya Samriddhi (girl child)', rate: 8.2, min: '₹250/year', lockIn: 'Until age 21 of child' },
    { name: 'Senior Citizens Savings Scheme', rate: 8.2, min: '₹1,000', lockIn: '5 years (age 60+)' },
  ],
};

export const MACRO: (Sourced & { label: string; value: string })[] = [
  {
    label: 'RBI policy repo rate',
    value: '6.00%',
    asOf: '2026-12-04',
    validUntil: '2027-02-05',
    source: 'RBI Monetary Policy Committee resolution, 4 Dec 2026',
    url: 'https://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=64117',
  },
  {
    label: 'CPI inflation (Nov 2026, year-on-year, provisional)',
    value: '6.17%',
    asOf: '2026-12-14',
    validUntil: '2027-01-12',
    source: 'MoSPI / PIB press release, 14 Dec 2026',
    url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=2349348&reg=48&lang=2',
  },
];

export const TAX_NOTE: Sourced & { points: string[] } = {
  asOf: '2026-04-01',
  validUntil: '2027-03-31',
  source: 'Income-tax Act, 2025 (Tax Year 2026-27). Verify with the Income Tax Department or a tax professional.',
  url: 'https://www.incometax.gov.in/',
  points: [
    'Listed shares and equity mutual funds held 12 months or less: short-term gains taxed at 20% (plus cess/surcharge).',
    'Held more than 12 months: long-term gains above ₹1.25 lakh a year taxed at 12.5% (plus cess/surcharge).',
    'Debt mutual fund units bought on or after 1 April 2023 are taxed at your slab rate, whatever the holding period.',
    'Bank FD/RD interest is taxed at your slab rate; TDS may apply.',
  ],
};

export interface Category {
  id: string;
  title: string;
  what: string;
  goodFor: string;
  risks: string;
  start: string;
  links: { label: string; href: string }[];
}

export const CATEGORIES: Category[] = [
  { id: 'fd', title: 'Fixed & recurring deposits', what: 'Money lent to a bank for a fixed term at a fixed rate.', goodFor: 'Short-term goals and emergency money (with sweep or breakable FDs).', risks: 'Inflation can outpace the after-tax return; DICGC cover is limited to ₹5 lakh per depositor per bank.', start: 'RDs often start at ₹100/month. Rates differ by bank — compare on official bank websites.', links: [{ label: 'DICGC deposit insurance', href: 'https://www.dicgc.org.in/FAQs' }] },
  { id: 'smallsave', title: 'PPF & post office savings', what: 'Government-backed small savings schemes with quarterly-reviewed rates.', goodFor: 'Long-term, capital-protected savings.', risks: 'Long lock-ins; limited early withdrawal; rates can change.', start: 'PPF from ₹500 a year (max ₹1.5 lakh). Open at post offices or many banks.', links: [{ label: 'India Post', href: 'https://www.indiapost.gov.in/' }] },
  { id: 'gsec', title: 'Government securities & T-bills', what: 'Lending to the Government of India (or a state). T-bills mature in 91, 182 or 364 days.', goodFor: 'Larger short-term sums (T-bills) or long-term income (G-Secs).', risks: 'Very low default risk, but long bonds fall in price when rates rise; secondary market can be thin.', start: 'RBI Retail Direct: free account, minimum ₹10,000 per auction bid.', links: [{ label: 'RBI Retail Direct', href: 'https://rbiretaildirect.org.in/' }] },
  { id: 'mf', title: 'Mutual funds', what: 'A pooled fund run by a SEBI-regulated asset manager. NAV is published daily.', goodFor: 'Diversification with small amounts through SIPs.', risks: 'No guaranteed return. Check the risk-o-meter, expense ratio, exit load and fund category.', start: 'Many schemes allow SIPs of ₹100–₹500. Direct plans cost less than regular plans.', links: [{ label: 'AMFI', href: 'https://www.amfiindia.com/' }, { label: 'SEBI investor site', href: 'https://investor.sebi.gov.in/' }] },
  { id: 'index', title: 'Index funds & ETFs', what: 'Funds that copy an index such as the Nifty 50 or Sensex.', goodFor: 'Low-cost long-term equity exposure.', risks: 'Falls as much as the market does. ETFs need a demat account and can have wide buy–sell gaps.', start: 'Index funds: SIP from about ₹100–₹500. SEBI caps the base expense ratio of index funds/ETFs at 0.90%; many charge much less.', links: [{ label: 'NSE indices', href: 'https://www.niftyindices.com/' }] },
  { id: 'equity', title: 'Indian shares (NSE/BSE)', what: 'Part-ownership of a listed company.', goodFor: 'Investors with 7+ years, an emergency fund and time to study companies.', risks: 'Prices can fall sharply or to zero. Tips and rumours are a common source of loss.', start: 'Read the annual report and exchange filings first.', links: [{ label: 'NSE', href: 'https://www.nseindia.com/' }, { label: 'BSE', href: 'https://www.bseindia.com/' }, { label: 'Check SEBI intermediaries', href: 'https://www.sebi.gov.in/sebiweb/other/OtherAction.do?doRecognised=yes' }] },
];

export const RESEARCH_CHECKLIST = [
  'What does the company sell, and who pays for it? Can you explain it in two sentences?',
  'Revenue and profit over 5 years (annual report, not social media).',
  'Is operating cash flow broadly in line with reported profit?',
  'Debt: can interest be paid comfortably from operating profit?',
  'Promoter holding and pledged shares (exchange shareholding pattern).',
  'Auditor qualifications, related-party transactions, frequent auditor changes.',
  'Valuation versus its own history and peers — a great company can be a poor purchase.',
  'What would make you wrong? Write it down before buying.',
];

export const HELPLINES = [
  { label: 'Cyber financial fraud: call 1930 (act within hours)', href: 'https://cybercrime.gov.in/' },
  { label: 'SEBI SCORES complaints', href: 'https://scores.sebi.gov.in/' },
  { label: 'RBI Ombudsman (banks, NBFCs): 14448', href: 'https://cms.rbi.org.in/' },
];
