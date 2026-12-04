import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';

import { dueLine, MaintenanceRow } from '@/components/MaintenanceRow';
import { Badge, Body, Button, Card, SectionTitle } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { estimatedToday, milesPerYear, upcomingMaintenance, type Upcoming } from '@/lib/maintenance';
import { formatMiles, latestReading, todayISO, vehicleName } from '@/lib/mileage';
import { useScheduleLookup } from '@/lib/useScheduleLookup';
import { useStore } from '@/lib/store';
import { colors, space } from '@/lib/theme';

const FAILED: Record<string, string> = {
  need_details: 'Add the year, make and model to look up this vehicle’s own schedule.',
  unknown_vehicle: 'We couldn’t find a schedule for this year, make and model. Check the vehicle details.',
  offline: 'You seem to be offline. Showing a generic schedule for now.',
  unavailable: 'The schedule lookup isn’t available right now. Showing a generic schedule for now.',
};

export default function Maintenance() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getVehicle, upsertVehicle } = useStore();
  const { looking, failed: why, refresh } = useScheduleLookup(id);
  const failed = why ? FAILED[why] : undefined;
  const v = getVehicle(id);
  if (!v) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const last = latestReading(v);
  const today = estimatedToday(v);
  const rate = last ? milesPerYear(v, last.unit) : undefined;
  const list = v.schedule && last ? upcomingMaintenance(v, v.schedule) : [];

  const markDone = (u: Upcoming) => {
    if (!today) return;
    const done = v.serviced?.[u.item.key];
    Alert.alert(u.item.name, done ? `Last marked done at ${formatMiles(done.miles, today.unit)} on ${formatDate(done.date)}.\n\n${dueLine(u, today.unit)}` : dueLine(u, today.unit), [
      { text: 'Cancel', style: 'cancel' },
      ...(done ? [{ text: 'Clear', style: 'destructive' as const, onPress: () => {
        const { [u.item.key]: _removed, ...rest } = v.serviced ?? {};
        upsertVehicle({ ...v, serviced: rest });
      } }] : []),
      { text: `Done today (~${formatMiles(today.miles, today.unit)})`, onPress: () => upsertVehicle({ ...v, serviced: { ...v.serviced, [u.item.key]: { miles: today.miles, date: todayISO() } } }) },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }}>
      <Stack.Screen options={{ title: 'Maintenance' }} />

      <Card style={{ gap: space(1), backgroundColor: colors.accentBox, borderColor: colors.primarySoft }}>
        <SectionTitle right={v.schedule ? <Badge tone={v.schedule.source === 'ai' ? 'ok' : 'muted'} text={v.schedule.source === 'ai' ? 'Looked up' : 'Generic'} /> : undefined}>{vehicleName(v)}</SectionTitle>
        {today && rate ? (
          <Body muted style={{ fontSize: 13 }}>
            About {formatMiles(today.miles, today.unit)} today · {formatMiles(rate.perYear, today.unit)} a year{rate.assumed ? ' (assumed until you have two readings)' : ''}
          </Body>
        ) : (
          <Body muted>Log a reading to see what’s due.</Body>
        )}
        {v.schedule?.source === 'ai' ? (
          <Body muted style={{ fontSize: 12 }}>Manufacturer schedule for {v.schedule.forVehicle}, normal driving, looked up with AI{v.schedule.confidence ? ` (${v.schedule.confidence} confidence)` : ''}. Confirm against your owner’s manual.</Body>
        ) : v.schedule ? (
          <Body muted style={{ fontSize: 12 }}>Typical intervals for most cars, not specific to yours.</Body>
        ) : null}
        {failed ? <Body style={{ fontSize: 13, color: colors.warn }}>{failed}</Body> : null}
      </Card>

      {list.length > 0 && (
        <Card>
          <SectionTitle>Coming up</SectionTitle>
          {list.map((u, i) => <MaintenanceRow key={u.item.key} u={u} unit={last!.unit} onPress={() => markDone(u)} last={i === list.length - 1} />)}
          <Body muted style={{ fontSize: 12, marginTop: space(2) }}>Tap an item to mark it done. Without a service date, we count to the next standard milestone (for example, every 30,000 mi).</Body>
        </Card>
      )}

      {v.schedule?.notes ? (
        <Card><Body muted style={{ fontSize: 13 }}>{v.schedule.notes}</Body></Card>
      ) : null}

      <View style={{ gap: space(3) }}>
        {looking ? <ActivityIndicator color={colors.primary} /> : <Button title={v.schedule?.source === 'ai' ? 'Look up again' : 'Look up this vehicle’s schedule'} variant="secondary" onPress={refresh} />}
        {!(v.year && v.make && v.model) && <Button title="Add year, make and model" variant="ghost" onPress={() => router.push({ pathname: '/add', params: { id: v.id } })} />}
      </View>
    </ScrollView>
  );
}
