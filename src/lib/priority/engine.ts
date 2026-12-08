// The Vehicle Maintenance Priority Engine, ported from the workbook's formulas (Due list,
// Probabilities and App view tabs). Rules come from rules.ts, generated from the workbook.
//
//   ranking score = expected avoided loss × overdue factor, with a floor for safety and
//   slow-damage items; only items overdue or due within the window are ranked.
//   expected avoided loss = (P(fail if skipped) − P(fail if serviced)) × failure cost (mid).
//
// Pure, so it can be tested against the workbook's own results.

import { addMonths } from '../dates.ts';
import { ASSUMPTIONS, BRAKE_SCHEDULES, COMPONENTS, DRIVETRAIN_OPTIONS, ENGINE_OPTIONS, MBI_PREMIUMS, SERVICES, TRANSMISSION_OPTIONS } from './rules.ts';
import type { Basis, Component, ServiceRule } from './types.ts';

type ISODate = string;

export type EngineInput = {
  engine?: string; // option labels from the workbook's Lists tab; unknown = no keys
  transmission?: string;
  drivetrain?: string;
  brake?: string;
  extraKeys?: string[]; // keys from options the app adds (e.g. other EVs)
  salt: boolean;
  usage: string; // "Normal", or a severe / rideshare profile
  odometer: number; // miles
  annualMiles: number;
  inServiceDate: ISODate; // counts as "last done" for a service never done
  asOf: ISODate;
  mbiClass?: number;
  /** Last time each service was done, by service ID. Blank = never done since new. */
  lastDone?: Record<string, { miles?: number; date?: ISODate }>;
  /** Use another interval for a service (e.g. a shorter manufacturer interval). */
  intervalOverride?: Record<string, { miles: number | null; months: number | null }>;
  /** Claims-based probabilities blended in with a credibility weight Z (Probabilities tab). */
  claims?: Record<string, { pSkip?: number; pServiced?: number; z: number }>;
};

export type RowStatus =
  | 'Not applicable' | "Check owner's manual" | 'Usually not needed' | 'Condition-based'
  | 'No interval for this usage' | 'Overdue' | 'Due soon' | 'Not yet due';

export type EngineRow = {
  rule: ServiceRule;
  component: Component;
  applies: boolean;
  intervalMiles?: number;
  intervalMonths?: number;
  dueAtMiles?: number;
  milesLeft?: number;
  dueDate?: ISODate;
  daysLeft?: number;
  milesEquivalentLeft?: number;
  status: RowStatus;
  intervalMilesEquivalent?: number;
  overdueFactor: number;
  pSkip: number;
  pServiced: number;
  expectedAvoidedLoss: number;
  score: number;
  rank?: number;
  message: string;
};

const BASIS_MESSAGE: Record<Basis, string> = {
  manufacturer: 'Your manufacturer schedules this.',
  'forum override of manufacturer': 'Owners and mechanics recommend this sooner than the manufacturer.',
  'forum only': 'Owners and mechanics recommend this.',
};

const dayNumber = (iso: ISODate) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

const keysOf = (options: { label: string; keys: string[] }[], label?: string) => options.find((o) => o.label === label)?.keys ?? [];

/** The workbook's "Active keys": engine, transmission, drivetrain and brake keys, salt, and ALWAYS. */
export function activeKeys(input: Pick<EngineInput, 'engine' | 'transmission' | 'drivetrain' | 'brake' | 'salt' | 'extraKeys'>): Set<string> {
  return new Set([
    ...keysOf(ENGINE_OPTIONS, input.engine), ...keysOf(TRANSMISSION_OPTIONS, input.transmission),
    ...keysOf(DRIVETRAIN_OPTIONS, input.drivetrain), ...keysOf(BRAKE_SCHEDULES, input.brake),
    ...(input.extraKeys ?? []), ...(input.salt ? ['SALT'] : []), 'ALWAYS',
  ]);
}

/** MBI class relativity: (class premium ÷ reference premium) ^ alpha, within floor and cap. */
export function mbiMultiplier(mbiClass?: number): number {
  if (!mbiClass || !MBI_PREMIUMS[mbiClass - 1]) return 1;
  const a = ASSUMPTIONS;
  return Math.min(a.multiplierCap, Math.max(a.multiplierFloor, (MBI_PREMIUMS[mbiClass - 1] / MBI_PREMIUMS[a.referenceClass - 1]) ** a.alpha));
}

/** Probabilities tab: prior from the failure signal, scaled by MBI class, blended with claims data. */
export function probabilities(rule: ServiceRule, component: Component, input: Pick<EngineInput, 'mbiClass' | 'claims'>) {
  const a = ASSUMPTIONS;
  const signal = rule.signal ?? a.defaultSignal;
  const prior = a.signalBands[signal - 1];
  const reduction = a.riskReduction[rule.benefit ?? 'not assessed'];
  const multiplier = component.mbiScaled ? mbiMultiplier(input.mbiClass) : 1;
  const adjusted = Math.min(0.95, prior * multiplier);
  const priorServiced = adjusted * (1 - reduction);
  const c = input.claims?.[rule.id];
  const z = c?.z ?? 0;
  const pSkip = c?.pSkip !== undefined ? z * c.pSkip + (1 - z) * adjusted : adjusted;
  const pServiced = c?.pServiced !== undefined ? z * c.pServiced + (1 - z) * priorServiced : priorServiced;
  return { pSkip, pServiced, expectedAvoidedLoss: Math.max(0, pSkip - pServiced) * component.costMid };
}

/** Ranking score for an item that is due: avoided loss × overdue factor, never below the floor. */
export function rankingScore(row: { status: RowStatus; expectedAvoidedLoss: number; overdueFactor: number; floor: string | null }): number {
  if (row.status !== 'Overdue' && row.status !== 'Due soon') return 0;
  const raw = Math.max(row.expectedAvoidedLoss * row.overdueFactor, row.floor ? ASSUMPTIONS.floorScore : 0);
  return Math.round(raw * 1e6) / 1e6;
}

export function overdueFactor(milesEquivalentLeft: number | undefined, intervalMilesEquivalent: number | undefined): number {
  if (milesEquivalentLeft === undefined || milesEquivalentLeft >= 0 || !intervalMilesEquivalent) return 1;
  return Math.min(ASSUMPTIONS.overdueCap, 1 + -milesEquivalentLeft / intervalMilesEquivalent);
}

/** "Interval used": the severe interval for severe/rideshare use when the rule has one, else normal. */
export function intervalsFor(rule: ServiceRule, usage: string, override?: { miles: number | null; months: number | null }) {
  const severe = usage !== 'Normal';
  return {
    miles: (override ? override.miles : severe ? (rule.severeMiles ?? rule.normalMiles) : rule.normalMiles) ?? undefined,
    months: (override ? override.months : severe ? (rule.severeMonths ?? rule.normalMonths) : rule.normalMonths) ?? undefined,
  };
}

/** Every service row, computed the way the Due list tab does; ranked rows carry `rank`. */
export function runEngine(input: EngineInput): EngineRow[] {
  const keys = activeKeys(input);
  const isActive = (s: ServiceRule) => keys.has(s.appliesIf) && (!s.alsoRequires || keys.has(s.alsoRequires));
  const specificGroups = new Set(SERVICES.filter((s) => !s.generic && isActive(s)).map((s) => s.group));

  const rows = SERVICES.map<EngineRow>((rule) => {
    const component = COMPONENTS.find((c) => c.id === rule.component)!;
    const applies = isActive(rule) && !(rule.generic && specificGroups.has(rule.group));
    const { miles: intervalMiles, months: intervalMonths } = intervalsFor(rule, input.usage, input.intervalOverride?.[rule.id]);
    const last = input.lastDone?.[rule.id] ?? {};

    const dueAtMiles = intervalMiles !== undefined ? (last.miles ?? 0) + intervalMiles : undefined;
    const milesLeft = dueAtMiles !== undefined ? dueAtMiles - input.odometer : undefined;
    const dueDate = intervalMonths !== undefined ? addMonths(last.date ?? input.inServiceDate, intervalMonths) : undefined;
    const daysLeft = dueDate !== undefined ? dayNumber(dueDate) - dayNumber(input.asOf) : undefined;
    const milesEquivalentLeft = milesLeft === undefined && daysLeft === undefined
      ? undefined
      : Math.min(milesLeft ?? 1e9, daysLeft !== undefined ? (daysLeft * input.annualMiles) / 365 : 1e9);

    const status: RowStatus = !applies ? 'Not applicable'
      : rule.status === 'Manual lookup' ? "Check owner's manual"
      : rule.status === 'Usually not needed' ? 'Usually not needed'
      : rule.status === 'Condition-based' ? 'Condition-based'
      : milesEquivalentLeft === undefined ? 'No interval for this usage'
      : milesEquivalentLeft < 0 ? 'Overdue'
      : milesEquivalentLeft <= ASSUMPTIONS.windowMiles ? 'Due soon' : 'Not yet due';

    const intervalMilesEquivalent = intervalMiles ?? (intervalMonths !== undefined ? (intervalMonths * input.annualMiles) / 12 : undefined);
    const factor = status === 'Overdue' ? overdueFactor(milesEquivalentLeft, intervalMilesEquivalent) : 1;
    const p = probabilities(rule, component, input);
    const message = BASIS_MESSAGE[rule.basis] + (rule.status === 'Usually not needed' ? ' Usually not needed unless a symptom or code points to it.' : '');

    return {
      rule, component, applies, intervalMiles, intervalMonths, dueAtMiles, milesLeft, dueDate, daysLeft, milesEquivalentLeft, status,
      intervalMilesEquivalent, overdueFactor: factor, ...p,
      score: rankingScore({ status, expectedAvoidedLoss: p.expectedAvoidedLoss, overdueFactor: factor, floor: rule.floor }), message,
    };
  });

  // RANK(desc) + earlier ties, as the workbook does: equal scores keep row order.
  rows.filter((r) => r.score > 0).sort((a, b) => b.score - a.score || SERVICES.indexOf(a.rule) - SERVICES.indexOf(b.rule)).forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

/** App view: due-soon and overdue items, highest ranking score first. */
export function appView(rows: EngineRow[]): EngineRow[] {
  return rows.filter((r) => r.rank !== undefined).sort((a, b) => a.rank! - b.rank!);
}
