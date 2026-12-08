// Asks the server (src/app/api/schedule+api.ts) for this vehicle's maintenance schedule.
// Relative URLs reach the dev server in development and the `origin` set in app.json in
// production. Falls back to a clearly labeled generic schedule when the lookup fails.

import { genericSchedule, lookupKey, SCHEDULE_VERSION, vehicleKey, withBrakeInspection } from './maintenance';
import { DRIVETRAIN_CHOICES, ENGINE_CHOICES, TRANSMISSION_CHOICES } from './priority/profile';
import type { ProfileGuess, Schedule, Vehicle } from './types';

const URL = process.env.EXPO_PUBLIC_SCHEDULE_API_URL || '/api/schedule';

export type LookupResult = { schedule: Schedule; failed?: 'offline' | 'need_details' | 'unknown_vehicle' | 'unavailable' };

const PART_LABELS = {
  engine: ENGINE_CHOICES.map((o) => o.label),
  transmission: TRANSMISSION_CHOICES.map((o) => o.label),
  drivetrain: DRIVETRAIN_CHOICES.map((o) => o.label),
};

/** Keeps only labels the priority engine knows. */
function profileFrom(p: unknown): ProfileGuess | undefined {
  if (!p || typeof p !== 'object') return undefined;
  const out: ProfileGuess = {};
  for (const k of Object.keys(PART_LABELS) as (keyof ProfileGuess)[]) {
    const val = (p as Record<string, unknown>)[k];
    if (typeof val === 'string' && PART_LABELS[k].includes(val)) out[k] = val;
  }
  return Object.keys(out).length ? out : undefined;
}

export async function lookupSchedule(v: Vehicle): Promise<LookupResult> {
  const key = vehicleKey(v);
  const fk = lookupKey(v);
  if (!v.year.trim() || !v.make.trim() || !v.model.trim()) {
    return { schedule: genericSchedule(key, fk), failed: 'need_details' };
  }
  try {
    const res = await fetch(URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: v.year.trim(), make: v.make.trim(), model: v.model.trim(), engine: v.engine?.trim() || undefined, details: v.details ?? [] }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { schedule: genericSchedule(key, fk), failed: err.error === 'unknown_vehicle' ? 'unknown_vehicle' : 'unavailable' };
    }
    const json = await res.json();
    if (!Array.isArray(json.items) || !json.items.length) return { schedule: genericSchedule(key, fk), failed: 'unavailable' };
    return {
      schedule: { version: SCHEDULE_VERSION, items: withBrakeInspection(json.items), source: 'ai', forVehicle: key, forKey: fk, clarify: json.clarify ?? undefined, profile: profileFrom(json.profile), confidence: json.confidence, notes: json.notes, model: json.model, fetchedAt: new Date().toISOString() },
    };
  } catch {
    return { schedule: genericSchedule(key, fk), failed: 'offline' };
  }
}

/** True when the stored schedule is missing, outdated, for a different vehicle, or a day-old generic stand-in. */
export function needsLookup(v: Vehicle): boolean {
  if (!v.schedule || (v.schedule.forKey ?? v.schedule.forVehicle) !== lookupKey(v) || (v.schedule.version ?? 1) < SCHEDULE_VERSION) return true;
  // Retry a generic stand-in at most once a day: each lookup is a paid call.
  return v.schedule.source === 'generic' && Date.now() - Date.parse(v.schedule.fetchedAt) > 86_400_000;
}
