/** Parser for AMFI's official daily NAV file (end-of-day values; not live prices). */
export interface NavRecord {
  code: string;
  isin: string | null;
  name: string;
  plan: string;
  option: string;
  fundHouse: string;
  category: string;
  nav: number;
  date: string; // YYYY-MM-DD
}

const MONTHS: Record<string, string> = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
const toIso = (d: string) => {
  const m = d.trim().match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  const mm = m && MONTHS[m[2].toLowerCase()];
  return m && mm ? `${m[3]}-${mm}-${m[1].padStart(2, '0')}` : null;
};

/**
 * Handles both layouts: 8 columns (…;Scheme Name;Plan;Option;NAV;Date, current) and the older 6 columns (…;Name;NAV;Date).
 * NAV and date are read from the last two columns so an added column cannot silently shift them.
 */
export function parseNavFile(text: string): NavRecord[] {
  const out: NavRecord[] = [];
  let category = '';
  let fundHouse = '';
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('Scheme Code;')) continue;
    if (!line.includes(';')) {
      if (/schemes?\s*\(/i.test(line)) category = line;
      else fundHouse = line;
      continue;
    }
    const f = line.split(';');
    if (f.length < 6 || !/^\d+$/.test(f[0])) continue;
    const nav = Number(f[f.length - 2]);
    const date = toIso(f[f.length - 1]);
    if (!Number.isFinite(nav) || nav <= 0 || !date) continue;
    out.push({
      code: f[0],
      isin: f[1] && f[1] !== '-' ? f[1] : null,
      name: f[3].trim(),
      plan: f.length >= 8 ? f[4].trim() : '',
      option: f.length >= 8 ? f[5].trim() : '',
      fundHouse,
      category,
      nav,
      date,
    });
  }
  return out;
}

export function searchNav(records: NavRecord[], query: string, limit = 25) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return records
    .filter((r) => {
      const hay = `${r.name} ${r.plan} ${r.option} ${r.code} ${r.isin ?? ''}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}
