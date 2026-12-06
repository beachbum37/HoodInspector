// Safety recalls from NHTSA's free public recalls API (no key). The API has no VIN lookup,
// so recalls are listed for the year/make/model and the owner confirms their VIN on nhtsa.gov.

import { Platform } from 'react-native';

import { vehicleKey } from './maintenance';
import { parseRecalls } from './recallData';
import type { RecallList, Vehicle } from './types';

export { isUrgent, NHTSA_RECALLS_PAGE, needsRecallCheck, openRecalls, recallStatus, type RecallStatus } from './recallData';

const NHTSA = 'https://api.nhtsa.gov/recalls/recallsByVehicle';
// NHTSA files heavy-duty vans and trucks under the payload rating ("SPRINTER 2500").
const RATING_SUFFIXES = ['1500', '2500', '3500', '4500'];

// The web build can't call NHTSA directly (no CORS), so it goes through our API route.
function url(year: string, make: string, model: string): string {
  const q = `make=${encodeURIComponent(make)}&model=${encodeURIComponent(model)}&modelYear=${encodeURIComponent(year)}`;
  if (Platform.OS !== 'web') return `${NHTSA}?${q}`;
  const base = process.env.EXPO_PUBLIC_SCHEDULE_API_URL?.replace(/\/schedule\/?$/, '') || '/api';
  return `${base}/recalls?${q}`;
}

async function query(year: string, make: string, model: string): Promise<unknown[]> {
  const res = await fetch(url(year, make, model));
  // NHTSA answers an unknown model name with HTTP 400 and an empty results list.
  const json = await res.json().catch(() => null);
  if (!Array.isArray(json?.results)) throw new Error(`recalls ${res.status}`);
  return json.results;
}

/** Recalls for the vehicle's year/make/model, or null when offline or the lookup failed. */
export async function fetchRecalls(v: Vehicle): Promise<RecallList | null> {
  const year = v.year.trim();
  const make = v.make.trim();
  const model = v.model.trim();
  if (!/^\d{4}$/.test(year) || !make || !model) return null;
  try {
    let results = await query(year, make, model);
    if (results.length === 0 && !/\d{4}$/.test(model)) {
      const more = await Promise.all(RATING_SUFFIXES.map((n) => query(year, make, `${model} ${n}`).catch(() => [])));
      results = more.flat();
    }
    return { forVehicle: vehicleKey(v), items: parseRecalls(results), fetchedAt: new Date().toISOString() };
  } catch {
    return null;
  }
}

