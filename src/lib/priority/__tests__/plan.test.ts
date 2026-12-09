/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { maintenancePlan } from '../../plan.ts';
import { brakeScheduleFor, effectiveProfile, guessFromVin, mbiClassFor, openQuestions } from '../profile.ts';
import type { Vehicle } from '../../types.ts';

// Mike: 2021 Sprinter, gas turbo, automatic, RWD. The schedule stands in for a manufacturer lookup.
const mike: Vehicle = {
  id: 'm', nickname: 'Mike', vin: '', year: '2021', make: 'Mercedes-Benz', model: 'Sprinter', engine: 'Gas', createdAt: '2026-11-01T00:00:00Z', updatedAt: '',
  readings: [
    { id: 'a', value: 19_800, unit: 'mi', date: '2025-11-20', source: 'manual', createdAt: '' },
    { id: 'b', value: 27_400, unit: 'mi', date: '2026-12-01', source: 'photo', createdAt: '' },
  ],
  profile: { engine: 'Gas, turbo and/or direct injection', transmission: 'Conventional automatic (other)', drivetrain: 'RWD', usage: 'Normal', salt: false },
  schedule: {
    source: 'ai', forVehicle: '2021 Mercedes-Benz Sprinter', fetchedAt: '',
    items: [
      { key: 'oil_change', name: 'Oil and filter change', intervalMiles: 10_000, intervalMonths: 12, required: true },
      { key: 'spark_plugs', name: 'Spark plugs', intervalMiles: 30_000, intervalMonths: null, required: true },
      { key: 'brake_fluid', name: 'Brake fluid', intervalMiles: null, intervalMonths: 24, required: true },
      { key: 'coolant', name: 'Engine coolant', intervalMiles: 150_000, intervalMonths: 180, required: true },
      { key: 'tire_rotation', name: 'Tire rotation', intervalMiles: 10_000, intervalMonths: null, required: false },
    ],
  },
};
const TODAY = '2026-12-08';
const item = (p: ReturnType<typeof maintenancePlan>, key: string) => p.checklist.find((u) => u.item.key === key)!;

test('merges the manufacturer schedule with failure-prevention services', () => {
  const p = maintenancePlan(mike, TODAY);
  const oil = item(p, 'oil_change');
  assert.equal(oil.item.intervalMiles, 5_000); // turbo/DI row is shorter than the manufacturer's 10,000
  assert.equal(oil.risk?.source, 'owners');
  assert.equal(oil.risk?.assumed, 'routine');
  assert.equal(oil.dueAtMiles, 30_000);
  const brake = item(p, 'brake_fluid');
  assert.equal(brake.risk?.source, 'manufacturer'); // same 24 months: the manufacturer's
  assert.equal(brake.risk?.assumed, 'never');
  assert.equal(brake.dueDate, '2023-01-01'); // never changed since new (model year)
  assert.equal(item(p, 'coolant').item.intervalMiles, 100_000); // owners' first change is sooner
  assert.equal(item(p, 'transmission_fluid').basis, 'since_new');
  assert.equal(item(p, 'transmission_fluid').dueAtMiles, 50_000);
  assert.equal(item(p, 'differential_fluid').risk?.serviceId, 'S51');
  assert.equal(item(p, 'tire_rotation').item.intervalMiles, 7_500); // rotation joins the checklist
  assert.equal(item(p, 'spark_plugs').risk, undefined); // not in the workbook: unscored
  assert.ok(item(p, 'brake_inspection'));
  assert.deepEqual(p.upsells.map((r) => r.rule.id), ['S81', 'S82', 'S83', 'S84', 'S85']);
  assert.ok(p.conditional.some((r) => r.rule.id === 'S13')); // carbon cleaning, direct injection
});

test('the boxed item is the highest-scoring service that is due; a service record moves it', () => {
  const p = maintenancePlan(mike, TODAY);
  assert.equal(p.mbiClass, 9);
  assert.equal(p.top?.item.key, 'oil_change'); // due within 3,000 mi; just outscores the brake fluid floor
  assert.ok((p.top?.risk?.score ?? 0) > 150);
  assert.equal(item(p, 'brake_fluid').risk?.score, 150); // overdue safety item: floor score
  const oiled = maintenancePlan({ ...mike, serviced: { oil_change: { miles: 27_000, date: '2026-11-20' } } }, TODAY);
  assert.equal(oiled.top?.item.key, 'brake_fluid');
  const both = maintenancePlan({ ...mike, serviced: { oil_change: { miles: 27_000, date: '2026-11-20' }, brake_fluid: { miles: 20_000, date: '2025-06-01' } } }, TODAY);
  assert.equal(item(both, 'brake_fluid').dueDate, '2027-06-01');
  assert.notEqual(both.top?.item.key, 'brake_fluid');
});

test('unknown transmission and drivetrain add no rows; only driving is asked', () => {
  const unknown = { ...mike, schedule: { ...mike.schedule!, profile: undefined }, profile: { usage: 'Normal' } };
  const p = maintenancePlan(unknown, TODAY);
  assert.equal(p.checklist.find((u) => u.item.key === 'transmission_fluid'), undefined);
  assert.deepEqual(openQuestions({}), ['usage', 'salt']);
  assert.deepEqual(openQuestions({ usage: 'Normal', saltedRoads: false }), []);
  const guessed = { ...unknown, vinGuess: { transmission: 'Conventional automatic (other)' } };
  assert.ok(maintenancePlan(guessed, TODAY).checklist.find((u) => u.item.key === 'transmission_fluid'));
});

test('estimates from the make and engine field when nothing else is known', () => {
  const tacoma = { ...mike, make: 'Toyota', model: 'Tacoma', engine: 'Diesel', schedule: { ...mike.schedule!, profile: undefined }, profile: {} };
  assert.equal(effectiveProfile(tacoma).engine, 'Light-duty diesel');
  assert.equal(effectiveProfile({ ...tacoma, engine: 'Gas 3.5L 6-cyl' }).engine, 'Toyota/Lexus gas (non-hybrid)');
});

test('brake schedule by make, MBI class by make and model', () => {
  assert.match(brakeScheduleFor('Mercedes-Benz'), /^European/);
  assert.match(brakeScheduleFor('chevrolet'), /^GM/);
  assert.match(brakeScheduleFor('Toyota'), /^Default/);
  assert.equal(mbiClassFor({ make: 'Nissan', model: 'Rogue', engine: '' }, { drivetrain: 'AWD (other)' }), 4);
  assert.equal(mbiClassFor({ make: 'Toyota', model: 'Camry', engine: 'Gas 2.5L 4-cyl' }, {}), 1);
  assert.equal(mbiClassFor({ make: 'Ford', model: 'F-150', engine: '' }, { drivetrain: 'RWD' }), 4);
  assert.equal(mbiClassFor({ make: 'Mercedes-Benz', model: 'Sprinter', engine: '' }, {}), 9);
  assert.equal(mbiClassFor({ make: 'Mercedes-Benz', model: 'Unimog', engine: '' }, {}), undefined);
  assert.equal(mbiClassFor({ make: 'Toyota', model: 'Camry', engine: '' }, {}), undefined); // 4 or 6 cyl: ambiguous
});

test('VIN facts map to the workbook options', () => {
  assert.deepEqual(guessFromVin({ make: 'NISSAN', model: 'Rogue', year: '2019', fuel: 'Gasoline', transmissionStyle: 'Continuously Variable Transmission (CVT)', driveType: 'AWD/All-Wheel Drive', injection: 'Multipoint Fuel Injection (MPFI)' }),
    { engine: 'Gas, naturally aspirated (port injection)', transmission: 'Nissan/Jatco CVT', drivetrain: 'AWD (other)' });
  assert.deepEqual(guessFromVin({ make: 'FORD', model: 'Explorer', year: '2014', fuel: 'Gasoline', cylinders: '6', transmissionStyle: 'Automatic', transmissionSpeeds: '6', driveType: '4WD/4-Wheel Drive/4x4' }),
    { engine: undefined, transmission: 'Ford 6F35 6-speed', drivetrain: 'Ford V6 AWD with PTU (2007–16 Edge, Explorer, Flex, Taurus, MKX)' });
  assert.deepEqual(guessFromVin({ make: 'TESLA', model: 'Model 3', year: '2022', fuel: 'Electric', electrification: 'BEV (Battery Electric Vehicle)', driveType: 'AWD/All-Wheel Drive' }),
    { engine: 'Tesla (EV)', transmission: 'EV single-speed', drivetrain: 'EV dual-motor AWD (no transfer case)' });
  assert.deepEqual(guessFromVin({ make: 'MERCEDES-BENZ', model: 'Sprinter', year: '2021', fuel: 'Gasoline', turbo: 'Yes', transmissionStyle: 'Automatic', transmissionSpeeds: '9', driveType: 'RWD/Rear-Wheel Drive' }),
    { engine: 'Gas, turbo and/or direct injection', transmission: 'Conventional automatic (other)', drivetrain: 'RWD' });
});

test('owner notes drop the research bookkeeping', async () => {
  const { ownerNote } = await import('../../plan.ts');
  assert.equal(ownerNote('Ledger: 5 recs, median 60k; a shop says drain-and-fill.'), 'A shop says drain-and-fill.');
  assert.equal(ownerNote('Drain-and-fill. v10 generic forums (23 commenters): 30k–60k is the common range.'), 'Drain-and-fill. 30k–60k is the common range.');
  assert.equal(ownerNote('No Reddit consensus.'), undefined);
});
