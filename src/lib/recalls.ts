// Safety recalls from NHTSA's free public recalls API (no key). The API has no VIN lookup,
// so recalls are listed for the year/make/model and the owner confirms their VIN on nhtsa.gov.

import { Platform } from 'react-native';

import { vehicleKey } from './maintenance';
import { checkModelName, modelSpellings, parseRecalls } from './recallData';
import type { RecallList, Vehicle } from './types';

export { isUrgent, NHTSA_RECALLS_PAGE, needsRecallCheck, openRecalls, recallStatus, type RecallStatus } from './recallData';

const NHTSA = 'https://api.nhtsa.gov/recalls/recallsByVehicle';
const VPIC_MODELS = 'https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear';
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

/** NHTSA's model names for a make and year (vPIC; it allows browser calls). [] if unavailable. */
async function modelNames(year: string, make: string): Promise<string[]> {
  try {
    const res = await fetch(`${VPIC_MODELS}/make/${encodeURIComponent(make)}/modelyear/${encodeURIComponent(year)}?format=json`);
    const json = await res.json();
    return Array.isArray(json?.Results) ? json.Results.map((r: { Model_Name?: unknown }) => String(r.Model_Name ?? '')) : [];
  } catch {
    return [];
  }
}

/**
 * Recalls for the vehicle's year/make/model, or null when offline or the lookup failed.
 * Tries other spellings, then payload ratings ("Sprinter 2500"); if still nothing, checks
 * whether NHTSA knows the model name at all.
 */
export async function fetchRecalls(v: Vehicle): Promise<RecallList | null> {
  const year = v.year.trim();
  const make = v.make.trim();
  const model = v.model.trim();
  if (!/^\d{4}$/.test(year) || !make || !model) return null;
  const done = (items: unknown[], nameCheck?: RecallList['nameCheck']): RecallList => ({
    forVehicle: vehicleKey(v), items: parseRecalls(items), fetchedAt: new Date().toISOString(), ...(nameCheck ? { nameCheck } : {}),
  });
  try {
    const spellings = modelSpellings(model);
    for (const name of spellings) {
      const results = await query(year, make, name);
      if (results.length) return done(results);
    }
    if (!/\d{4}$/.test(model)) {
      const rated = await Promise.all(spellings.flatMap((name) => RATING_SUFFIXES.map((n) => query(year, make, `${name} ${n}`).catch(() => []))));
      if (rated.flat().length) return done(rated.flat());
    }
    return done([], checkModelName(model, await modelNames(year, make)));
  } catch {
    return null;
  }
}
