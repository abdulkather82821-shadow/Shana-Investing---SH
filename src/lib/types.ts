export type RiskTolerance = 'low' | 'medium' | 'high';
export type Experience = 'none' | 'beginner' | 'intermediate' | 'experienced';

export interface Loan {
  id: string;
  name: string;
  outstanding: number;
  emi: number;
  ratePct: number;
}

export interface Goal {
  id: string;
  name: string;
  target: number; // cost in today's rupees
  saved: number;
  years: number;
}

export interface FinancialProfile {
  age: number;
  monthlyIncome: number;
  monthlyExpenses: number; // excluding EMIs
  savings: number; // total savings the user reports (bank, deposits, cash)
  emergencyFund: number; // portion of savings set aside for emergencies
  dependants: number;
  hasHealthCover: boolean;
  hasTermCover: boolean;
  loans: Loan[];
  experience: Experience;
  horizonYears: number;
  riskTolerance: RiskTolerance;
  updatedAt: string;
}

export const ASSET_CLASSES = {
  equity_stock: 'Direct shares',
  equity_fund: 'Equity mutual fund',
  index_fund: 'Index fund / equity ETF',
  debt_fund: 'Debt / liquid fund',
  hybrid_fund: 'Hybrid fund',
  gold: 'Gold (ETF / SGB / physical)',
  fd_rd: 'Bank FD / RD',
  govt: 'PPF / small savings / G-Sec',
  cash: 'Savings account / cash',
  other: 'Other (crypto, unlisted, etc.)',
} as const;
export type AssetClass = keyof typeof ASSET_CLASSES;

export interface Holding {
  id: string;
  name: string;
  assetClass: AssetClass;
  invested: number;
  currentValue: number;
  valueAsOf: string;
  startDate?: string;
  expenseRatioPct?: number;
  plan?: 'direct' | 'regular';
  amfiCode?: string;
  units?: number;
  /** For funds: top underlying stocks from the official factsheet, used for overlap. */
  topHoldings?: { name: string; weight: number }[];
}

export interface WatchItem {
  id: string;
  kind: 'fund' | 'stock';
  name: string;
  code?: string; // AMFI scheme code or NSE symbol
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  at: string;
  source?: 'rules' | 'ai';
  flags?: string[];
  links?: { label: string; href: string }[];
}

export interface Consent {
  purpose: 'core' | 'ai';
  granted: boolean;
  at: string;
  noticeVersion: string;
}

export interface UserData {
  version: 1;
  displayName: string;
  profile: FinancialProfile | null;
  goals: Goal[];
  holdings: Holding[];
  watchlist: WatchItem[];
  chat: ChatMessage[];
  lessonsDone: string[];
  consents: Consent[];
  game?: import('../game/state.js').GameData;
  isDemo?: boolean;
}

export const NOTICE_VERSION = '2026-12-01';

export const emptyData = (displayName = ''): UserData => ({
  version: 1,
  displayName,
  profile: null,
  goals: [],
  holdings: [],
  watchlist: [],
  chat: [],
  lessonsDone: [],
  consents: [],
});

export const hasConsent = (data: UserData, purpose: Consent['purpose']) =>
  [...data.consents].reverse().find((c) => c.purpose === purpose)?.granted === true;
