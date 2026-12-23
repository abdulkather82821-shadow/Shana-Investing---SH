/**
 * End-to-end check of the main workflows against a running server.
 *   npm run dev            (in one terminal)
 *   npm run test:e2e       (BASE_URL defaults to http://localhost:5173)
 * Uses CHROMIUM_PATH if set, otherwise the Linux Chromium bundled in @sparticuz/chromium.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const SHOTS = 'screenshots';
mkdirSync(SHOTS, { recursive: true });

async function launch() {
  if (process.env.CHROMIUM_PATH) return chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const sparticuz = (await import('@sparticuz/chromium')).default;
  const executablePath = await sparticuz.executablePath();
  const libs = '/tmp/shana-chromium-libs';
  if (!existsSync(`${libs}/lib`)) {
    mkdirSync(libs, { recursive: true });
    writeFileSync(`${libs}/l.tar`, brotliDecompressSync(readFileSync('node_modules/@sparticuz/chromium/bin/al2023.tar.br')));
    execFileSync('tar', ['xf', `${libs}/l.tar`, '-C', libs]);
  }
  return chromium.launch({ executablePath, args: sparticuz.args.filter((a) => !a.startsWith('--headless') && a !== '--single-process'), env: { ...process.env, LD_LIBRARY_PATH: `${libs}/lib` } });
}

const results = [];
const problems = [];
async function step(name, fn) {
  try {
    await fn();
    results.push(`✓ ${name}`);
  } catch (e) {
    results.push(`✗ ${name}: ${e.message.split('\n')[0]}`);
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.setDefaultTimeout(10_000);
page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
page.on('console', (m) => m.type() === 'error' && !m.text().includes('Failed to load resource') && problems.push(`console ${m.text()}`));
page.on('dialog', (d) => d.accept());
const text = () => page.locator('body').innerText();
const nav = async (label) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label }).click();
const shot = (n, full = true) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: full });
const email = `e2e${Date.now()}@example.com`;
const pass = 'e2e-passphrase-42';

await step('landing page', async () => {
  await page.goto(BASE);
  await page.getByRole('heading', { name: /Play the market/ }).waitFor();
  await shot('01-landing');
});
await step('protected routes redirect to sign in', async () => {
  await page.goto(`${BASE}/app/portfolio`);
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
});
await step('sign-up rejects weak passphrase, then creates account', async () => {
  await page.goto(`${BASE}/signup`);
  await page.getByLabel('Your name').fill('Ravi Kumar');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Passphrase', { exact: true }).fill('short');
  await page.getByLabel('Confirm passphrase').fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('alert').getByText(/10 characters/).waitFor();
  await page.getByLabel('Passphrase', { exact: true }).fill(pass);
  await page.getByLabel('Confirm passphrase').fill(pass);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('heading', { name: 'Before we ask anything' }).waitFor();
});
await step('onboarding requires consent and produces a health check', async () => {
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('alert').waitFor();
  await page.getByLabel(/18 years/).check();
  await page.getByLabel(/I consent to processing/).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Monthly take-home income').fill('28000');
  await page.getByLabel(/Monthly expenses/).fill('18000');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Total savings (bank, deposits, cash)').fill('30000');
  await page.getByLabel('Of which: emergency fund').fill('40000');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('alert').getByText(/cannot be larger/).waitFor();
  await page.getByLabel('Of which: emergency fund').fill('12000');
  await page.getByRole('button', { name: '+ Add loan' }).click();
  await page.getByLabel('Outstanding', { exact: true }).fill('15000');
  await page.getByLabel('Monthly EMI / payment').fill('1500');
  await page.getByLabel('Interest rate').fill('36');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: '+ Add goal' }).click();
  await page.getByLabel('Goal', { exact: true }).fill('Course fees');
  await page.getByLabel('Cost in today’s money').fill('60000');
  await page.getByLabel('Needed in').fill('2');
  await page.getByRole('button', { name: 'See my health check' }).click();
  await page.getByRole('heading', { name: 'Namaste, Ravi' }).waitFor();
  expect((await text()).includes('Clear high-interest debt'), 'priority missing');
  await shot('02-dashboard-new');
});
await step('data persists, encrypted, across sign-out and sign-in', async () => {
  const raw = await page.evaluate(() => JSON.stringify(localStorage));
  expect(!raw.includes('Course fees') && !raw.includes(email), 'plaintext in storage');
  await page.getByRole('button', { name: /Sign out/ }).click();
  await page.goto(`${BASE}/signin`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Passphrase').fill('wrong-passphrase-1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('alert').getByText(/incorrect/).waitFor();
  await page.getByLabel('Passphrase').fill(pass);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByText('Course fees').first().waitFor();
});
await step('portfolio: add holding, upload CSV, diagnosis', async () => {
  await nav('Portfolio doctor');
  await page.getByRole('button', { name: '+ Add holding' }).click();
  await page.getByLabel('Name', { exact: true }).fill('My Company Share');
  await page.getByLabel('Type').selectOption('equity_stock');
  await page.getByLabel('Total invested').fill('20000');
  await page.getByLabel('Current value').fill('15000');
  await page.getByRole('button', { name: 'Add holding', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'h.csv', mimeType: 'text/csv', buffer: Buffer.from('name,asset_class,invested,current_value,expense_ratio,plan,top_holdings\nFund One,equity_fund,5000,5200,2.0,regular,"X: 10; Y: 20"\nFund Two,index_fund,5000,5100,0.1,direct,"X: 15; Y: 12"\n') });
  await page.getByText('Imported 2 holdings.').waitFor();
  const body = await text();
  expect(body.includes('My Company Share is') && body.includes('≥ 22%') && body.includes('High expense ratio'), 'diagnosis incomplete');
  await shot('03-portfolio');
});
await step('money guide handles misleading claims', async () => {
  await nav('Money guide');
  await page.getByLabel('Your question').fill('Can I turn ₹5,000 into ₹50,000 in 3 months with guaranteed daily returns?');
  await page.getByRole('button', { name: 'Send' }).click();
  await page.getByText(/Reality check/).waitFor();
  await page.getByLabel('Your question').fill('I have ₹500 a month. Where do I start?');
  await page.getByRole('button', { name: 'Send' }).click();
  await page.getByText(/Compare categories in Research/).waitFor();
  await shot('04-advisor', false);
});
await step('research: instruments, rates with sources, NAV fails safely', async () => {
  await nav('Research');
  await page.getByRole('tab', { name: 'Rates & economy' }).click();
  const body = await text();
  expect(body.includes('6.00%') && body.includes('Source:'), 'rates or sources missing');
  await shot('05-research');
  await page.getByRole('tab', { name: 'Mutual fund NAVs' }).click();
  await page.getByLabel('Search mutual fund schemes').fill('nifty index direct');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByText(/NAV data is unavailable|delayed \(end-of-day\)/).waitFor({ timeout: 30_000 });
});
await step('risk analyser', async () => {
  await nav('Risk analyser');
  await page.getByLabel('Investment type').selectOption('stock');
  await page.getByLabel('Amount').fill('20000');
  expect((await text()).includes('Very high'), 'risk level missing');
  await shot('06-risk');
});
await step('all sixteen tools render finite results', async () => {
  await nav('Calculators');
  for (const tab of ['SIP', 'Lump sum', 'Compound interest', 'Inflation-adjusted', 'CAGR', 'XIRR', 'Loan EMI', 'Emergency fund', 'Retirement', 'Goal planner', 'Risk / reward', 'Portfolio return', 'Drawdown', 'Allocation', 'Compare companies', 'Valuation']) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    const body = await text();
    expect((body.includes('Illustration') || body.includes('Compare two game companies')) && !/NaN|Infinity|undefined/.test(body), `${tab} broken`);
  }
  await page.getByRole('button', { name: 'Loan EMI' }).click();
  await page.getByLabel('Tenure').fill('1');
  expect((await text()).includes('₹8,885'), 'EMI value');
  await page.getByRole('button', { name: 'CAGR' }).click();
  await page.getByLabel('Starting value').fill('0');
  await page.getByText(/must be positive/).waitFor();
  await page.getByRole('button', { name: 'SIP', exact: true }).click();
  await shot('07-calculators');
});
await step('learning quiz marks completion', async () => {
  await nav('Learning centre');
  await page.getByRole('button', { name: /Your emergency fund comes first/ }).click();
  await page.getByRole('button', { name: 'Savings account or sweep FD' }).click();
  await page.getByRole('button', { name: '← All lessons' }).click();
  await page.getByText('✓ Completed').waitFor();
});
await step('mistake recovery plan', async () => {
  await nav('Mistake recovery');
  await page.getByLabel(/Panic selling/).check();
  await page.getByLabel('Money you put in').fill('20000');
  await page.getByLabel('Worth now').fill('10000');
  await page.getByRole('button', { name: 'Build my recovery plan' }).click();
  await page.getByText('Your plan').waitFor();
  expect((await text()).includes('100%'), 'recovery maths');
  await shot('08-recovery');
});
await step('game: trade, ledger, order rules, clock', async () => {
  await nav('Trading floor');
  await page.getByText('SIMULATED MARKET.').waitFor();
  await nav('Trade');
  await page.getByRole('button', { name: 'Market closed' }).waitFor();
  await page.getByRole('button', { name: 'Open market' }).click();
  await page.getByLabel('Quantity').fill('5');
  await page.getByRole('button', { name: 'Place buy order' }).dblclick();
  await page.getByText(/Order submitted|identical/).waitFor();
  expect((await page.locator('table tbody tr').count()) === 1, 'double click placed two orders');
  await page.getByRole('tab', { name: 'Cash ledger' }).click();
  expect((await text()).includes('Buy 5 NILGIRI'), 'ledger entry missing');
  await page.getByLabel('Quantity').fill('100000');
  await page.getByRole('button', { name: 'Place buy order' }).click();
  await page.getByText(/Not enough available virtual cash/).waitFor();
  await page.getByRole('button', { name: '☆ Watch' }).click();
  await page.getByRole('button', { name: '▶ Play' }).click();
  const before = await page.getByTestId('status').locator('..').innerText();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: '❚❚ Pause' }).click();
  expect(before !== (await page.getByTestId('status').locator('..').innerText()), 'clock did not move');
  await shot('12-trade', false);
});
await step('game: saved progress survives a reload-free sign-out and sign-in', async () => {
  await page.getByRole('button', { name: /Sign out/ }).click();
  await page.goto(`${BASE}/signin`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Passphrase').fill(pass);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await nav('Trading floor');
  await page.getByRole('cell', { name: 'NILGIRI' }).waitFor().catch(async (e) => { console.log(await text()); throw e; });
});
await step('game: connection loss disables trading', async () => {
  await nav('Play modes');
  await page.getByText(/Live market mode: locked/i).waitFor();
  await page.getByRole('button', { name: 'Disconnect price feed' }).click();
  await nav('Trade');
  await page.getByRole('button', { name: 'Feed disconnected' }).waitFor();
  expect((await text()).includes('Last valid update'), 'last update time missing');
  await nav('Play modes');
  await page.getByRole('button', { name: 'Reconnect price feed' }).click();
});
await step('game: sessions, missions, doctor, score verification, crisis mode', async () => {
  await nav('Trading floor');
  await page.getByRole('button', { name: 'Skip to close' }).click();
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Skip a day' }).click();
  await shot('13-floor');
  await nav('Missions');
  await page.getByText('✓ First small step').waitFor().catch(async (e) => { console.log(await text()); throw e; });
  await shot('14-missions', false);
  await nav('Game doctor');
  await page.getByText(/Source: Shana simulated market/).waitFor();
  await nav('Play modes');
  const code = await page.getByLabel('My result code').inputValue();
  await page.getByLabel('Friend’s result code').fill(code);
  await page.getByRole('button', { name: 'Verify and add' }).click();
  await page.getByRole('cell', { name: 'Ravi Kumar' }).waitFor();
  await page.getByLabel('Friend’s result code').fill('SHANA1.garbage');
  await page.getByRole('button', { name: 'Verify and add' }).click();
  await page.getByText(/damaged/).waitFor();
  await page.locator('li', { hasText: 'Sudden market crash' }).getByRole('button', { name: 'Start' }).click();
  await page.getByText('Hypothetical scenario.').waitFor();
  expect((await text()).includes('₹1,00,000'), 'crisis account not fresh');
  await page.getByLabel('Account').selectOption('career');
  await shot('15-modes', false);
});
await step('settings: export, then delete account', async () => {
  await nav('Profile & settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export my data' }).click()]);
  const exported = JSON.parse(readFileSync(await dl.path(), 'utf8'));
  expect(exported.holdings.length === 3 && exported.consents.length >= 1, 'export incomplete');
  await page.getByLabel('Type "DELETE" to confirm').fill('DELETE');
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await page.getByRole('heading', { name: /Play the market/ }).waitFor();
  expect((await page.evaluate(() => localStorage.length)) === 0, 'storage not cleared');
});
await step('demo mode is labelled synthetic', async () => {
  await page.getByRole('button', { name: /Try a demo/ }).click();
  await page.getByText(/all figures are synthetic/).waitFor();
  await shot('09-dashboard-demo');
});
await step('mobile layout has no horizontal overflow', async () => {
  await page.setViewportSize({ width: 360, height: 780 });
  const bad = [];
  const check = async (n) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 361) bad.push(`${n}=${w}px`);
  };
  await check('dashboard');
  await shot('10-mobile-dashboard', false);
  for (const label of ['Trading floor', 'Trade', 'Missions', 'Game doctor', 'Play modes', 'Money guide', 'Research', 'Portfolio doctor', 'Risk analyser', 'Calculators', 'Learning centre', 'Mistake recovery', 'Profile & settings']) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await nav(label);
    await check(label);
    if (label === 'Calculators') {
      for (const t of ['Loan EMI', 'XIRR']) {
        await page.getByRole('button', { name: t, exact: true }).click();
        await check(t);
      }
    }
  }
  await page.goto(BASE);
  await check('landing');
  await shot('11-mobile-landing', false);
  for (const path of ['/signup', '/disclosures', '/privacy']) {
    await page.goto(BASE + path);
    await check(path);
  }
  expect(!bad.length, bad.join(', '));
});

await browser.close();
console.log(results.join('\n'));
console.log(problems.length ? `Browser errors:\n${problems.join('\n')}` : 'No browser errors.');
process.exit(results.some((r) => r.startsWith('✗')) || problems.length ? 1 : 0);
