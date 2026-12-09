import { Link, router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ClarifyCard } from '@/components/ClarifyCard';
import { ChecklistRow, NextServiceBox } from '@/components/Planner';
import { StatusBadge } from '@/components/StatusBadge';
import { Body, Button, Card, Logo, Title } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { reminderDate } from '@/lib/maintenance';
import { maintenancePlan } from '@/lib/plan';
import { DrivingCard } from '@/components/DrivingCard';
import { formatMiles, latestReading, vehicleName } from '@/lib/mileage';
import { useStore } from '@/lib/store';
import type { Vehicle } from '@/lib/types';
import { colors, fonts, radius, space } from '@/lib/theme';
import { isUrgent, openRecalls } from '@/lib/recalls';
import { useRecalls } from '@/lib/useRecalls';
import { useScheduleLookup } from '@/lib/useScheduleLookup';

/** One vehicle's plan: the next required service boxed, then the next two on the checklist. */
function VehiclePlan({ v }: { v: Vehicle }) {
  const { settings } = useStore();
  const { looking } = useScheduleLookup(v.id);
  useRecalls(v.id);
  const recalls = openRecalls(v);
  const last = latestReading(v);
  const plan = last ? maintenancePlan(v) : undefined;
  const list = plan?.checklist ?? [];
  const top = plan?.top;
  const then = list.filter((u) => u !== top && u.status !== 'unknown').slice(0, 2);
  const open = () => router.push(last ? `/vehicle/${v.id}/planner` : `/vehicle/${v.id}/reading`);

  return (
    <View style={{ marginBottom: space(6) }}>
      <Pressable accessibilityRole="button" onPress={open} style={styles.vehicleHead}>
        <View style={{ flex: 1, gap: space(1) }}>
          <Text style={styles.name}>{vehicleName(v)}</Text>
          <Body muted style={{ fontSize: 14 }}>{last ? `${formatMiles(last.value, last.unit)} · ${formatDate(last.date)}` : 'No mileage yet'}</Body>
        </View>
        <StatusBadge vehicle={v} reminderMonths={settings.reminderMonths} />
      </Pressable>

      {recalls.length > 0 && (
        <Pressable accessibilityRole="button" onPress={() => router.push(`/vehicle/${v.id}/planner`)} style={[styles.recall, recalls.some(isUrgent) ? { backgroundColor: colors.alertSoft, borderColor: colors.alert } : null]}>
          <Text style={{ color: recalls.some(isUrgent) ? colors.alert : colors.warn, fontWeight: '700', fontSize: 15, flex: 1 }}>
            {recalls.length} recall{recalls.length === 1 ? '' : 's'} listed for this model · check your VIN
          </Text>
          <Text style={{ color: recalls.some(isUrgent) ? colors.alert : colors.warn, fontSize: 18 }}>›</Text>
        </Pressable>
      )}

      {!last ? (
        <Card style={{ gap: space(3) }}>
          <Body>Snap your odometer to build this vehicle’s maintenance plan.</Body>
          <Button title="Log mileage" onPress={open} />
        </Card>
      ) : !top ? (
        <Card style={{ alignItems: 'center', paddingVertical: space(6) }}><ActivityIndicator color={colors.primary} /></Card>
      ) : (
        <>
          <ClarifyCard v={v} looking={looking} />
          <Pressable accessibilityRole="button" onPress={open}>
            <NextServiceBox u={top} unit={last.unit} remindOn={settings.maintenanceReminders ? reminderDate(v, top) : undefined} compact />
          </Pressable>
          {then.length > 0 && (
            <Card style={{ paddingVertical: space(1) }}>
              {then.map((u, i) => <ChecklistRow key={u.item.key} u={u} unit={last.unit} onDone={open} last={i === then.length - 1} />)}
            </Card>
          )}
          <View style={{ flexDirection: 'row', gap: space(3) }}>
            <Button title="Open planner" onPress={open} style={{ flex: 1 }} />
            <Button title="Log mileage" variant="secondary" onPress={() => router.push(`/vehicle/${v.id}/reading`)} style={{ flex: 1 }} />
          </View>
        </>
      )}
    </View>
  );
}

export default function Home() {
  const { vehicles } = useStore();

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
        <Body muted style={{ marginBottom: space(5) }}>Only the maintenance your car requires, timed to how much you drive.</Body>

        {vehicles.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: space(8), gap: space(3) }}>
            <Logo size={64} />
            <Text style={styles.name}>Your maintenance plan starts here</Text>
            <Body muted style={{ textAlign: 'center' }}>Add your vehicle and snap the odometer. We list the required services coming up, in order, and remind you before each one is due.</Body>
          </Card>
        ) : (
          <>
            <DrivingCard />
            {vehicles.map((v) => <VehiclePlan key={v.id} v={v} />)}
          </>
        )}

        <Button title="+ Add a vehicle" variant={vehicles.length ? 'secondary' : 'primary'} onPress={() => router.push('/add')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(2) },
  vehicleHead: { flexDirection: 'row', alignItems: 'center', gap: space(3), marginBottom: space(3) },
  name: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '700', color: colors.ink },
  recall: { flexDirection: 'row', alignItems: 'center', gap: space(2), backgroundColor: colors.warnSoft, borderColor: colors.warn, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space(4), paddingVertical: space(3), marginBottom: space(3) },
});
