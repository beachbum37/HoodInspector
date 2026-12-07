// The maintenance planner: the app's main screen for a vehicle. Required services only,
// in the order the car will reach them, with the next one boxed.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';

import { ClarifyCard } from '@/components/ClarifyCard';
import { ChecklistRow, NextServiceBox } from '@/components/Planner';
import { RecallsCard } from '@/components/RecallsCard';
import { TiresCard } from '@/components/TiresCard';
import { Badge, Body, Button, Card, SectionTitle } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { estimatedToday, isRequired, milesPerYear, reminderDate, upcomingMaintenance, type Upcoming } from '@/lib/maintenance';
import { formatMiles, latestReading, todayISO, vehicleName } from '@/lib/mileage';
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
  const all = v.schedule && last ? upcomingMaintenance(v, v.schedule) : [];
  const required = all.filter(isRequired);
  const suggested = all.filter((u) => !isRequired(u));
  const top = required.find((u) => u.status !== 'unknown') ?? required[0];
  const rest = required.filter((u) => u !== top);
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
              <Body muted style={{ fontSize: 12, marginTop: space(2) }}>Tap a circle when a service is done. Without a service date, we count to the next standard milestone.</Body>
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
