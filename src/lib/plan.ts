// The maintenance plan: the manufacturer's schedule (looked up) merged with the priority
// engine's failure-prevention services, one checklist, with the top item chosen by ranking score.
//
// Merge rules
// - Engine rows that apply and have an interval join the checklist. When the lookup has the same
//   service (oil, coolant, transmission fluid, differential, brake fluid, rotation), they become
//   one item that uses the SHORTER interval and says whose it is.
// - No service on record: short routine services (≤ 15,000 mi-equivalent, like oil) are assumed
//   done at their milestones; longer ones (fluids) are assumed never done since new, as in the
//   workbook. The owner can log when it was last done.
// - The boxed item is the highest-scoring service that is overdue or due within the window;
//   without one, the soonest service.

import { addDays } from './dates.ts';
import { estimatedToday, isRequired, milesPerYear, statusFor, upcomingMaintenance, type Upcoming } from './maintenance.ts';
import { todayISO, toUnit } from './mileage.ts';
import { intervalsFor, runEngine, type EngineInput, type EngineRow } from './priority/engine.ts';
import { brakeScheduleFor, effectiveProfile, mbiClassFor, OTHER_EV } from './priority/profile.ts';
import { SERVICES } from './priority/rules.ts';
import type { ServiceRule } from './priority/types.ts';
import type { Vehicle } from './types.ts';

/** Engine groups that match a schedule item key from the lookup. Other groups use the group name. */
export const GROUP_KEY: Record<string, string> = {
  OIL: 'oil_change', COOLANT: 'coolant', ATF: 'transmission_fluid', DIFF: 'differential_fluid', BF: 'brake_fluid', ROT: 'tire_rotation', VALVE: 'valve_adjustment',
};
export const serviceKey = (rule: ServiceRule) => GROUP_KEY[rule.group] ?? rule.group.toLowerCase();

/** Plain names by the part serviced; the workbook's names ("Nissan/Jatco CVT fluid drain-and-fill") are too specific for a checklist. */
const PLAIN_NAME: Record<string, string> = {
  OIL: 'Oil change', OILCHK: 'Oil level check', COOLANT: 'Coolant', INVCOOL: 'Hybrid inverter coolant', HVFAN: 'Hybrid battery fan cleaning',
  VALVE: 'Valve adjustment', ATF: 'Transmission fluid', EVGEAR: 'Drive unit fluid check', EVGEAR2: 'Drive unit fluid', DIFF: 'Differential fluid',
  HALDEX: 'AWD coupling fluid', ROT: 'Tire rotation', BF: 'Brake fluid', CAL: 'Brake caliper service', FUELADD: 'Fuel additive',
};
export const plainName = (rule: ServiceRule) => PLAIN_NAME[rule.group] ?? rule.name;

/** Services at or under this many miles (or the time equivalent) are treated as routine. */
export const ROUTINE_MAX_MILES = 15_000;
const HIGH_MILEAGE = 100_000;

export type Plan = {
  checklist: Upcoming[]; // required + failure-preventing, soonest first
  top?: Upcoming;
  suggested: Upcoming[]; // lookup items that aren't required
  conditional: EngineRow[]; // only with a symptom
  upsells: EngineRow[]; // usually not needed
  manual: EngineRow[]; // check the owner's manual
  rows: EngineRow[];
  mbiClass?: number;
};

type Overrides = NonNullable<EngineInput['intervalOverride']>;

function engineInput(v: Vehicle, today: string, overrides: Overrides) {
  const now = estimatedToday(v, today);
  if (!now) return undefined;
  const odometer = Math.round(toUnit(now.miles, now.unit, 'mi'));
  const annualMiles = milesPerYear(v, 'mi').perYear;
  const p = effectiveProfile(v);
  const inServiceDate = /^\d{4}$/.test(v.year.trim()) ? `${v.year.trim()}-01-01` : v.createdAt.slice(0, 10);
  const lastDone: NonNullable<EngineInput['lastDone']> = {};
  const assumed: Record<string, 'routine' | 'never'> = {};
  for (const rule of SERVICES) {
    const rec = v.serviced?.[serviceKey(rule)];
    if (rec) {
      lastDone[rule.id] = { miles: Math.round(toUnit(rec.miles, now.unit, 'mi')), date: rec.date };
      continue;
    }
    const { miles, months } = intervalsFor(rule, p.usage, overrides[rule.id]);
    const equivalent = miles ?? (months !== undefined ? (months * annualMiles) / 12 : undefined);
    if (miles && equivalent !== undefined && equivalent <= ROUTINE_MAX_MILES) {
      const at = Math.floor(odometer / miles) * miles;
      lastDone[rule.id] = { miles: at, date: addDays(today, -Math.round(((odometer - at) / annualMiles) * 365)) };
      assumed[rule.id] = 'routine';
    } else {
      assumed[rule.id] = 'never';
    }
  }
  const input: EngineInput = {
    engine: p.engine === OTHER_EV ? undefined : p.engine, extraKeys: p.engine === OTHER_EV ? ['EV'] : [],
    transmission: p.transmission, drivetrain: p.drivetrain, brake: brakeScheduleFor(v.make), salt: p.salt, usage: p.usage,
    odometer, annualMiles, inServiceDate, asOf: today, mbiClass: mbiClassFor(v, p), lastDone, intervalOverride: overrides,
  };
  return { input, assumed, unit: now.unit, odometer };
}

const scheduled = (r: EngineRow) => r.applies && r.rule.status === 'Active' && r.intervalMilesEquivalent !== undefined;

export function maintenancePlan(v: Vehicle, today = todayISO()): Plan {
  const empty: Plan = { checklist: [], suggested: [], conditional: [], upsells: [], manual: [], rows: [] };
  if (!v.schedule) return empty;
  const fromLookup = upcomingMaintenance(v, v.schedule, today);
  const first = engineInput(v, today, {});
  if (!first) return empty;
  const annual = first.input.annualMiles;

  // Where the manufacturer's interval (from the lookup) is as short or shorter, use it.
  const overrides: Overrides = {};
  for (const r of runEngine(first.input).filter(scheduled)) {
    const match = fromLookup.find((u) => u.item.key === serviceKey(r.rule));
    if (!match) continue;
    const { intervalMiles: mi, intervalMonths: mo } = match.item;
    const equivalent = mi ?? (mo ? (mo * annual) / 12 : undefined);
    if (equivalent !== undefined && equivalent <= r.intervalMilesEquivalent!) overrides[r.rule.id] = { miles: mi, months: mo };
  }
  const { input, assumed, unit, odometer } = engineInput(v, today, overrides)!;
  const rows = runEngine(input);
  const perYear = milesPerYear(v, unit).perYear;

  const merged = new Set<string>();
  const engineItems = rows.filter(scheduled).map<Upcoming>((r) => {
    const key = serviceKey(r.rule);
    const match = fromLookup.find((u) => u.item.key === key);
    if (match) merged.add(key);
    const manufacturer = !!overrides[r.rule.id] || r.rule.basis === 'manufacturer';
    const recorded = !!v.serviced?.[key];
    const assumption = recorded ? undefined : assumed[r.rule.id];
    const milesToGo = r.milesLeft !== undefined ? Math.round(toUnit(r.milesLeft, 'mi', unit)) : undefined;
    const caveat = r.rule.group === 'ATF' && !recorded && odometer > HIGH_MILEAGE
      ? 'With high mileage and no record of a fluid change, a first change is debated. Ask a transmission shop first.'
      : r.rule.group === 'BF' ? 'A test strip or color check isn’t a change. Mark it done only when the fluid was replaced.' : undefined;
    return {
      item: {
        key, name: match?.item.name ?? plainName(r.rule), intervalMiles: r.intervalMiles ?? null, intervalMonths: r.intervalMonths ?? null, required: true,
        note: manufacturer ? (match?.item.note ?? ownerNote(r.rule.note)) : ownerNote(r.rule.note),
      },
      dueAtMiles: r.dueAtMiles !== undefined ? Math.round(toUnit(r.dueAtMiles, 'mi', unit)) : undefined,
      milesToGo,
      dueDate: r.dueDate ?? (milesToGo !== undefined ? addDays(today, Math.round((milesToGo / perYear) * 365)) : undefined),
      daysToGo: r.daysLeft !== undefined ? r.daysLeft : milesToGo !== undefined ? Math.round((milesToGo / perYear) * 365) : undefined,
      status: statusFor(milesToGo, r.daysLeft, perYear),
      basis: recorded ? 'service' : r.intervalMiles === undefined ? 'time' : assumption === 'routine' ? 'milestone' : 'since_new',
      risk: {
        serviceId: r.rule.id, service: r.rule.name, score: r.score, expectedAvoidedLoss: r.expectedAvoidedLoss, component: r.component.name,
        costLow: r.component.costLow, costHigh: r.component.costHigh, source: manufacturer ? 'manufacturer' : 'owners',
        message: manufacturer ? 'Your manufacturer schedules this.' : r.message, oemSays: r.rule.oemSays ?? undefined, floor: r.rule.floor,
        assumed: assumption, caveat,
      },
    };
  });

  const others = fromLookup.filter((u) => !merged.has(u.item.key));
  const soonest = (a: Upcoming, b: Upcoming) => (a.daysToGo ?? Infinity) - (b.daysToGo ?? Infinity);
  const checklist = [...engineItems, ...others.filter(isRequired)].sort(soonest);
  const ranked = checklist.filter((u) => (u.risk?.score ?? 0) > 0).sort((a, b) => b.risk!.score - a.risk!.score || soonest(a, b));
  const top = ranked[0] ?? checklist.find((u) => u.status !== 'unknown') ?? checklist[0];

  const listed = (status: EngineRow['status']) => rows.filter((r) => r.applies && r.status === status);
  return {
    checklist, top, suggested: others.filter((u) => !isRequired(u)), rows, mbiClass: input.mbiClass,
    conditional: listed('Condition-based'), upsells: listed('Usually not needed'), manual: listed("Check owner's manual"),
  };
}

/** Up to n services to remind about: the top item, then the soonest others. */
export function remindable(plan: Plan, n: number): Upcoming[] {
  return [plan.top, ...plan.checklist.filter((u) => u !== plan.top)].filter((u): u is Upcoming => !!u).slice(0, n);
}

const RESEARCH = /\b(ledger|reddit|commenters?|threads?|v10|self-identified|generic-forum|coverage gap|recs?)\b/i;

/**
 * The workbook's notes mix guidance with research bookkeeping ("Ledger: 5 recs…",
 * "v10 generic forums (23 commenters): …"). Keeps the guidance, in plain sentences.
 */
export function ownerNote(note?: string | null): string | undefined {
  if (!note) return undefined;
  const sentences = note
    .replace(/\bv10(?: generic forums?)?(?: \([^)]*\))?:\s*/gi, '')
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.replace(/\.$/, '').split(/;\s+/).filter((c) => !RESEARCH.test(c)).join('; '))
    .filter(Boolean)
    .map((sentence) => sentence[0].toUpperCase() + sentence.slice(1) + '.');
  return sentences.length ? sentences.join(' ') : undefined;
}
