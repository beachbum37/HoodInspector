import type { ISODate } from './types.ts';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export function toISODate(d: Date): ISODate {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Local-time Date at the given hour for an ISO date (avoids UTC off-by-one). */
export function fromISODate(iso: ISODate, hour = 0): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, hour, 0, 0, 0);
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function addMonths(iso: ISODate, months: number): ISODate {
  const d = fromISODate(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return toISODate(d);
}

export function daysUntil(iso: ISODate, now = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((fromISODate(iso).getTime() - today.getTime()) / 86_400_000);
}

export function formatDate(iso?: ISODate): string {
  if (!iso) return '—';
  return fromISODate(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function valid(y: number, m: number, d: number): ISODate | null {
  if (y < 100) y += 2000;
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getMonth() !== m - 1) return null;
  return toISODate(dt);
}

/** Finds every date in a string, in order. Handles US numeric, ISO and month-name formats. */
export function findDates(text: string): ISODate[] {
  const found: { index: number; iso: ISODate }[] = [];
  const push = (index: number, iso: ISODate | null) => iso && found.push({ index, iso });

  for (const m of text.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
    push(m.index!, valid(+m[1], +m[2], +m[3]));
  }
  for (const m of text.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g)) {
    push(m.index!, valid(+m[3], +m[1], +m[2]));
  }
  for (const m of text.matchAll(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/g)) {
    const mi = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
    if (mi >= 0) push(m.index!, valid(+m[3], mi + 1, +m[2]));
  }
  found.sort((a, b) => a.index - b.index);
  return found.filter((f, i) => i === 0 || f.index !== found[i - 1].index).map((f) => f.iso);
}
