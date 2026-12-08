import type { VinFacts } from './priority/profile';

const TRANSLIT: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

/** OCR commonly reads 0 as O and 1 as I; VINs never contain I, O or Q. */
export function normalizeVin(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[OQ]/g, '0').replace(/I/g, '1');
}

/** ISO 3779 check digit (position 9), mandatory for North American VINs since 1981. */
export function isValidVin(vin: string): boolean {
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const c = vin[i];
    sum += (/\d/.test(c) ? Number(c) : TRANSLIT[c]) * WEIGHTS[i];
  }
  const check = sum % 11 === 10 ? 'X' : String(sum % 11);
  return vin[8] === check;
}

export type DecodedVin = { year: string; make: string; model: string; engine: string; facts: VinFacts };

/**
 * Decodes a VIN with NHTSA's free public vPIC service. Only the VIN is sent.
 * Called on explicit user action and disclosed in the privacy policy.
 */
export async function decodeVin(vin: string): Promise<DecodedVin | null> {
  try {
    const res = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`);
    if (!res.ok) return null;
    const json = await res.json();
    const r = json?.Results?.[0];
    if (!r?.Make) return null;
    const title = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    const liters = r.DisplacementL ? `${Number(r.DisplacementL).toFixed(1)}L` : '';
    const cyl = r.EngineCylinders ? `${r.EngineCylinders}-cyl` : '';
    const fuel = r.FuelTypePrimary ? (/diesel/i.test(r.FuelTypePrimary) ? 'Diesel' : /electric/i.test(r.FuelTypePrimary) ? 'Electric' : 'Gas') : '';
    const str = (k: string) => (typeof r[k] === 'string' && r[k].trim() && r[k] !== 'Not Applicable' ? r[k].trim() : undefined);
    const facts: VinFacts = {
      make: r.Make, model: r.Model ?? '', year: r.ModelYear ?? '',
      fuel: str('FuelTypePrimary'), electrification: str('ElectrificationLevel'), turbo: str('Turbo'), injection: str('FuelInjectionType'),
      engineModel: str('EngineModel'), displacementL: str('DisplacementL'), cylinders: str('EngineCylinders'),
      transmissionStyle: str('TransmissionStyle'), transmissionSpeeds: str('TransmissionSpeeds'), driveType: str('DriveType'),
    };
    return { year: r.ModelYear ?? '', make: title(r.Make), model: r.Model ?? '', engine: [fuel, liters, cyl].filter(Boolean).join(' '), facts };
  } catch {
    return null;
  }
}
