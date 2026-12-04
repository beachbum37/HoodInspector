// Upcoming maintenance: which schedule items come due next, and roughly when.
// Due mileage is plain math (last service + interval, or the next standard milestone);
// the date is predicted from how much the car is driven, assuming 10,000 mi a year
// until two readings give a real estimate.

import { addMonths, daysUntil, fromISODate, toISODate } from './dates.ts';
import { annualEstimate, latestReading, toUnit, todayISO } from './mileage.ts';
import type { ISODate, Schedule, ScheduleItem, Unit, Vehicle } from './types.ts';

export const DEFAULT_MILES_PER_YEAR = 10_000;

export type DueStatus = 'now' | 'soon' | 'later' | 'unknown';

export type Upcoming = {
  item: ScheduleItem;
  dueAtMiles?: number; // in the vehicle's unit
  milesToGo?: number;
  dueDate?: ISODate;
  daysToGo?: number;
  status: DueStatus;
  basis: 'service' | 'milestone' | 'time';
};

/** A generic schedule for when the lookup is unavailable. Clearly labeled as generic in the UI. */
export const GENERIC_ITEMS: ScheduleItem[] = [
  { key: 'oil_change', name: 'Oil and filter change', intervalMiles: 5_000, intervalMonths: 6 },
  { key: 'tire_rotation', name: 'Tire rotation', intervalMiles: 7_500, intervalMonths: null },
  { key: 'engine_air_filter', name: 'Engine air filter', intervalMiles: 30_000, intervalMonths: null },
  { key: 'cabin_air_filter', name: 'Cabin air filter', intervalMiles: 15_000, intervalMonths: 12 },
  { key: 'brake_fluid', name: 'Brake fluid', intervalMiles: null, intervalMonths: 36 },
  { key: 'coolant', name: 'Engine coolant', intervalMiles: 100_000, intervalMonths: 60 },
  { key: 'spark_plugs', name: 'Spark plugs', intervalMiles: 100_000, intervalMonths: null },
  { key: 'transmission_fluid', name: 'Transmission fluid', intervalMiles: 60_000, intervalMonths: null },
];

export function genericSchedule(forVehicle: string): Schedule {
  return { items: GENERIC_ITEMS, source: 'generic', forVehicle, fetchedAt: new Date().toISOString() };
}

/** Miles (in the vehicle's unit) driven per year, and whether that's the 10,000 mi assumption. */
export function milesPerYear(v: Vehicle, unit: Unit): { perYear: number; assumed: boolean } {
  const est = annualEstimate(v);
  if ('perYear' in est && est.perYear > 0) return { perYear: toUnit(est.perYear, est.unit, unit), assumed: false };
  return { perYear: toUnit(DEFAULT_MILES_PER_YEAR, 'mi', unit), assumed: true };
}

/** Today's mileage, projected forward from the latest reading at the driving rate. */
export function estimatedToday(v: Vehicle, today = todayISO()): { miles: number; unit: Unit } | undefined {
  const last = latestReading(v);
  if (!last) return undefined;
  const { perYear } = milesPerYear(v, last.unit);
  const days = Math.max(0, -daysUntil(last.date, fromISODate(today)));
  return { miles: Math.round(last.value + (perYear * days) / 365), unit: last.unit };
}

function statusFor(milesToGo: number | undefined, daysToGo: number | undefined, perYear: number): DueStatus {
  if (milesToGo === undefined && daysToGo === undefined) return 'unknown';
  const m = milesToGo ?? Infinity;
  const d = daysToGo ?? Infinity;
  const soonMiles = Math.max(1_000, perYear * 0.25); // about 3 months of driving
  if (m <= 500 || d <= 30) return 'now';
  if (m <= soonMiles || d <= 120) return 'soon';
  return 'later';
}

export function upcomingMaintenance(v: Vehicle, schedule: Schedule, today = todayISO()): Upcoming[] {
  const now = estimatedToday(v, today);
  if (!now) return [];
  const { perYear } = milesPerYear(v, now.unit);

  const list = schedule.items.map<Upcoming>((item) => {
    const done = v.serviced?.[item.key];
    const intervalMiles = item.intervalMiles ? toUnit(item.intervalMiles, 'mi', now.unit) : undefined;

    let dueAtMiles: number | undefined;
    let basis: Upcoming['basis'] = 'time';
    if (intervalMiles) {
      if (done) {
        dueAtMiles = done.miles + intervalMiles;
        basis = 'service';
      } else {
        // No service history: use the next standard milestone (e.g. every 30,000).
        dueAtMiles = Math.max(intervalMiles, Math.ceil(now.miles / intervalMiles) * intervalMiles);
        basis = 'milestone';
      }
    }
    const milesToGo = dueAtMiles !== undefined ? Math.round(dueAtMiles - now.miles) : undefined;
    const daysByMiles = milesToGo !== undefined ? Math.round((milesToGo / perYear) * 365) : undefined;

    // Time-based limits need to know when it was last done.
    const daysByTime = item.intervalMonths && done ? daysUntil(addMonths(done.date, item.intervalMonths), fromISODate(today)) : undefined;
    if (daysByTime !== undefined && dueAtMiles === undefined) basis = 'service';

    const candidates = [daysByMiles, daysByTime].filter((d): d is number => d !== undefined);
    const daysToGo = candidates.length ? Math.min(...candidates) : undefined;
    const dueDate = daysToGo !== undefined ? toISODate(new Date(fromISODate(today).getTime() + daysToGo * 86_400_000)) : undefined;

    return { item, dueAtMiles, milesToGo, dueDate, daysToGo, basis, status: statusFor(milesToGo, daysToGo, perYear) };
  });

  // Soonest first; items we can't date (time-only, never marked done) go last.
  return list.sort((a, b) => (a.daysToGo ?? Infinity) - (b.daysToGo ?? Infinity));
}

/** "about 3 weeks", "about 5 months", "about 2 years". */
export function roughTime(days: number): string {
  if (days <= 0) return 'now';
  if (days < 14) return `about ${days} day${days === 1 ? '' : 's'}`;
  if (days < 60) return `about ${Math.round(days / 7)} weeks`;
  if (days < 700) return `about ${Math.round(days / 30.4)} months`;
  return `about ${Math.round(days / 365 * 2) / 2} years`;
}

export function vehicleKey(v: Vehicle): string {
  return [v.year, v.make, v.model].map((s) => s.trim()).filter(Boolean).join(' ');
}
