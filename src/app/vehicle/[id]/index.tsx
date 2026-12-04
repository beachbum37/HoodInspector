import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { MaintenanceRow } from '@/components/MaintenanceRow';
import { StatusBadge } from '@/components/StatusBadge';
import { Badge, Body, Button, Card, SectionTitle } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { milesPerYear, upcomingMaintenance } from '@/lib/maintenance';
import { annualEstimate, formatMiles, latestReading, sortedReadings, vehicleName } from '@/lib/mileage';
import { nextReadingDue } from '@/lib/reminders';
import { useScheduleLookup } from '@/lib/useScheduleLookup';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/lib/theme';
import type { Reading, Vehicle } from '@/lib/types';

function summary(v: Vehicle): string {
  const est = annualEstimate(v);
  const lines = [
    `Mileage record: ${vehicleName(v)}${v.vin ? ` (VIN ${v.vin})` : ''}`,
    ...sortedReadings(v).map((r) => `${formatDate(r.date)}: ${formatMiles(r.value, r.unit)} (${r.source === 'photo' ? 'odometer photo' : 'typed'})`),
  ];
  if ('perYear' in est) lines.push(`Estimated: ${formatMiles(est.perYear, est.unit)} per year over ${est.days} days`);
  lines.push('Recorded with Hood Inspector');
  return lines.join('\n');
}

function ReadingRow({ r, onLongPress, open, onPress }: { r: Reading; onLongPress: () => void; open: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} onLongPress={onLongPress} style={styles.row}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        {r.photoUri ? <Image source={{ uri: r.photoUri }} style={styles.thumb} contentFit="cover" /> : <View style={[styles.thumb, { alignItems: 'center', justifyContent: 'center' }]}><Text style={{ color: colors.inkMuted, fontSize: 18 }}>✎</Text></View>}
        <View style={{ flex: 1 }}>
          <Text style={styles.value}>{formatMiles(r.value, r.unit)}</Text>
          <Body muted style={{ fontSize: 13 }}>{formatDate(r.date)}</Body>
        </View>
        <Badge tone={r.source === 'photo' ? 'ok' : 'muted'} text={r.source === 'photo' ? 'Photo' : 'Typed'} />
      </View>
      {open && r.photoUri ? <Image source={{ uri: r.photoUri }} style={styles.photo} contentFit="contain" /> : null}
    </Pressable>
  );
}

export default function VehicleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getVehicle, removeVehicle, removeReading, settings } = useStore();
  const [openId, setOpenId] = useState<string | undefined>();
  const { looking } = useScheduleLookup(id);
  const v = getVehicle(id);

  if (!v) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const last = latestReading(v);
  const est = annualEstimate(v);
  const readings = sortedReadings(v).reverse();
  const due = nextReadingDue(v, settings.reminderMonths);
  const upcoming = v.schedule && last ? upcomingMaintenance(v, v.schedule).slice(0, 4) : [];
  const rate = last ? milesPerYear(v, last.unit) : undefined;

  const confirmDeleteReading = (r: Reading) =>
    Alert.alert('Delete this reading?', `${formatMiles(r.value, r.unit)} on ${formatDate(r.date)}${r.photoUri ? ' and its photo' : ''} will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => removeReading(v.id, r.id) },
    ]);

  const confirmRemove = () =>
    Alert.alert('Remove this vehicle?', 'Its readings and photos will be deleted from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => { await removeVehicle(v.id); router.back(); } },
    ]);

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }}>
      <Stack.Screen options={{ title: vehicleName(v) }} />

      <Card style={{ gap: space(2) }}>
        <Body muted style={{ fontSize: 13, fontWeight: '700' }}>ODOMETER</Body>
        <Text style={styles.big}>{last ? formatMiles(last.value, last.unit) : '—'}</Text>
        <Body muted>{last ? `As of ${formatDate(last.date)}` : 'No readings yet'}</Body>
        <View style={{ flexDirection: 'row' }}><StatusBadge vehicle={v} reminderMonths={settings.reminderMonths} /></View>
      </Card>

      <Card style={{ gap: space(1), backgroundColor: colors.accentBox, borderColor: colors.primarySoft }}>
        <SectionTitle>Yearly mileage</SectionTitle>
        {'perYear' in est ? (
          <>
            <Text style={styles.mid}>{formatMiles(est.perYear, est.unit)} / year</Text>
            <Body muted style={{ fontSize: 13 }}>From {formatMiles(est.from.value, est.from.unit)} on {formatDate(est.from.date)} to {formatMiles(est.to.value, est.to.unit)} on {formatDate(est.to.date)}.</Body>
          </>
        ) : est.needs === 'first' ? (
          <Body>Log your first reading to start your record.</Body>
        ) : (
          <Body>Take your next reading {est.daysToGo ? `in ${est.daysToGo} day${est.daysToGo === 1 ? '' : 's'}` : 'now'}. Two readings at least 30 days apart give your yearly estimate.</Body>
        )}
        {due ? <Body muted style={{ fontSize: 13 }}>Next reading reminder: {formatDate(due)}</Body> : null}
      </Card>

      <Button title="Log mileage" onPress={() => router.push(`/vehicle/${v.id}/reading`)} style={{ marginBottom: space(4) }} />

      <Card>
        <SectionTitle right={looking ? <ActivityIndicator color={colors.primary} /> : undefined}>Upcoming maintenance</SectionTitle>
        {!last ? (
          <Body muted>Log a reading and we’ll show what’s due next.</Body>
        ) : !v.schedule ? (
          <Body muted>Looking up the schedule for this vehicle…</Body>
        ) : (
          <>
            {upcoming.map((u, i) => <MaintenanceRow key={u.item.key} u={u} unit={last.unit} last={i === upcoming.length - 1} />)}
            {rate?.assumed ? <Body muted style={{ fontSize: 12, marginTop: space(2) }}>Timing assumes {formatMiles(rate.perYear, last.unit)} a year until you have two readings 30+ days apart.</Body> : null}
            <Button title="See full schedule" variant="secondary" onPress={() => router.push(`/vehicle/${v.id}/maintenance`)} style={{ marginTop: space(3) }} />
          </>
        )}
      </Card>

      {readings.length > 0 && (
        <Card>
          <SectionTitle>History</SectionTitle>
          {readings.map((r) => (
            <ReadingRow key={r.id} r={r} open={openId === r.id} onPress={() => setOpenId(openId === r.id ? undefined : r.id)} onLongPress={() => confirmDeleteReading(r)} />
          ))}
          <Body muted style={{ fontSize: 12, marginTop: space(2) }}>Tap a reading to see its photo. Press and hold to delete it.</Body>
        </Card>
      )}

      <View style={{ gap: space(3) }}>
        {readings.length > 0 && <Button title="Share mileage record" variant="secondary" onPress={() => Share.share({ message: summary(v) })} />}
        <Button title="Edit vehicle details" variant="secondary" onPress={() => router.push({ pathname: '/add', params: { id: v.id } })} />
        <Button title="Remove vehicle" variant="danger" onPress={confirmRemove} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  big: { fontFamily: fonts.serif, fontSize: 40, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  mid: { fontFamily: fonts.serif, fontSize: 26, fontWeight: '700', color: colors.primaryText, fontVariant: ['tabular-nums'] },
  row: { paddingVertical: space(3), borderBottomWidth: 1, borderBottomColor: colors.border, gap: space(3) },
  thumb: { width: 56, height: 42, borderRadius: 6, backgroundColor: colors.bgDeep },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: colors.bgDeep },
  value: { fontSize: 17, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
});
