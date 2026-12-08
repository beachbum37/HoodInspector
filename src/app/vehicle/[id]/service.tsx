// Log when a service was last done, before today. Either the date or the odometer reading is
// enough; the other is worked out from the mileage history and marked as an estimate.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { Body, Button, DateField, Field } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { maintenancePlan } from '@/lib/plan';
import { formatMiles, latestReading, todayISO } from '@/lib/mileage';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/lib/theme';
import { dateAt, milesOn } from '@/lib/tires';
import type { ServiceDone } from '@/lib/types';

const digits = (s: string) => s.replace(/[^\d]/g, '');

export default function ServiceDoneEarlier() {
  const { id, key } = useLocalSearchParams<{ id: string; key: string }>();
  const { getVehicle, upsertVehicle } = useStore();
  const v = getVehicle(id);
  const done = v?.serviced?.[key];
  const [date, setDate] = useState<string | undefined>(done?.estimated === 'date' ? undefined : done?.date);
  const [miles, setMiles] = useState(done && done.estimated !== 'miles' ? String(done.miles) : '');
  if (!v) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const unit = latestReading(v)?.unit ?? 'mi';
  const name = maintenancePlan(v).checklist.find((u) => u.item.key === key)?.item.name ?? v.schedule?.items.find((i) => i.key === key)?.name ?? 'This service';
  const milesNum = miles ? Number(digits(miles)) : undefined;
  const future = !!date && date > todayISO();
  const guessMiles = date && milesNum === undefined ? milesOn(v, date, unit) : undefined;
  const guessDate = milesNum !== undefined && !date ? dateAt(v, milesNum, unit) : undefined;
  const record: ServiceDone | undefined = future ? undefined
    : date && milesNum !== undefined ? { miles: milesNum, date }
    : date && guessMiles !== undefined ? { miles: Math.max(0, guessMiles), date, estimated: 'miles' }
    : milesNum !== undefined && guessDate ? { miles: milesNum, date: guessDate, estimated: 'date' }
    : undefined;
  const needBoth = !record && !future && (!!date || milesNum !== undefined);

  const save = async () => {
    if (!record) return;
    await upsertVehicle({ ...v, serviced: { ...v.serviced, [key]: record } });
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Done earlier' }} />
      <Text style={{ fontFamily: fonts.serif, fontSize: 24, fontWeight: '700', color: colors.ink, marginBottom: space(2) }}>When was {name.toLowerCase()} last done?</Text>
      <Body muted style={{ marginBottom: space(4) }}>A receipt, a sticker or the service history in your records is enough. Either one works.</Body>
      <DateField label="Approximate date" value={date} onChange={setDate} hint={future ? 'That date is in the future.' : undefined} />
      <Text style={{ textAlign: 'center', color: colors.inkMuted, fontSize: 18, marginVertical: space(2) }}>or</Text>
      <Field label={`Odometer reading then (${unit})`} value={miles} onChangeText={(t) => setMiles(digits(t))} keyboardType="number-pad" placeholder="e.g. 18,500" />
      {guessMiles !== undefined || guessDate ? (
        <Body muted style={{ fontSize: 13, marginBottom: space(3) }}>
          From your mileage history, that’s about {guessMiles !== undefined ? formatMiles(Math.max(0, guessMiles), unit) : formatDate(guessDate)}.
        </Body>
      ) : null}
      {needBoth ? <Body style={{ fontSize: 13, color: colors.warn, marginBottom: space(3) }}>Your mileage history doesn’t reach back that far. Enter both the date and the reading.</Body> : null}
      <Button title="Save" onPress={save} disabled={!record} />
    </ScrollView>
  );
}
