// Pure recall helpers (no React Native), shared by the app and tests.

import { vehicleKey } from './maintenance.ts';
import type { Recall, Vehicle } from './types.ts';

export const NHTSA_RECALLS_PAGE = 'https://www.nhtsa.gov/recalls';
const REFRESH_DAYS = 7;

/** NHTSA's recall API writes day/month/year: "27/04/2022" to "2022-04-27" (ISO passes through); '' if unreadable. */
export function nhtsaDate(s: unknown): Recall['reported'] {
  if (typeof s !== 'string') return '';
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s);
  if (dmy) return Number(dmy[2]) <= 12 ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : '';
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return iso ? iso[1] : '';
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Normalizes NHTSA results, merges duplicates across model names, newest first. */
export function parseRecalls(results: unknown[]): Recall[] {
  const byCampaign = new Map<string, Recall>();
  for (const r of results) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const campaign = str(o.NHTSACampaignNumber);
    if (!campaign || byCampaign.has(campaign)) continue;
    byCampaign.set(campaign, {
      campaign,
      component: str(o.Component).split(':').map((p) => p.trim().toLowerCase()).filter(Boolean).join(' · ') || 'Recall',
      summary: str(o.Summary),
      consequence: str(o.Consequence),
      remedy: str(o.Remedy),
      reported: nhtsaDate(o.ReportReceivedDate),
      parkIt: o.parkIt === true,
      parkOutside: o.parkOutSide === true,
    });
  }
  return [...byCampaign.values()].sort((a, b) => b.reported.localeCompare(a.reported));
}

export function needsRecallCheck(v: Vehicle, now = Date.now()): boolean {
  if (!(v.year && v.make && v.model)) return false;
  if (!v.recalls || v.recalls.forVehicle !== vehicleKey(v)) return true;
  return now - Date.parse(v.recalls.fetchedAt) > REFRESH_DAYS * 86400000;
}

export type RecallStatus = { kind: 'repaired' | 'cleared'; on: string } | { kind: 'open' };

export function recallStatus(v: Vehicle, campaign: string): RecallStatus {
  const fixed = v.recallsFixed?.[campaign];
  if (fixed) return { kind: 'repaired', on: fixed };
  const cleared = v.recallsCleared?.[campaign];
  return cleared ? { kind: 'cleared', on: cleared } : { kind: 'open' };
}

/** Recalls the owner hasn't marked repaired or cleared with a VIN check. */
export function openRecalls(v: Vehicle): Recall[] {
  return (v.recalls?.items ?? []).filter((r) => recallStatus(v, r.campaign).kind === 'open');
}

/** A recall where NHTSA says not to drive or to park outside. */
export const isUrgent = (r: Recall) => r.parkIt || r.parkOutside;
