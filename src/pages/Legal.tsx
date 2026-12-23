import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '../components/Layout.js';
import { HELPLINES } from '../data/reference.js';
import { NOTICE_VERSION } from '../lib/types.js';

const Page = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="mx-auto max-w-3xl px-4 py-8">
    <Link to="/"><Logo /></Link>
    <h1 className="mt-6 text-3xl font-extrabold">{title}</h1>
    <div className="mt-4 space-y-3 text-sm leading-relaxed [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
  </div>
);

export const Disclosures = () => (
  <Page title="Disclosures & risk warnings">
    <p><strong>Shana Investing is not registered with SEBI</strong> as an Investment Adviser (SEBI (Investment Advisers) Regulations, 2013) or Research Analyst. It provides financial education, research information and decision-support tools only. Nothing here is a recommendation to buy, sell or hold any security or product.</p>
    <h2>Risk warnings</h2>
    <ul>
      <li>Investments in securities markets are subject to market risks. Read all related documents carefully before investing.</li>
      <li>Past performance does not indicate future returns. No return is guaranteed by this app.</li>
      <li>Calculator outputs are hypothetical illustrations based on assumptions you choose.</li>
      <li>You can lose some or all of the money you invest.</li>
    </ul>
    <h2>Conflicts of interest</h2>
    <p>Shana Investing currently earns no commission, referral fee or advertising income from any financial product, broker or fund. If that changes, it must be disclosed here before it applies.</p>
    <h2>Data</h2>
    <ul>
      <li>Mutual fund NAVs: AMFI daily file — end-of-day, delayed.</li>
      <li>Rates and inflation: dated figures from official releases, with a validity window.</li>
      <li>Share prices: not provided (needs a licensed data agreement).</li>
    </ul>
    <h2>Complaints</h2>
    <ul>{HELPLINES.map((h) => <li key={h.href}><a className="link" href={h.href} target="_blank" rel="noreferrer">{h.label}</a></li>)}</ul>
  </Page>
);

export const Privacy = () => (
  <Page title="Privacy notice">
    <p>Version {NOTICE_VERSION}. Prepared with the Digital Personal Data Protection Act, 2023 and DPDP Rules, 2025 in mind. The operator must complete the contact details below and have this reviewed by a lawyer before public launch.</p>
    <h2>Data we process</h2>
    <ul><li>Account: name, email, password/passphrase (never stored in readable form).</li><li>Finances you enter: income, expenses, savings, loans, insurance, goals, holdings, watchlist, chat.</li></ul>
    <h2>Purpose</h2>
    <p>Only to provide the features you use. No advertising, profiling for sale, or sharing without consent.</p>
    <h2>Where it is kept</h2>
    <ul>
      <li><b>Device vault:</b> encrypted (AES-256-GCM) in your browser; never uploaded.</li>
      <li><b>Cloud account (if enabled):</b> Supabase database with row-level security; encrypted in transit and at rest by the provider.</li>
      <li><b>AI model (optional, consent required):</b> your question and a rounded summary are sent to the configured AI provider.</li>
      <li><b>NAV search:</b> scheme search text is sent to our server, which reads AMFI data. It is not linked to your account.</li>
    </ul>
    <h2>Your rights</h2>
    <p>Access and export, correct, erase, withdraw consent (Settings), nominate another person, and raise a grievance with the operator and then the Data Protection Board of India.</p>
    <h2>Children</h2>
    <p>The service is for adults (18+).</p>
    <h2>Grievance officer</h2>
    <p className="rounded-lg border border-dashed border-amber-400 bg-amber-50 p-3">[Operator: add name, email and address before launch.]</p>
  </Page>
);
