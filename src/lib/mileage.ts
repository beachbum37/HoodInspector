import { daysUntil } from './dates.ts';
import type { Reading, Unit, Vehicle } from './types.ts';

export const MIN_DAYS_FOR_ESTIMATE = 30;
const KM_PER_MI = 1.609344;

export function toUnit(value: number, from: Unit, to: Unit): number {
  if (from === to) return value;
  return from === 'km' ? value / KM_PER_MI : value * KM_PER_MI;
}

/** Oldest first; same-day readings ordered by value. */
export function sortedReadings(v: Vehicle): Reading[] {
  return [...v.readings].sort((a, b) => a.date.localeCompare(b.date) || a.value - b.value);
}

export function latestReading(v: Vehicle): Reading | undefined {
  const r = sortedReadings(v);
  return r[r.length - 1];
}

export function daysBetween(a: string, b: string): number {
  return daysUntil(b, new Date(`${a}T00:00:00`));
}

/**
 * Yearly miles from the first and latest readings. Needs two readings at least 30 days
 * apart: a single photo can't show how much the car is driven.
 */
export function annualEstimate(v: Vehicle): { perYear: number; unit: Unit; days: number; from: Reading; to: Reading } | { needs: 'first' | 'second' | 'time'; daysToGo?: number } {
  const r = sortedReadings(v);
  if (r.length === 0) return { needs: 'first' };
  if (r.length === 1) return { needs: 'second', daysToGo: Math.max(0, MIN_DAYS_FOR_ESTIMATE - daysBetween(r[0].date, todayISO())) };
  const from = r[0];
  const to = r[r.length - 1];
  const days = daysBetween(from.date, to.date);
  if (days < MIN_DAYS_FOR_ESTIMATE) return { needs: 'time', daysToGo: MIN_DAYS_FOR_ESTIMATE - days };
  const unit = to.unit;
  const driven = toUnit(to.value, to.unit, unit) - toUnit(from.value, from.unit, unit);
  return { perYear: Math.max(0, Math.round((driven / days) * 365 / 100) * 100), unit, days, from, to };
}

/** Warns when a new reading would be lower than an earlier one (odometers don't go backwards). */
export function conflictsWith(v: Vehicle, value: number, unit: Unit, date: string): Reading | undefined {
  return sortedReadings(v).find((r) => r.date <= date && toUnit(r.value, r.unit, unit) > value + 0.5);
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatMiles(value: number, unit: Unit): string {
  return `${Math.round(value).toLocaleString('en-US')} ${unit}`;
}

export function vehicleName(v: Vehicle): string {
  return v.nickname.trim() || [v.year, v.make, v.model].filter(Boolean).join(' ') || 'My vehicle';
}
