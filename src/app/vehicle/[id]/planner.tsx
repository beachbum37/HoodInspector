// The maintenance planner: the app's main screen for a vehicle. Required services only,
// in the order the car will reach them, with the next one boxed.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';

import { ClarifyCard } from '@/components/ClarifyCard';
import { ChecklistRow, NextServiceBox } from '@/components/Planner';
import { ProfileCard } from '@/components/ProfileCard';
import { RecallsCard } from '@/components/RecallsCard';
import { TiresCard } from '@/components/TiresCard';
import { Badge, Body, Button, Card, SectionTitle } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { estimatedToday, milesPerYear, reminderDate, type Upcoming } from '@/lib/maintenance';
import { formatMiles, latestReading, todayISO, vehicleName } from '@/lib/mileage';
import { maintenancePlan, ownerNote } from '@/lib/plan';
import { effectiveProfile } from '@/lib/priority/profile';
import type { EngineRow } from '@/lib/priority/engine';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/lib/theme';
import { useRecalls } from '@/lib/useRecalls';
import { useScheduleLookup } from '@/lib/useScheduleLookup';

const FAILED: Record<string, string> = {
  need_details: 'Add the year, make and model to get this vehicle’s own required services.',
  unknown_vehicle: 'We couldn’t find a schedule for this year, make and model. Check the vehicle details.',
  offline: 'You seem to be offline. Showing a generic schedule for now.',
  unavailable: 'The schedule lookup isn’t available right now. Showing a generic schedule for now.',
};

export default function Planner() {
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const { getVehicle, upsertVehicle, settings } = useStore();
  const { looking, failed: why, refresh } = useScheduleLookup(id);
  const recallCheck = useRecalls(id);
  const [showSuggested, setShowSuggested] = useState(false);
  const v = getVehicle(id);
  if (!v) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const last = latestReading(v);
  const today = estimatedToday(v);
  const rate = last ? milesPerYear(v, last.unit) : undefined;
  const plan = last ? maintenancePlan(v) : undefined;
  const required = plan?.checklist ?? [];
  const suggested = plan?.suggested ?? [];
  const top = plan?.top;
  const rest = required.filter((u) => u !== top);
  const profile = effectiveProfile(v);
  const failed = why ? FAILED[why] : undefined;

  const markDone = (u: Upcoming) => {
    if (!today) return;
    const done = v.serviced?.[u.item.key];
    Alert.alert(`${u.item.name} done?`, done ? `Last marked done at ${formatMiles(done.miles, today.unit)} on ${formatDate(done.date)}.` : `We’ll count the next one from about ${formatMiles(today.miles, today.unit)} today.`, [
      { text: 'Cancel', style: 'cancel' },
      ...(done ? [{ text: 'Undo last', style: 'destructive' as const, onPress: () => {
        const { [u.item.key]: _removed, ...others } = v.serviced ?? {};
        upsertVehicle({ ...v, serviced: others });
      } }] : []),
      { text: 'Done earlier…', onPress: () => router.push({ pathname: '/vehicle/[id]/service', params: { id: v.id, key: u.item.key } }) },
      { text: 'Done today', onPress: () => upsertVehicle({ ...v, serviced: { ...v.serviced, [u.item.key]: { miles: today.miles, date: todayISO() } } }) },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }}>
      <Stack.Screen options={{ title: 'Maintenance planner' }} />

      {saved && last ? (
        <Card style={{ backgroundColor: colors.okSoft, borderColor: colors.okSoft, flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Text style={{ fontSize: 22, color: colors.ok }}>✓</Text>
          <Body style={{ flex: 1 }}>Reading saved: <Text style={{ fontWeight: '700' }}>{formatMiles(last.value, last.unit)}</Text>. Your plan is updated.</Body>
        </Card>
      ) : null}

      <View style={{ marginBottom: space(4), gap: space(1) }}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, fontWeight: '700', color: colors.ink }}>{vehicleName(v)}</Text>
        {today && rate ? (
          <Body muted style={{ fontSize: 13 }}>
            About {formatMiles(today.miles, today.unit)} today · {formatMiles(rate.perYear, today.unit)} a year{rate.assumed ? ' (assumed until you have two readings)' : ''}
          </Body>
        ) : null}
      </View>

      {!last ? (
        <Card style={{ gap: space(3) }}>
          <SectionTitle>Start with your mileage</SectionTitle>
          <Body muted>Snap the odometer and we’ll lay out the required services coming up, in order.</Body>
          <Button title="Log mileage" onPress={() => router.push(`/vehicle/${v.id}/reading`)} />
        </Card>
      ) : !v.schedule ? (
        <Card style={{ alignItems: 'center', gap: space(3), paddingVertical: space(8) }}>
          <ActivityIndicator color={colors.primary} />
          <Body muted style={{ textAlign: 'center' }}>Looking up the required services for {vehicleName(v)}…</Body>
        </Card>
      ) : (
        <>
          <ClarifyCard v={v} looking={looking} />
          <ProfileCard v={v} />
          {top ? (
            <NextServiceBox u={top} unit={last.unit} remindOn={settings.maintenanceReminders ? reminderDate(v, top) : undefined} onDone={() => markDone(top)} />
          ) : (
            <Card><Body muted>No required services found in this schedule.</Body></Card>
          )}

          {rest.length > 0 && (
            <Card>
              <SectionTitle>Then</SectionTitle>
              {rest.map((u, i) => <ChecklistRow key={u.item.key} u={u} unit={last.unit} onDone={() => markDone(u)} last={i === rest.length - 1 && !showSuggested} />)}
              {showSuggested && suggested.map((u, i) => <ChecklistRow key={u.item.key} u={u} unit={last.unit} onDone={() => markDone(u)} muted last={i === suggested.length - 1} />)}
              <Body muted style={{ fontSize: 12, marginTop: space(2) }}>Tap a circle when a service is done, today or earlier. Without a record, routine services count to the next standard milestone and fluid changes count from new.</Body>
            </Card>
          )}

          {plan && (plan.conditional.length > 0 || plan.upsells.length > 0 || plan.manual.length > 0) && (
            <Card style={{ gap: space(3) }}>
              <SectionTitle>Not on a schedule</SectionTitle>
              <RowList title="Only if there’s a symptom" rows={plan.conditional} />
              <RowList title="Usually not needed" rows={plan.upsells} hint="Often offered at the counter. Skip these unless your manual or a specific problem calls for them." />
              <RowList title="Check your owner’s manual" rows={plan.manual} />
            </Card>
          )}

          <Card style={{ gap: space(2) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Body muted style={{ fontSize: 13, fontWeight: '700' }}>WHERE THIS COMES FROM</Body>
              <Badge tone={v.schedule.source === 'ai' ? 'ok' : 'muted'} text={v.schedule.source === 'ai' ? 'Looked up' : 'Generic'} />
            </View>
            <Body muted style={{ fontSize: 13 }}>
              {v.schedule.source === 'ai'
                ? `Manufacturer-required services for ${v.schedule.forVehicle}${v.engine ? ` (${v.engine})` : ''}, normal driving, looked up with AI${v.schedule.confidence ? ` (${v.schedule.confidence} confidence)` : ''}. Confirm against your owner’s manual.`
                : 'Typical required services for most cars, not specific to yours.'}
            </Body>
            {v.schedule.notes ? <Body muted style={{ fontSize: 13 }}>{v.schedule.notes}</Body> : null}
            <Body muted style={{ fontSize: 13 }}>
              Services that prevent costly failures come from a priority engine: the chance of failure if skipped, times the repair cost, for {[profile.engine, profile.transmission, profile.drivetrain].filter(Boolean).join(' · ') || 'your vehicle'}, {profile.usage.replace(/ \(.*\)$/, '').toLowerCase()} driving{profile.salt ? ', salted roads' : ''}.
              {plan?.mbiClass ? ` Repair-cost class ${plan.mbiClass} of 15 (from a filed extended-warranty rate table).` : ''} Failure chances are estimates, not measurements.
            </Body>
            <Button variant="ghost" title="Edit driving and drivetrain" onPress={() => router.push(`/vehicle/${v.id}/profile`)} />
            {failed ? <Body style={{ fontSize: 13, color: colors.warn }}>{failed}</Body> : null}
            {suggested.length > 0 && (
              <Button variant="ghost" title={showSuggested ? 'Hide suggested services' : `Show ${suggested.length} suggested service${suggested.length === 1 ? '' : 's'} (not required)`} onPress={() => setShowSuggested((s) => !s)} />
            )}
          </Card>
        </>
      )}

      <TiresCard v={v} />
      <RecallsCard v={v} checking={recallCheck.checking} failed={recallCheck.failed} />

      <View style={{ gap: space(3) }}>
        {last ? <Button title="Log mileage" onPress={() => router.push(`/vehicle/${v.id}/reading`)} /> : null}
        <Button title="Mileage history" variant="secondary" onPress={() => router.push(`/vehicle/${v.id}`)} />
        {looking ? <ActivityIndicator color={colors.primary} /> : v.schedule ? <Button title="Look up again" variant="ghost" onPress={refresh} /> : null}
        {!(v.year && v.make && v.model) && <Button title="Add year, make and model" variant="ghost" onPress={() => router.push({ pathname: '/add', params: { id: v.id } })} />}
      </View>
    </ScrollView>
  );
}

/** A short list of engine rows with their notes. */
function RowList({ title, rows, hint }: { title: string; rows: EngineRow[]; hint?: string }) {
  if (!rows.length) return null;
  return (
    <View style={{ gap: space(1) }}>
      <Body muted style={{ fontSize: 13, fontWeight: '700' }}>{title.toUpperCase()}</Body>
      {hint ? <Body muted style={{ fontSize: 12 }}>{hint}</Body> : null}
      {rows.map((r) => (
        <Body key={r.rule.id} style={{ fontSize: 14 }}>
          {r.rule.name}{ownerNote(r.rule.note) ? <Text style={{ color: colors.inkMuted }}> · {ownerNote(r.rule.note)}</Text> : null}
        </Body>
      ))}
    </View>
  );
}
