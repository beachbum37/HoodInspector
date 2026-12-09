// The owner's vehicle record as printable HTML: photo-backed mileage, services done and
// recall repairs. Pure (no React Native) so it can be tested; exportRecord.ts turns it into a PDF.

import { formatDate } from './dates.ts';
import { recallStatus } from './recallData.ts';
import { tireHistory, WHICH_LABEL } from './tires.ts';
import { annualEstimate, formatMiles, sortedReadings, todayISO, vehicleName } from './mileage.ts';
import { plainName, serviceKey } from './plan.ts';
import { SERVICES } from './priority/rules.ts';
import type { Vehicle } from './types.ts';

export const NMVTIS_PAGE = 'https://vehiclehistory.bja.ojp.gov/nmvtis_vehiclehistory';
export const MAX_PHOTOS = 12;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Services marked done, newest first, named from the schedule (or the priority engine) when it has the item. */
export function servicesDone(v: Vehicle) {
  const names = new Map([...SERVICES.map((r) => [serviceKey(r), plainName(r)] as const), ...(v.schedule?.items ?? []).map((i) => [i.key, i.name] as const)]);
  return Object.entries(v.serviced ?? {})
    .map(([key, d]) => ({ name: names.get(key) ?? key.replace(/_/g, ' '), ...d }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * @param photos data: URIs by reading id, for the readings whose photos should be printed
 *   (the newest MAX_PHOTOS; phones can't print app-private file URLs).
 */
export function recordHtml(v: Vehicle, photos: Record<string, string> = {}, today = todayISO()): string {
  const readings = sortedReadings(v).reverse();
  const unit = readings[0]?.unit ?? 'mi';
  const est = annualEstimate(v);
  const done = servicesDone(v);
  const recalls = v.recalls?.items ?? [];
  const photoCount = readings.filter((r) => r.source === 'photo').length;
  const details = [
    [v.year, v.make, v.model].filter(Boolean).join(' '),
    v.engine,
    v.vin && `VIN ${v.vin}`,
  ].filter(Boolean) as string[];

  const row = (cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  const section = (title: string, body: string) => `<h2>${esc(title)}</h2>${body}`;

  const mileage = readings.length
    ? `<table><tr><th>Date</th><th>Odometer</th><th>Proof</th></tr>${readings
        .map((r) => row([esc(formatDate(r.date)), `<b>${esc(formatMiles(r.value, r.unit))}</b>`, r.source === 'photo' ? 'Odometer photo' : 'Typed by owner']))
        .join('')}</table>`
    : '<p class="muted">No readings yet.</p>';

  const shown = readings.filter((r) => photos[r.id]);
  const gallery = shown.length
    ? `<div class="grid">${shown
        .map((r) => `<figure><img src="${photos[r.id]}" /><figcaption>${esc(formatMiles(r.value, r.unit))} · ${esc(formatDate(r.date))}</figcaption></figure>`)
        .join('')}</div>${photoCount > shown.length ? `<p class="muted">Showing the newest ${shown.length} of ${photoCount} odometer photos.</p>` : ''}`
    : '';

  const services = done.length
    ? `<table><tr><th>Service</th><th>Date</th><th>Odometer</th></tr>${done
        .map((d) => row([esc(d.name), esc(formatDate(d.date)) + (d.estimated === 'date' ? ' (estimated)' : ''), esc(formatMiles(d.miles, unit)) + (d.estimated === 'miles' ? ' (estimated)' : '')]))
        .join('')}</table><p class="muted">The most recent time each service was marked done.</p>`
    : '<p class="muted">No services marked done yet.</p>';

  const tires = tireHistory(v, today);
  const tireBody = tires.length
    ? `<table><tr><th>Put on</th><th>Odometer</th><th>Tires</th><th>Tread warranty</th></tr>${tires
        .map((t) => row([
          t.date ? `${t.estimated === 'date' ? 'about ' : ''}${esc(formatDate(t.date))}` : '—',
          t.miles !== undefined ? `${t.estimated === 'miles' ? 'about ' : ''}${esc(formatMiles(t.miles, t.set.unit))}` : '—',
          esc([WHICH_LABEL[t.set.which], t.set.brand].filter(Boolean).join(' · ')),
          t.set.treadWarrantyMiles ? esc(formatMiles(t.set.treadWarrantyMiles, t.set.unit)) : '—',
        ]))
        .join('')}</table><p class="muted">Entered by the owner. “About” values are estimated from the mileage log.</p>`
    : '';

  const recallBody = !v.recalls
    ? '<p class="muted">Not checked yet.</p>'
    : recalls.length === 0
      ? v.recalls.nameCheck?.known === false
        ? `<p class="muted">Not checked: NHTSA doesn’t list this model name. Check recalls by VIN at nhtsa.gov/recalls.</p>`
        : `<p>NHTSA lists no safety recalls under the name ${esc(v.recalls.forVehicle)} (checked ${esc(formatDate(v.recalls.fetchedAt.slice(0, 10)))}). Confirm by VIN at nhtsa.gov/recalls.</p>`
      : `<table><tr><th>Campaign</th><th>Recall</th><th>Status</th></tr>${recalls
          .map((r) => {
            const st = recallStatus(v, r.campaign);
            const status = st.kind === 'repaired' ? `Repaired ${esc(formatDate(st.on))}` : st.kind === 'cleared' ? `Not open (VIN checked ${esc(formatDate(st.on))})` : '<span class="open">Not checked against the VIN</span>';
            return row([esc(r.campaign), esc(r.component), status]);
          })
          .join('')}</table><p class="muted">Recalls are listed for every ${esc(v.recalls.forVehicle)}; the owner checks which apply to this VIN on nhtsa.gov.</p>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(vehicleName(v))} vehicle record</title>
<style>
  @page { margin: 48px 40px; }
  body { font-family: -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #111214; font-size: 12px; line-height: 1.45; margin: 0; }
  .bar { height: 6px; background: #D4FF3A; border-bottom: 1px solid #9BBF1A; margin-bottom: 18px; }
  h1 { font-family: Georgia, serif; font-size: 26px; margin: 0 0 4px; }
  h2 { font-family: Georgia, serif; font-size: 16px; margin: 22px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #ddd; }
  .muted { color: #666; }
  .kicker { font-size: 10px; font-weight: 700; letter-spacing: 1px; color: #555; text-transform: uppercase; }
  .stats { display: flex; gap: 28px; margin-top: 14px; }
  .stat b { display: block; font-family: Georgia, serif; font-size: 20px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: .5px; color: #555; padding: 4px 6px; border-bottom: 1px solid #bbb; }
  td { padding: 5px 6px; border-bottom: 1px solid #eee; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .grid { display: flex; flex-wrap: wrap; gap: 10px; }
  figure { margin: 0; width: 31%; page-break-inside: avoid; }
  figure img { width: 100%; height: 120px; object-fit: cover; border-radius: 4px; border: 1px solid #ddd; }
  figcaption { font-size: 10px; color: #444; margin-top: 2px; }
  .open { color: #B3261E; font-weight: 700; }
  footer { margin-top: 26px; font-size: 10px; color: #666; border-top: 1px solid #ddd; padding-top: 8px; }
</style></head><body>
<div class="bar"></div>
<div class="kicker">Vehicle record · kept by the owner</div>
<h1>${esc(vehicleName(v))}</h1>
<div class="muted">${details.map(esc).join(' · ') || 'Vehicle details not entered'}</div>
<div class="stats">
  <div class="stat"><span class="kicker">Latest odometer</span><b>${readings[0] ? esc(formatMiles(readings[0].value, readings[0].unit)) : '—'}</b>${readings[0] ? esc(formatDate(readings[0].date)) : ''}</div>
  <div class="stat"><span class="kicker">Driven per year</span><b>${'perYear' in est ? esc(formatMiles(est.perYear, est.unit)) : '—'}</b>${'perYear' in est ? `over ${est.days} days` : 'needs two readings'}</div>
  <div class="stat"><span class="kicker">Readings</span><b>${readings.length}</b>${photoCount} with photos</div>
</div>
${section('Mileage log', mileage)}
${gallery ? section('Odometer photos', gallery) : ''}
${section('Maintenance done', services)}
${tireBody ? section('Tires', tireBody) : ''}
${section('Safety recalls', recallBody)}
<footer>
  Prepared ${esc(formatDate(today))} with Hood Inspector from the owner’s own records. Photo readings are the owner’s odometer photos, dated when taken; typed readings were entered by hand; services are marked done by the owner.
  This is not a title history report. For title brands, salvage and odometer records from state titling agencies, see the U.S. Department of Justice NMVTIS page: ${NMVTIS_PAGE}
</footer>
</body></html>`;
}
