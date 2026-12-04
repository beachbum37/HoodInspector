/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseOdometer } from '../odometer.ts';
import { annualEstimate, conflictsWith } from '../mileage.ts';
import type { Vehicle } from '../types.ts';

const best = (lines: string[], prev?: number) => parseOdometer(lines, prev)?.best.value;

test('plain odometer with unit', () => {
  assert.equal(best(['ODO 48,213 mi']), 48213);
  assert.equal(best(['48213 km'])!, 48213);
  assert.equal(parseOdometer(['48213 km'])?.best.unit, 'km');
});

test('ignores trip meter, clock, temperature and range', () => {
  assert.equal(best(['10:42', '72°F', 'TRIP A 312.4 mi', 'RANGE 284 mi', '104,882 mi']), 104882);
  assert.equal(best(['TRIP B 1523', 'ODO 61027']), 61027);
});

test('repairs common OCR misreads', () => {
  assert.equal(best(['ODO 4B2I3']), 48213);
  assert.equal(best(['l23,O45 mi']), 123045);
});

test('prefers values at or above the previous reading', () => {
  // Without history either could win; with history the backwards value is pushed down.
  assert.equal(best(['32150', '82150'], 81000), 82150);
});

test('returns null when there is no number', () => {
  assert.equal(parseOdometer(['CHECK ENGINE', 'OIL']), null);
});

const v = (readings: [string, number][]): Vehicle => ({
  id: 'v', nickname: '', vin: '', year: '', make: '', model: '', createdAt: '', updatedAt: '',
  readings: readings.map(([date, value], i) => ({ id: String(i), date, value, unit: 'mi', source: 'manual', createdAt: '' })),
});

test('annual estimate needs two readings 30+ days apart', () => {
  assert.deepEqual(annualEstimate(v([])), { needs: 'first' });
  assert.equal('needs' in annualEstimate(v([['2026-01-01', 1000], ['2026-01-15', 1300]])), true);
  const est = annualEstimate(v([['2026-01-01', 10000], ['2026-07-02', 16000]]));
  assert.ok('perYear' in est);
  if ('perYear' in est) assert.equal(est.perYear, 12000);
});

test('flags a reading lower than an earlier one', () => {
  const car = v([['2026-01-01', 50000]]);
  assert.ok(conflictsWith(car, 49000, 'mi', '2026-03-01'));
  assert.equal(conflictsWith(car, 51000, 'mi', '2026-03-01'), undefined);
});
