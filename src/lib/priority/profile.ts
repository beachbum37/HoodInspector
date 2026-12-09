// Turns a vehicle into the priority engine's inputs: the owner's answers, else the lookup's or
// the VIN's guess; the brake-fluid schedule from the make; the MBI class from the filing.

import { BRAKE_SCHEDULES, DRIVETRAIN_OPTIONS, ENGINE_OPTIONS, MBI_CLASSES, TRANSMISSION_OPTIONS, USAGE_PROFILES } from './rules.ts';
import type { ListOption } from './types.ts';
import type { ProfileGuess, Vehicle, VehicleProfile } from '../types.ts';

export const NOT_SURE = 'Not sure';
/** App extension: an EV the workbook doesn't list. Only its brake, tire and "always" rows apply. */
export const OTHER_EV = 'Electric (other)';

export const ENGINE_CHOICES: ListOption[] = [...ENGINE_OPTIONS, { label: OTHER_EV, keys: ['EV'] }];
export const TRANSMISSION_CHOICES = TRANSMISSION_OPTIONS;
export const DRIVETRAIN_CHOICES = DRIVETRAIN_OPTIONS;
export const USAGE_CHOICES = USAGE_PROFILES;

const squash = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const makeIs = (make: string, ...names: string[]) => names.some((n) => squash(make) === squash(n));

/** The workbook's brake-fluid schedule for a make. */
export function brakeScheduleFor(make: string): string {
  const pick = (starts: string) => BRAKE_SCHEDULES.find((b) => b.label.startsWith(starts))!.label;
  if (makeIs(make, 'Mercedes-Benz', 'Mercedes', 'BMW', 'Volkswagen', 'VW', 'Audi', 'Porsche')) return pick('European');
  if (makeIs(make, 'Honda', 'Acura')) return pick('Honda');
  if (makeIs(make, 'Subaru')) return pick('Subaru');
  if (makeIs(make, 'Chevrolet', 'GMC', 'Buick', 'Cadillac')) return pick('GM');
  if (makeIs(make, 'Tesla')) return pick('Tesla');
  return pick('Default');
}

type Field = 'engine' | 'transmission' | 'drivetrain';

/** Owner correction, else the schedule lookup's estimate, else the VIN's, else what the make and engine field imply. NOT_SURE counts as unknown. */
export function effectiveProfile(v: Vehicle): Required<Pick<VehicleProfile, 'salt'>> & ProfileGuess & { usage: string; guessed: Field[] } {
  const guessed: Field[] = [];
  const pick = (f: Field) => {
    const own = v.profile?.[f];
    if (own) return own === NOT_SURE ? undefined : own;
    const g = v.schedule?.profile?.[f] ?? v.vinGuess?.[f] ?? fromDetails(v)[f];
    if (g) guessed.push(f);
    return g;
  };
  return { engine: pick('engine'), transmission: pick('transmission'), drivetrain: pick('drivetrain'), usage: v.profile?.usage ?? 'Normal', salt: v.profile?.salt ?? false, guessed };
}

/**
 * The only questions the owner is asked: how and where they drive. Both are asked once for the
 * app (Settings) and copied onto every vehicle. Engine, transmission and drivetrain are estimated.
 */
export function openQuestions(answers: { usage?: string; saltedRoads?: boolean }): ('usage' | 'salt')[] {
  return [...(answers.usage ? [] : ['usage' as const]), ...(answers.saltedRoads === undefined ? ['salt' as const] : [])];
}

/** Last resort: what the year, make, model and the engine field ("Gas 2.5L 4-cyl", "Diesel") imply. */
function fromDetails(v: Vehicle): ProfileGuess {
  const e = v.engine ?? '';
  const fuel = /diesel/i.test(e) ? 'Diesel' : /electric|\bEV\b/i.test(e) ? 'Electric' : /hybrid/i.test(e) ? 'Gasoline' : e ? 'Gasoline' : undefined;
  return guessFromVin({ make: v.make, model: v.model, year: v.year, fuel, electrification: /hybrid/i.test(e) ? 'HEV' : undefined, cylinders: /(\d)-?cyl/i.exec(e)?.[1], turbo: /turbo/i.test(e) ? 'Yes' : undefined });
}

// --- MBI class (Assurant filing): matched by make and model name; ambiguous matches give none. ---

function awdToken(drivetrain?: string): 'AWD' | '4WD' | 'FWD' | 'RWD' | undefined {
  if (!drivetrain) return undefined;
  if (drivetrain === 'FWD' || drivetrain === 'RWD') return drivetrain;
  return /4WD/.test(drivetrain) ? '4WD' : 'AWD';
}

export function mbiClassFor(v: Pick<Vehicle, 'make' | 'model' | 'engine'>, profile: ProfileGuess): number | undefined {
  const make = squash(v.make);
  const model = squash(v.model);
  if (!make || !model) return undefined;
  let rows = MBI_CLASSES.filter(([mk, filed]) => {
    if (squash(mk) !== make && !(make === 'MERCEDES' && squash(mk) === 'MERCEDESBENZ')) return false;
    const head = squash(filed.split(/[,:(]/)[0]);
    return head === model || head === `${model}PICKUP`;
  });
  const has = (filed: string, word: string) => new RegExp(`\\b${word}\\b`, 'i').test(filed);
  const drive = awdToken(profile.drivetrain);
  if (drive && rows.length > 1) {
    const exact = rows.filter(([, f]) => has(f, drive));
    const other4 = rows.filter(([, f]) => has(f, drive === 'AWD' ? '4WD' : drive === '4WD' ? 'AWD' : 'XXX'));
    const plain = rows.filter(([, f]) => !has(f, 'AWD') && !has(f, '4WD') && !has(f, 'FWD') && !has(f, 'RWD'));
    rows = exact.length ? exact : other4.length ? other4 : plain;
  }
  const turbo = /turbo|direct|TSI|BMW|Volvo/i.test(profile.engine ?? '');
  const diesel = /diesel/i.test(profile.engine ?? '');
  if (rows.length > 1) rows = rows.filter(([, f]) => (has(f, 'TURBO') ? turbo || diesel : true) && (has(f, 'DIESEL') ? diesel : true) && !has(f, 'SUPERCHARGED') && !has(f, 'ELECTRIC'));
  const cyl = /(\d)\s*-?\s*cyl/i.exec(v.engine ?? '')?.[1];
  if (cyl && rows.length > 1) {
    const byCyl = rows.filter(([, f]) => new RegExp(`${cyl}\\s*CYL`, 'i').test(f));
    if (byCyl.length) rows = byCyl;
  }
  const classes = new Set(rows.map(([, , c]) => c));
  return classes.size === 1 ? [...classes][0] : undefined;
}

// --- Guess from NHTSA's VIN decode (vPIC). Conservative: unknown beats wrong. ---

export type VinFacts = {
  make: string; model: string; year: string;
  fuel?: string; electrification?: string; turbo?: string; injection?: string; engineModel?: string;
  displacementL?: string; cylinders?: string; transmissionStyle?: string; transmissionSpeeds?: string; driveType?: string;
};

const label = (options: ListOption[], starts: string) => options.find((o) => o.label.startsWith(starts))?.label;

export function guessFromVin(f: VinFacts): ProfileGuess {
  const make = f.make;
  const ev = /BEV|electric/i.test(`${f.electrification ?? ''} ${f.fuel ?? ''}`) && !/gasoline|diesel/i.test(f.fuel ?? '');
  const hybrid = /HEV|hybrid/i.test(f.electrification ?? '') && !ev;
  const turbo = /yes/i.test(f.turbo ?? '');
  const direct = /direct/i.test(f.injection ?? '');
  const year = Number(f.year);

  let engine: string | undefined;
  if (ev) engine = makeIs(make, 'Tesla') ? label(ENGINE_CHOICES, 'Tesla') : /ioniq\s*5/i.test(f.model) ? label(ENGINE_CHOICES, 'Hyundai Ioniq 5') : /mach-?e/i.test(f.model) ? label(ENGINE_CHOICES, 'Ford Mustang Mach-E') : OTHER_EV;
  else if (/diesel/i.test(f.fuel ?? '')) engine = label(ENGINE_CHOICES, 'Light-duty diesel');
  else if (makeIs(make, 'Toyota', 'Lexus') && hybrid) engine = label(ENGINE_CHOICES, 'Toyota/Lexus hybrid');
  else if (makeIs(make, 'Toyota', 'Lexus') && !turbo) engine = label(ENGINE_CHOICES, 'Toyota/Lexus gas');
  else if (makeIs(make, 'Honda', 'Acura') && /^(J35|K24)/i.test(f.engineModel ?? '')) engine = label(ENGINE_CHOICES, 'Honda/Acura J35');
  else if (makeIs(make, 'Hyundai', 'Kia') && /theta/i.test(f.engineModel ?? '')) engine = label(ENGINE_CHOICES, 'Hyundai/Kia Theta II');
  else if (turbo && makeIs(make, 'BMW', 'MINI')) engine = label(ENGINE_CHOICES, 'BMW/MINI');
  else if (turbo && makeIs(make, 'Volvo')) engine = label(ENGINE_CHOICES, 'Volvo');
  else if (turbo && makeIs(make, 'Volkswagen', 'VW', 'Audi') && Number(f.displacementL) === 2) engine = label(ENGINE_CHOICES, 'VW/Audi 2.0T');
  else if (turbo || direct) engine = label(ENGINE_CHOICES, 'Gas, turbo');
  else if (/multipoint|port|sequential/i.test(f.injection ?? '')) engine = label(ENGINE_CHOICES, 'Gas, naturally aspirated');

  const style = f.transmissionStyle ?? '';
  const speeds = Number(f.transmissionSpeeds);
  const gm = makeIs(make, 'Chevrolet', 'GMC', 'Cadillac', 'Buick');
  const drive = f.driveType ?? '';
  const awd = /AWD|4WD|4x4|all-wheel|four-wheel/i.test(drive);
  const rwd = /RWD|rear-wheel/i.test(drive);
  let transmission: string | undefined;
  if (ev) transmission = label(TRANSMISSION_CHOICES, 'EV single-speed');
  else if (/CVT|continuously/i.test(style)) {
    transmission = makeIs(make, 'Nissan', 'Infiniti') ? label(TRANSMISSION_CHOICES, 'Nissan/Jatco') : makeIs(make, 'Subaru') ? label(TRANSMISSION_CHOICES, 'Subaru CVT')
      : makeIs(make, 'Honda', 'Acura') ? label(TRANSMISSION_CHOICES, 'Honda CVT') : makeIs(make, 'Hyundai', 'Kia') ? label(TRANSMISSION_CHOICES, 'Hyundai/Kia IVT') : label(TRANSMISSION_CHOICES, 'CVT (other)');
  } else if (/DCT|dual-clutch/i.test(style)) {
    transmission = makeIs(make, 'Volkswagen', 'VW', 'Audi') ? (speeds === 6 ? label(TRANSMISSION_CHOICES, 'VW/Audi DSG 6') : speeds === 7 ? label(TRANSMISSION_CHOICES, 'VW/Audi DSG 7') : undefined)
      : makeIs(make, 'Hyundai', 'Kia') ? label(TRANSMISSION_CHOICES, 'Hyundai/Kia DCT') : undefined;
  } else if (/manual/i.test(style)) transmission = label(TRANSMISSION_CHOICES, 'Manual');
  else if (/automatic/i.test(style)) {
    transmission =
      makeIs(make, 'Ford', 'Lincoln') && speeds === 10 ? label(TRANSMISSION_CHOICES, 'Ford 10R80')
      : makeIs(make, 'Ford', 'Lincoln') && speeds === 6 && !rwd ? label(TRANSMISSION_CHOICES, 'Ford 6F35')
      : gm && speeds === 6 && (rwd || awd) ? label(TRANSMISSION_CHOICES, 'GM 6L80')
      : gm && speeds === 8 ? label(TRANSMISSION_CHOICES, 'GM 8L45')
      : gm && speeds === 10 ? label(TRANSMISSION_CHOICES, 'GM 10L80')
      : makeIs(make, 'BMW', 'Jeep', 'Ram', 'Dodge', 'Chrysler') && speeds === 8 ? label(TRANSMISSION_CHOICES, 'ZF 8-speed')
      : makeIs(make, 'Jeep', 'Chrysler') && speeds === 9 ? label(TRANSMISSION_CHOICES, 'Jeep/Chrysler 948TE')
      : makeIs(make, 'Chrysler', 'Dodge') && speeds === 6 && !rwd ? label(TRANSMISSION_CHOICES, 'Chrysler 62TE')
      : makeIs(make, 'Honda', 'Acura') && speeds === 5 ? label(TRANSMISSION_CHOICES, 'Honda older 5-speed')
      : makeIs(make, 'Honda', 'Acura') && [6, 9, 10].includes(speeds) ? label(TRANSMISSION_CHOICES, 'Honda 6/9/10')
      : makeIs(make, 'Mazda') && speeds === 6 ? label(TRANSMISSION_CHOICES, 'Mazda Skyactiv')
      : makeIs(make, 'Nissan', 'Infiniti') && speeds === 7 ? label(TRANSMISSION_CHOICES, 'Infiniti/Nissan 7-speed')
      : makeIs(make, 'Hyundai', 'Kia') ? label(TRANSMISSION_CHOICES, 'Hyundai/Kia conventional')
      : makeIs(make, 'Toyota', 'Lexus') ? label(TRANSMISSION_CHOICES, 'Toyota/Lexus WS')
      : label(TRANSMISSION_CHOICES, 'Conventional automatic');
  }

  let drivetrain: string | undefined;
  if (/FWD|front-wheel/i.test(drive)) drivetrain = 'FWD';
  else if (rwd) drivetrain = 'RWD';
  else if (awd) {
    const v6 = Number(f.cylinders) === 6;
    drivetrain = ev ? label(DRIVETRAIN_CHOICES, 'EV dual-motor')
      : makeIs(make, 'Subaru') ? label(DRIVETRAIN_CHOICES, 'Subaru AWD')
      : makeIs(make, 'Honda', 'Acura') ? label(DRIVETRAIN_CHOICES, 'Honda/Acura AWD')
      : makeIs(make, 'Volkswagen', 'VW') ? label(DRIVETRAIN_CHOICES, 'VW/Audi Haldex')
      : makeIs(make, 'Toyota', 'Lexus') && /4WD|4x4|four-wheel/i.test(drive) ? label(DRIVETRAIN_CHOICES, 'Toyota 4WD')
      : makeIs(make, 'Ford', 'Lincoln') && v6 && year >= 2007 && year <= 2016 && /edge|explorer|flex|taurus|mkx/i.test(f.model) ? label(DRIVETRAIN_CHOICES, 'Ford V6 AWD')
      : makeIs(make, 'Ford') && turbo && Number(f.cylinders) === 4 ? label(DRIVETRAIN_CHOICES, 'Ford 4-cyl EcoBoost')
      : label(DRIVETRAIN_CHOICES, 'AWD (other)');
  }
  return { engine, transmission, drivetrain };
}
