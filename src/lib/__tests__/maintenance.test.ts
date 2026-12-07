/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estimatedToday, genericSchedule, milesPerYear, requiredChecklist, upcomingMaintenance } from '../maintenance.ts';
import type { Vehicle } from '../types.ts';

const car = (readings: [string, number][], serviced?: Vehicle['serviced']): Vehicle => ({
  id: 'v', nickname: '', vin: '', year: '2019', make: 'Honda', model: 'Civic', createdAt: '', updatedAt: '', serviced,
  readings: readings.map(([date, value], i) => ({ id: String(i), date, value, unit: 'mi', source: 'manual', createdAt: '' })),
});

test('assumes 10,000 miles a year until two readings exist', () => {
  assert.deepEqual(milesPerYear(car([['2026-01-01', 40000]]), 'mi'), { perYear: 10000, assumed: true });
  const two = milesPerYear(car([['2026-01-01', 40000], ['2026-07-02', 46000]]), 'mi');
  assert.equal(two.assumed, false);
  assert.equal(two.perYear, 12000);
});

test('projects today\'s mileage from the last reading', () => {
  // 73 days at 10,000 mi/yr = 2,000 mi.
  assert.equal(estimatedToday(car([['2026-01-01', 40000]]), '2026-03-15')?.miles, 42000);
});

test('next milestone and predicted date without service history', () => {
  const list = upcomingMaintenance(car([['2026-01-01', 48000]]), genericSchedule('x'), '2026-01-01');
  const oil = list.find((u) => u.item.key === 'oil_change')!;
  assert.equal(oil.dueAtMiles, 50000);
  assert.equal(oil.milesToGo, 2000);
  assert.equal(oil.daysToGo, 73); // 2,000 mi at 10,000 mi/yr
  assert.equal(oil.status, 'soon');
  const plugs = list.find((u) => u.item.key === 'spark_plugs')!;
  assert.equal(plugs.dueAtMiles, 100000);
  assert.equal(plugs.status, 'later');
  // Time-only item with no history can't be dated and sorts last.
  assert.equal(list[list.length - 1].item.key, 'brake_fluid');
  assert.equal(list[list.length - 1].status, 'unknown');
});

test('uses last service when known, and the time limit if it comes first', () => {
  const v = car([['2026-01-01', 48000]], { oil_change: { miles: 47500, date: '2025-06-01' } });
  const oil = upcomingMaintenance(v, genericSchedule('x'), '2026-01-01').find((u) => u.item.key === 'oil_change')!;
  assert.equal(oil.dueAtMiles, 52500);
  assert.equal(oil.dueDate, '2025-12-01'); // 6 months after the last change: overdue by date
  assert.equal(oil.status, 'now');
});

test('checklist keeps required services (plus the brake inspection), and reminders land ~500 mi before due', async () => {
  const { requiredChecklist, reminderDate } = await import('../maintenance.ts');
  const v = car([['2026-01-01', 28000]]);
  v.schedule = { ...genericSchedule('x'), items: [
    { key: 'spark_plugs', name: 'Spark plugs', intervalMiles: 30000, intervalMonths: null, required: true },
    { key: 'tire_rotation', name: 'Tire rotation', intervalMiles: 5000, intervalMonths: null, required: false },
  ] };
  const list = requiredChecklist(v, '2026-01-01');
  assert.deepEqual(list.map((u) => u.item.key), ['spark_plugs', 'brake_inspection']);
  assert.equal(list[0].dueAtMiles, 30000);
  assert.equal(list[0].daysToGo, 73); // 2,000 mi at 10,000 mi/yr
  // 500 mi at 10,000 mi/yr = 18 days earlier.
  assert.equal(reminderDate(v, list[0], '2026-01-01'), '2026-02-25');
});

test('engine and answers change the lookup key', async () => {
  const { lookupKey } = await import('../maintenance.ts');
  const v = car([]);
  const before = lookupKey(v);
  assert.notEqual(lookupKey({ ...v, details: ['Gas or diesel engine? Gas'] }), before);
  assert.notEqual(lookupKey({ ...v, engine: 'Gas' }), before);
});

test('brake inspection is always on the checklist, at the schedule interval or the fallback', () => {
  const base: Vehicle = { id: 'b', nickname: '', vin: '', year: '2021', make: 'Mercedes-Benz', model: 'Sprinter', createdAt: '', updatedAt: '',
    readings: [{ id: 'r', value: 27_400, unit: 'mi', date: '2026-12-01', source: 'manual', createdAt: '' }] };
  const plain = { ...base, schedule: { items: [{ key: 'spark_plugs', name: 'Spark plugs', intervalMiles: 30_000, intervalMonths: null, required: true }], source: 'ai' as const, forVehicle: 'x', fetchedAt: '' } };
  const brake = requiredChecklist(plain, '2026-12-01').find((u) => u.item.key === 'brake_inspection');
  assert.equal(brake?.dueAtMiles, 30_000); // fallback every 15,000 mi
  const own = { ...plain, schedule: { ...plain.schedule, items: [...plain.schedule.items, { key: 'brake_inspection', name: 'Inspect brakes', intervalMiles: 20_000, intervalMonths: null, required: false }] } };
  assert.equal(requiredChecklist(own, '2026-12-01').find((u) => u.item.key === 'brake_inspection')?.dueAtMiles, 40_000);
  assert.ok(genericSchedule('x').items.some((i) => i.key === 'brake_inspection'));
});
