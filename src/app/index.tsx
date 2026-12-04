import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StatusBadge } from '@/components/StatusBadge';
import { Body, Button, Card, Logo, Title } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { roughTime, upcomingMaintenance } from '@/lib/maintenance';
import { formatMiles, latestReading, vehicleName } from '@/lib/mileage';
import { useStore } from '@/lib/store';
import type { Vehicle } from '@/lib/types';
import { colors, space } from '@/lib/theme';

function VehicleRow({ v, reminderMonths }: { v: Vehicle; reminderMonths: number }) {
  const last = latestReading(v);
  const cover = [...v.readings].reverse().find((r) => r.photoUri)?.photoUri;
  const next = v.schedule && last ? upcomingMaintenance(v, v.schedule)[0] : undefined;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/vehicle/${v.id}`)}>
      <Card>
        <View style={{ flexDirection: 'row', gap: space(3) }}>
          {cover ? <Image source={{ uri: cover }} style={styles.thumb} contentFit="cover" /> : <View style={[styles.thumb, styles.thumbEmpty]}><Logo size={28} /></View>}
          <View style={{ flex: 1, gap: space(1) }}>
            <Text style={styles.name}>{vehicleName(v)}</Text>
            <Body muted>{last ? `${formatMiles(last.value, last.unit)} · ${formatDate(last.date)}` : 'No readings yet'}</Body>
            {next && next.daysToGo !== undefined ? (
              <Body muted style={{ fontSize: 13 }}>Next: {next.item.name.toLowerCase()} {next.daysToGo <= 0 ? 'is due' : `in ${roughTime(next.daysToGo)}`}</Body>
            ) : null}
            <View style={{ flexDirection: 'row', marginTop: space(1) }}><StatusBadge vehicle={v} reminderMonths={reminderMonths} /></View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

export default function Home() {
  const { vehicles, settings } = useStore();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }}>
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
            <Logo />
            <Title>Hood Inspector</Title>
          </View>
          <Link href="/settings" asChild>
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12}>
              <Text style={{ fontSize: 22, color: colors.primaryText }}>⚙︎</Text>
            </Pressable>
          </Link>
        </View>
        <Body muted style={{ marginBottom: space(5) }}>A dated record of your mileage, one odometer photo at a time.</Body>

        {vehicles.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: space(8), gap: space(3) }}>
            <Logo size={64} />
            <Text style={styles.name}>No vehicles yet</Text>
            <Body muted style={{ textAlign: 'center' }}>Add your car, then snap the odometer. We read the mileage, date it, and remind you when it’s time for the next one.</Body>
          </Card>
        ) : (
          vehicles.map((v) => <VehicleRow key={v.id} v={v} reminderMonths={settings.reminderMonths} />)
        )}

        <Button title="+ Add a vehicle" onPress={() => router.push('/add')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(2) },
  thumb: { width: 92, height: 58, borderRadius: 8, backgroundColor: colors.bgDeep },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 18, fontWeight: '700', color: colors.ink },
});
