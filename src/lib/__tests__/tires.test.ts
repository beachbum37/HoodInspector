/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dateAt, formatAge, milesOn, tireHistory, tireStatus } from '../tires.ts';
import type { TireSet, Vehicle } from '../types.ts';

const van: Vehicle = {
  id: 'v', nickname: 'Mike', vin: '', year: '2021', make: 'Mercedes-Benz', model: 'Sprinter', createdAt: '', updatedAt: '',
  readings: [
    { id: 'a', value: 20_000, unit: 'mi', date: '2025-12-01', source: 'manual', createdAt: '' },
    { id: 'b', value: 27_300, unit: 'mi', date: '2026-12-01', source: 'photo', createdAt: '' },
  ],
};
const set = (t: Partial<TireSet>): TireSet => ({ id: 't', unit: 'mi', which: 'all', createdAt: '', ...t });

test('fills in the odometer from a date, and the date from an odometer reading', () => {
  assert.equal(milesOn(van, '2026-06-01', 'mi'), 23_640); // halfway-ish between readings (182 of 365 days)
  assert.equal(milesOn(van, '2024-12-01', 'mi'), 12_700); // before the first reading, at 7,300 mi/yr
  assert.equal(dateAt(van, 23_640, 'mi'), '2026-06-01');
  assert.equal(dateAt(van, 34_600, 'mi'), '2027-12-01'); // projected forward
  assert.equal(milesOn({ ...van, readings: [] }, '2026-06-01', 'mi'), undefined);
  assert.equal(milesOn(van, '2022-03-15', 'mi'), undefined); // years before the history: no guess
  assert.equal(dateAt(van, 1_000, 'mi'), undefined);
});

test('tire status: age, miles on them, warranty left, old tires', () => {
  const s = tireStatus(van, set({ miles: 23_640, treadWarrantyMiles: 50_000 }), '2026-12-01');
  assert.equal(s.estimated, 'date');
  assert.equal(s.date, '2026-06-01');
  assert.equal(s.ageMonths, 6);
  assert.equal(s.milesOn, 3_660);
  assert.equal(s.warrantyLeft, 46_340);
  assert.equal(s.old, false);
  const old = tireStatus(van, set({ date: '2019-03-01', miles: 1_000 }), '2026-12-01');
  assert.equal(old.estimated, null);
  assert.equal(old.old, true);
  assert.equal(formatAge(old.ageMonths!), '7 yr 9 mo');
});

test('history is newest first', () => {
  const v = { ...van, tires: [set({ id: '1', date: '2022-01-01' }), set({ id: '2', miles: 26_000 })] };
  assert.deepEqual(tireHistory(v, '2026-12-01').map((t) => t.set.id), ['2', '1']);
});
