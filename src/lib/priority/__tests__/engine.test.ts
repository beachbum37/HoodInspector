/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appView, mbiMultiplier, runEngine, type EngineInput } from '../engine.ts';

// The workbook's own example (Inputs tab), with the Due list's "last done" entries, as of the
// day its cached results were computed. Expected numbers are the workbook's App view.
const rogue: EngineInput = {
  engine: 'Gas, naturally aspirated (port injection)', transmission: 'Nissan/Jatco CVT', drivetrain: 'AWD (other)',
  brake: 'Default (2–3 years)', salt: false, usage: 'Rideshare / delivery',
  odometer: 86_000, annualMiles: 30_000, inServiceDate: '2019-03-01', asOf: '2026-12-07', mbiClass: 4,
  lastDone: { S01: { miles: 82_000, date: '2026-09-15' }, S22: { miles: 30_000, date: '2021-08-01' }, S60: { miles: 80_000, date: '2026-06-01' } },
};

const close = (a: number | undefined, b: number, eps = 1e-6) => assert.ok(a !== undefined && Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('reproduces the workbook App view for its example vehicle', () => {
  const ranked = appView(runEngine(rogue));
  assert.deepEqual(ranked.map((r) => r.rule.id), ['S22', 'S50', 'S01', 'S70', 'S60']);
  const [cvt, diff, oil, brake, rotation] = ranked;
  close(cvt.score, 538.179838); close(cvt.expectedAvoidedLoss, 192.207085030473, 1e-9);
  assert.equal(cvt.dueAtMiles, 50_000); assert.equal(cvt.milesEquivalentLeft, -36_000); assert.equal(cvt.status, 'Overdue');
  close(diff.score, 275.496822); assert.equal(diff.dueAtMiles, 30_000);
  close(oil.score, 260.852473); assert.equal(oil.status, 'Due soon'); assert.equal(oil.dueDate, '2027-03-15'); assert.equal(oil.milesEquivalentLeft, 1_000);
  close(brake.score, 150); close(brake.expectedAvoidedLoss, 6.27, 1e-9); assert.equal(brake.dueDate, '2021-03-01');
  close(brake.milesEquivalentLeft!, -173178.082191781, 1e-6);
  close(rotation.score, 56.25); assert.equal(rotation.dueDate, '2026-12-01');
  assert.equal(cvt.message, 'Owners and mechanics recommend this sooner than the manufacturer.');
  assert.equal(brake.message, 'Your manufacturer schedules this.');
});

test('statuses and applicability match the workbook', () => {
  const rows = runEngine(rogue);
  const by = (id: string) => rows.find((r) => r.rule.id === id)!;
  assert.equal(by('S07').status, 'Not yet due'); close(by('S07').expectedAvoidedLoss, 68.6453875108833, 1e-9);
  assert.equal(by('S12').status, 'Condition-based'); close(by('S12').expectedAvoidedLoss, 18.75, 1e-9);
  assert.equal(by('S81').status, 'Usually not needed');
  assert.match(by('S81').message, /Usually not needed unless a symptom/);
  assert.equal(by('S02').status, 'Not applicable'); // turbo row needs TURBO_GDI
  assert.equal(by('S21').status, 'Not applicable'); // generic CVT row: this car has the Jatco row
  assert.equal(rows.filter((r) => r.applies).length, 13);
});

test('generic rows drop when a specific row in the group applies; severe intervals switch', () => {
  const turbo = runEngine({ ...rogue, engine: 'Gas, turbo and/or direct injection', usage: 'Normal' });
  const oil = turbo.filter((r) => r.applies && r.rule.group === 'OIL');
  assert.deepEqual(oil.map((r) => r.rule.id), ['S02']);
  assert.equal(oil[0].intervalMiles, 5_000);
  assert.equal(turbo.find((r) => r.rule.id === 'S22')!.intervalMiles, 30_000); // normal Jatco interval
  const unknown = runEngine({ ...rogue, engine: undefined, transmission: undefined, drivetrain: undefined });
  assert.deepEqual(unknown.filter((r) => r.applies).map((r) => r.rule.id), ['S70', 'S80', 'S85']);
});

test('MBI multiplier and interval overrides', () => {
  close(mbiMultiplier(4), Math.sqrt(557 / 905), 1e-12);
  assert.equal(mbiMultiplier(undefined), 1);
  assert.equal(mbiMultiplier(15), 2); // capped
  const rows = runEngine({ ...rogue, intervalOverride: { S22: { miles: 60_000, months: null } } });
  assert.equal(rows.find((r) => r.rule.id === 'S22')!.dueAtMiles, 90_000);
});
