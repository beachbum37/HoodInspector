// Tire purchases: fill in the missing date or odometer from the mileage history, then work out
// age, miles on the tires and tread-warranty miles left. Pure, so it can be tested.

import { addDays, daysUntil, fromISODate } from './dates.ts';
import { estimatedToday, milesPerYear } from './maintenance.ts';
import { sortedReadings, toUnit, todayISO } from './mileage.ts';
import type { ISODate, TireSet, Unit, Vehicle } from './types.ts';

/** Tires are commonly replaced by this age even with tread left (carmakers often say 6 years). */
export const TIRE_AGE_MONTHS = 72;

export const WHICH_LABEL: Record<TireSet['which'], string> = { all: 'All four', front: 'Front pair', rear: 'Rear pair', one: 'One tire' };

const days = (from: ISODate, to: ISODate) => -daysUntil(from, fromISODate(to));
/** Don't project more than this far past the mileage history; a guess beyond it would mislead. */
const MAX_PROJECT_DAYS = 366;

/** Odometer on a date: between two readings it's interpolated, otherwise projected at the driving rate (up to a year out). */
export function milesOn(v: Vehicle, date: ISODate, unit: Unit): number | undefined {
  const r = sortedReadings(v).map((x) => ({ date: x.date, miles: toUnit(x.value, x.unit, unit) }));
  if (r.length === 0) return undefined;
  const { perYear } = milesPerYear(v, unit);
  for (let i = 1; i < r.length; i++) {
    if (r[i - 1].date <= date && date <= r[i].date) {
      const span = days(r[i - 1].date, r[i].date);
      return Math.round(span ? r[i - 1].miles + ((r[i].miles - r[i - 1].miles) * days(r[i - 1].date, date)) / span : r[i].miles);
    }
  }
  const near = date < r[0].date ? r[0] : r[r.length - 1];
  const span = days(near.date, date);
  if (Math.abs(span) > MAX_PROJECT_DAYS) return undefined;
  const est = Math.round(near.miles + (perYear * span) / 365);
  return est > 0 ? est : undefined;
}

/** Date the odometer showed this many miles (the inverse of milesOn). */
export function dateAt(v: Vehicle, miles: number, unit: Unit): ISODate | undefined {
  const r = sortedReadings(v).map((x) => ({ date: x.date, miles: toUnit(x.value, x.unit, unit) }));
  if (r.length === 0) return undefined;
  const { perYear } = milesPerYear(v, unit);
  for (let i = 1; i < r.length; i++) {
    if (r[i - 1].miles <= miles && miles <= r[i].miles && r[i].miles > r[i - 1].miles) {
      return addDays(r[i - 1].date, Math.round((days(r[i - 1].date, r[i].date) * (miles - r[i - 1].miles)) / (r[i].miles - r[i - 1].miles)));
    }
  }
  const near = miles < r[0].miles ? r[0] : r[r.length - 1];
  const span = Math.round(((miles - near.miles) / perYear) * 365);
  return Math.abs(span) > MAX_PROJECT_DAYS ? undefined : addDays(near.date, span);
}

export type TireStatus = {
  set: TireSet;
  date?: ISODate;
  miles?: number;
  estimated: 'date' | 'miles' | null; // which one we worked out
  ageMonths?: number;
  milesOn?: number; // driven on these tires so far (projected to today)
  warrantyLeft?: number;
  old: boolean; // at or past TIRE_AGE_MONTHS
};

export function tireStatus(v: Vehicle, set: TireSet, today = todayISO()): TireStatus {
  const date = set.date ?? (set.miles !== undefined ? dateAt(v, set.miles, set.unit) : undefined);
  const miles = set.miles ?? (set.date ? milesOn(v, set.date, set.unit) : undefined);
  const estimated = set.date && set.miles !== undefined ? null : set.date ? 'miles' : 'date';
  const now = estimatedToday(v, today);
  const nowMiles = now ? toUnit(now.miles, now.unit, set.unit) : undefined;
  const ageMonths = date && date <= today ? Math.floor(days(date, today) / 30.44) : undefined;
  const driven = miles !== undefined && nowMiles !== undefined ? Math.max(0, Math.round(nowMiles - miles)) : undefined;
  return {
    set, date, miles, estimated: date === undefined && miles === undefined ? null : estimated, ageMonths, milesOn: driven,
    warrantyLeft: set.treadWarrantyMiles && driven !== undefined ? set.treadWarrantyMiles - driven : undefined,
    old: ageMonths !== undefined && ageMonths >= TIRE_AGE_MONTHS,
  };
}

/** Tire sets, newest first (by known or estimated date). */
export function tireHistory(v: Vehicle, today = todayISO()): TireStatus[] {
  return (v.tires ?? []).map((t) => tireStatus(v, t, today)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export function formatAge(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} month${m === 1 ? '' : 's'}`;
  return m ? `${y} yr ${m} mo` : `${y} year${y === 1 ? '' : 's'}`;
}
