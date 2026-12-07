import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { NextServiceBox } from '@/components/Planner';
import { StatusBadge } from '@/components/StatusBadge';
import { TiresCard } from '@/components/TiresCard';
import { Badge, Body, Button, Card, SectionTitle } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { exportRecord } from '@/lib/exportRecord';
import { requiredChecklist } from '@/lib/maintenance';
import { annualEstimate, formatMiles, latestReading, sortedReadings, vehicleName } from '@/lib/mileage';
import { NMVTIS_PAGE } from '@/lib/record';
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
  const [exporting, setExporting] = useState(false);
  const { looking } = useScheduleLookup(id);
  const v = getVehicle(id);

  if (!v) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const last = latestReading(v);
  const est = annualEstimate(v);
  const readings = sortedReadings(v).reverse();
  const due = nextReadingDue(v, settings.reminderMonths);
  const next = last ? requiredChecklist(v).find((u) => u.status !== 'unknown') : undefined;

  const confirmDeleteReading = (r: Reading) =>
    Alert.alert('Delete this reading?', `${formatMiles(r.value, r.unit)} on ${formatDate(r.date)}${r.photoUri ? ' and its photo' : ''} will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => removeReading(v.id, r.id) },
    ]);

  const exportPdf = async () => {
    setExporting(true);
    try {
      await exportRecord(v);
    } catch {
      Alert.alert('Couldn’t create the PDF', 'Please try again.');
    } finally {
      setExporting(false);
    }
  };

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

      {next && last ? <NextServiceBox u={next} unit={last.unit} compact /> : looking ? <ActivityIndicator color={colors.primary} style={{ marginBottom: space(4) }} /> : null}
      <Button title="Open maintenance planner" variant="secondary" onPress={() => router.push(`/vehicle/${v.id}/planner`)} style={{ marginBottom: space(4) }} />

      {readings.length > 0 && (
        <Card>
          <SectionTitle>History</SectionTitle>
          {readings.map((r) => (
            <ReadingRow key={r.id} r={r} open={openId === r.id} onPress={() => setOpenId(openId === r.id ? undefined : r.id)} onLongPress={() => confirmDeleteReading(r)} />
          ))}
          <Body muted style={{ fontSize: 12, marginTop: space(2) }}>Tap a reading to see its photo. Press and hold to delete it.</Body>
        </Card>
      )}

      <TiresCard v={v} />

      <Card style={{ gap: space(3) }}>
        <SectionTitle>Your vehicle record</SectionTitle>
        <Body muted style={{ fontSize: 13 }}>A PDF you keep: every reading with its odometer photo, the services you’ve marked done, tires and recall repairs. Hand it to a buyer when you sell.</Body>
        {exporting ? <ActivityIndicator color={colors.primary} /> : <Button title="Export vehicle record (PDF)" onPress={exportPdf} disabled={readings.length === 0} />}
        {readings.length > 0 && <Button title="Share as text" variant="ghost" onPress={() => Share.share({ message: summary(v) })} />}
      </Card>

      <Card style={{ gap: space(2) }}>
        <SectionTitle>Title history</SectionTitle>
        <Body muted style={{ fontSize: 13 }}>Your record covers the time you’ve owned it. For title brands, salvage and odometer records from before, use a government-approved NMVTIS provider (usually a few dollars per report). Useful when buying a used car.</Body>
        <Button title="Check title history" variant="secondary" onPress={() => Linking.openURL(NMVTIS_PAGE)} />
      </Card>

      <View style={{ gap: space(3) }}>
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
