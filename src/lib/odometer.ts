// Finds the odometer value in text read from a dashboard photo. Dashboards show several
// numbers at once (trip meters, range, clock, temperature, speed), so every number is
// scored and the user confirms the best guess, with the runners-up offered as one-tap fixes.

import type { Unit } from './types.ts';

export type Candidate = { value: number; unit?: Unit; score: number };

const NOT_ODOMETER = /\b(trip|trp|range|rng|dte|mpg|avg|average|mph|km\/h|kmh|l\/100|rpm|fuel|economy|eco|temp|oil life|psi|kpa|bar|elapsed|time)\b/i;
const ODOMETER = /\b(odo|odometer|total|totalizer)\b/i;

/** Repairs common OCR misreads inside digit runs (O→0, I/l→1, S→5, B→8, Z→2). */
function fixDigits(token: string): string {
  return token.replace(/[OoDQ]/g, '0').replace(/[Il|!]/g, '1').replace(/[S$]/g, '5').replace(/B/g, '8').replace(/Z/g, '2');
}

type Num = { text: string; unit?: Unit; after: string; alone: boolean };

/** Splits a line into number-like words, joining "123 456" style thousands groups. */
function numbersIn(line: string): Num[] {
  const words = line.trim().split(/\s+/);
  const out: Num[] = [];
  for (let i = 0; i < words.length; i++) {
    let w = words[i];
    let unit: Unit | undefined;
    const u = w.match(/^(.*?)(mi|miles|km)\.?$/i);
    if (u && /\d/.test(u[1])) { w = u[1]; unit = u[2].toLowerCase() === 'km' ? 'km' : 'mi'; }
    w = w.replace(/^[^0-9A-Za-z|!$]+|[^0-9A-Za-z|!$]+$/g, '');
    const digits = (w.match(/[0-9]/g) ?? []).length;
    const letters = (w.match(/[A-Za-z|!$]/g) ?? []).length;
    if (digits < 2 || letters >= digits || !/^[0-9OoDQIl|!S$BZ,'.:]+$/.test(w)) continue;
    // "123 456": a 1-3 digit group followed by exact 3-digit groups.
    let j = i;
    while (/^\d{1,3}$/.test(w.replace(/,/g, '')) && /^\d{3}$/.test(words[j + 1] ?? '')) {
      w += words[j + 1];
      j++;
    }
    i = j;
    const next = words[i + 1] ?? '';
    if (!unit && /^(mi|miles|km)\b/i.test(next)) unit = next.toLowerCase().startsWith('km') ? 'km' : 'mi';
    out.push({ text: w, unit, after: next, alone: words.length === 1 || (words.length === 2 && !!unit && !u) });
  }
  return out;
}

export function findOdometerCandidates(lines: string[], previous?: number): Candidate[] {
  const byValue = new Map<number, Candidate>();

  lines.forEach((line, lineIdx) => {
    const lineIsOdo = ODOMETER.test(line);
    const lineIsOther = NOT_ODOMETER.test(line);
    for (const n of numbersIn(line)) {
      if (/[.:]\d/.test(n.text)) continue; // decimals (trip meters) and clock times
      if (/^(°|%|mph|km\/h|rpm|psi)/i.test(n.after) || /[°%]/.test(n.text)) continue;
      const letters = (n.text.match(/[A-Za-z|!$]/g) ?? []).length;
      const cleaned = fixDigits(n.text).replace(/[^0-9]/g, '');
      if (cleaned.length < 2 || cleaned.length > 7) continue;
      const value = Number(cleaned);
      if (!Number.isFinite(value) || value <= 0) continue;

      let score = 0;
      if (cleaned.length >= 4 && cleaned.length <= 6) score += 3;
      else if (cleaned.length === 3 || cleaned.length === 7) score += 1;
      if (lineIsOdo) score += 4;
      if (lineIsOther && !lineIsOdo) score -= 4;
      if (n.unit) score += 2;
      if (/^\d{1,3}(,\d{3})+$/.test(n.text)) score += 1; // well-formed thousands
      if (letters) score -= 1; // needed OCR repair
      if (previous !== undefined) {
        if (value < previous) score -= 5; // odometers don't go backwards
        else if (value - previous < 60_000) score += 3; // plausible since the last reading
      }
      if (n.alone) score += 1; // odometers usually sit on their own row
      score += lineIdx / Math.max(lines.length, 1); // tie-break: lower on the screen

      const prev = byValue.get(value);
      if (!prev || prev.score < score) byValue.set(value, { value, unit: n.unit ?? prev?.unit, score });
    }
  });

  return [...byValue.values()].sort((a, b) => b.score - a.score || b.value - a.value);
}

/** Best guess plus up to three alternatives, or null when nothing number-like was read. */
export function parseOdometer(lines: string[], previous?: number): { best: Candidate; others: Candidate[] } | null {
  const all = findOdometerCandidates(lines, previous);
  if (!all.length) return null;
  return { best: all[0], others: all.slice(1, 4) };
}
