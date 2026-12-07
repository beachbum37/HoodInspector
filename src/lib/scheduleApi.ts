// Asks the server (src/app/api/schedule+api.ts) for this vehicle's maintenance schedule.
// Relative URLs reach the dev server in development and the `origin` set in app.json in
// production. Falls back to a clearly labeled generic schedule when the lookup fails.

import { genericSchedule, lookupKey, SCHEDULE_VERSION, vehicleKey, withBrakeInspection } from './maintenance';
import type { Schedule, Vehicle } from './types';

const URL = process.env.EXPO_PUBLIC_SCHEDULE_API_URL || '/api/schedule';

export type LookupResult = { schedule: Schedule; failed?: 'offline' | 'need_details' | 'unknown_vehicle' | 'unavailable' };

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
      schedule: { version: SCHEDULE_VERSION, items: withBrakeInspection(json.items), source: 'ai', forVehicle: key, forKey: fk, clarify: json.clarify ?? undefined, confidence: json.confidence, notes: json.notes, model: json.model, fetchedAt: new Date().toISOString() },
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
