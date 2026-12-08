/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkModelName, modelSpellings, needsRecallCheck, nhtsaDate, openRecalls, parseRecalls } from '../recallData.ts';
import { recordHtml, servicesDone } from '../record.ts';
import type { Vehicle } from '../types.ts';

const nhtsa = (n: string, date: string) => ({
  NHTSACampaignNumber: n, Component: 'SEAT BELTS:REAR/OTHER:RETRACTOR', Summary: 's', Consequence: 'c', Remedy: 'r',
  ReportReceivedDate: date, parkIt: false, parkOutSide: true,
});

const van: Vehicle = {
  id: 'v', nickname: 'Mike', vin: '', year: '2021', make: 'Mercedes-Benz', model: 'Sprinter', engine: 'Gas',
  readings: [
    { id: 'a', value: 20000, unit: 'mi', date: '2025-12-01', source: 'manual', createdAt: '' },
    { id: 'b', value: 27400, unit: 'mi', date: '2026-12-01', source: 'photo', photoUri: 'file:///x.jpg', createdAt: '' },
  ],
  schedule: { items: [{ key: 'spark_plugs', name: 'Spark plugs', intervalMiles: 30000, intervalMonths: null, required: true }], source: 'ai', forVehicle: '2021 Mercedes-Benz Sprinter', fetchedAt: '' },
  serviced: { spark_plugs: { miles: 26000, date: '2026-10-01' }, oil_change: { miles: 27000, date: '2026-11-01' } },
  recalls: { forVehicle: '2021 Mercedes-Benz Sprinter', items: parseRecalls([nhtsa('21V513000', '07/07/2021'), nhtsa('22V100000', '02/01/2022')]), fetchedAt: '2026-12-01T00:00:00Z' },
  recallsFixed: { '21V513000': '2026-11-15' },
  createdAt: '', updatedAt: '',
};

test('parses NHTSA recalls: dates, components, duplicates, newest first', () => {
  assert.equal(nhtsaDate('07/07/2021'), '2021-07-07');
  assert.equal(nhtsaDate('27/04/2022'), '2022-04-27');
  assert.equal(nhtsaDate('13/12/2024'), '2024-12-13');
  assert.equal(nhtsaDate(undefined), '');
  const list = parseRecalls([nhtsa('A', '01/12/2020'), nhtsa('B', '24/03/2021'), nhtsa('A', '01/01/2020'), null]);
  assert.deepEqual(list.map((r) => r.campaign), ['B', 'A']);
  assert.equal(list[0].component, 'seat belts · rear/other · retractor');
  assert.equal(list[0].parkOutside, true);
});

test('open recalls exclude repaired ones; recheck when details change or a week passes', () => {
  assert.deepEqual(openRecalls(van).map((r) => r.campaign), ['22V100000']);
  assert.deepEqual(openRecalls({ ...van, recallsCleared: { '22V100000': '2026-12-02' } }), []);
  const now = Date.parse('2026-12-03T00:00:00Z');
  assert.equal(needsRecallCheck(van, now), false);
  assert.equal(needsRecallCheck(van, Date.parse('2026-12-09T00:00:00Z')), true);
  assert.equal(needsRecallCheck({ ...van, model: 'Sprinter 2500' }, now), true);
  assert.equal(needsRecallCheck({ ...van, year: '' }, now), false);
});

test('vehicle record lists readings, services, recalls and escapes text', () => {
  assert.deepEqual(servicesDone(van).map((d) => d.name), ['Engine oil & filter', 'Spark plugs']);
  const html = recordHtml({ ...van, nickname: 'Mike <3' }, { b: 'data:image/jpeg;base64,AAA' }, '2026-12-05');
  assert.match(html, /Mike &lt;3/);
  assert.match(html, /27,400 mi/);
  assert.match(html, /Odometer photo/);
  assert.match(html, /Typed by owner/);
  assert.match(html, /data:image\/jpeg;base64,AAA/);
  assert.match(html, /Spark plugs/);
  assert.match(html, /Not checked against the VIN/);
  assert.match(html, /Repaired/);
  assert.match(html, /vehiclehistory\.bja\.ojp\.gov/);
  assert.doesNotMatch(html, /<h2>Tires/);
  const withTires = recordHtml({ ...van, tires: [{ id: 't', miles: 23_640, unit: 'mi', which: 'all', brand: 'Michelin', treadWarrantyMiles: 60_000, createdAt: '' }] }, {}, '2026-12-05');
  assert.match(withTires, /<h2>Tires/);
  assert.match(withTires, /All four · Michelin/);
  assert.match(withTires, /about /);
});

test('model spellings and name check catch near misses', () => {
  assert.deepEqual(modelSpellings('F150'), ['F150', 'F-150']);
  assert.deepEqual(modelSpellings('F-150'), ['F-150', 'F150']);
  assert.deepEqual(modelSpellings('cx 50'), ['cx 50', 'cx-50', 'cx50']);
  assert.deepEqual(modelSpellings('Sprinter'), ['Sprinter']);
  const ford = ['F-150', 'Transit Connect', 'Transit', 'Edge'];
  assert.deepEqual(checkModelName('f-150', ford), { known: true });
  assert.deepEqual(checkModelName('F150', ford), { known: false, suggestion: 'F-150' });
  assert.deepEqual(checkModelName('Transit Connect Wagon', ford), { known: false, suggestion: 'Transit Connect' });
  assert.deepEqual(checkModelName('Zephyr', ford), { known: false });
  assert.deepEqual(checkModelName('Anything', []), { known: null });
});

test('record never calls an unmatched model recall-free', () => {
  const none = { ...van, recalls: { forVehicle: '2021 Ford F150', items: [], fetchedAt: '2026-12-01T00:00:00Z', nameCheck: { known: false, suggestion: 'F-150' } } };
  assert.match(recordHtml(none), /Not checked: NHTSA doesn’t list this model name/);
  const clean = { ...none, recalls: { ...none.recalls, nameCheck: { known: true } } };
  assert.match(recordHtml(clean), /Confirm by VIN/);
});
