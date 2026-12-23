import { ASSET_CLASSES, type AssetClass, type Holding } from './types.js';

export const CSV_HEADER = 'name,asset_class,invested,current_value,start_date,expense_ratio,plan,amfi_code,units,top_holdings';

/** Minimal RFC-4180 parser (quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') row.push(cell), (cell = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell), rows.push(row), (row = []), (cell = '');
    } else cell += c;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** Parses "HDFC Bank:9.5; Infosys:6" */
export const parseTopHoldings = (s: string) =>
  s
    .split(/[;\n]/)
    .map((part) => {
      const m = part.match(/^\s*(.+?)\s*[:=\-–]\s*([\d.]+)\s*%?\s*$/);
      return m ? { name: m[1], weight: Number(m[2]) } : null;
    })
    .filter((x): x is { name: string; weight: number } => !!x && x.weight > 0 && x.weight <= 100);

const num = (s: string) => Number(s.replace(/[₹,\s%]/g, ''));
const isoDate = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : undefined);

export function holdingsFromCsv(text: string, today: string, id: () => string): { holdings: Holding[]; errors: string[] } {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''));
  if (!header) return { holdings: [], errors: ['The file is empty.'] };
  const col = Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), i]));
  const missing = ['name', 'asset_class', 'invested', 'current_value'].filter((k) => !(k in col));
  if (missing.length) return { holdings: [], errors: [`Missing columns: ${missing.join(', ')}`] };
  const holdings: Holding[] = [];
  const errors: string[] = [];
  rows.slice(0, 500).forEach((r, i) => {
    const get = (k: string) => (k in col ? (r[col[k]] ?? '').trim() : '');
    const assetClass = get('asset_class') as AssetClass;
    const invested = num(get('invested'));
    const currentValue = num(get('current_value'));
    if (!get('name') || !(assetClass in ASSET_CLASSES) || !(invested >= 0) || !(currentValue >= 0)) {
      errors.push(`Row ${i + 2}: check name, asset_class (${Object.keys(ASSET_CLASSES).join('|')}), and amounts.`);
      return;
    }
    const er = get('expense_ratio') ? num(get('expense_ratio')) : NaN;
    const units = get('units') ? num(get('units')) : NaN;
    const plan = get('plan').toLowerCase();
    holdings.push({
      id: id(),
      name: get('name').slice(0, 120),
      assetClass,
      invested,
      currentValue,
      valueAsOf: today,
      startDate: isoDate(get('start_date')),
      expenseRatioPct: er >= 0 && er < 10 ? er : undefined,
      plan: plan === 'direct' || plan === 'regular' ? plan : undefined,
      amfiCode: /^\d{5,7}$/.test(get('amfi_code')) ? get('amfi_code') : undefined,
      units: units > 0 ? units : undefined,
      topHoldings: parseTopHoldings(get('top_holdings')),
    });
  });
  return { holdings, errors };
}
