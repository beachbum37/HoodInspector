// Add (or edit) a tire purchase in three short steps: when, which tires, optional details.
// Either the date or the odometer reading is enough; the other is worked out from the mileage history.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';

import { Body, Button, DateField, Field, ProgressBar, Segmented } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { formatMiles, latestReading, todayISO } from '@/lib/mileage';
import { newId, useStore } from '@/lib/store';
import { colors, fonts, space } from '@/lib/theme';
import { dateAt, milesOn, WHICH_LABEL } from '@/lib/tires';
import type { TireSet } from '@/lib/types';

const WHICH = (Object.keys(WHICH_LABEL) as TireSet['which'][]).map((value) => ({ value, label: WHICH_LABEL[value] }));
const digits = (s: string) => s.replace(/[^\d]/g, '');

export default function AddTires() {
  const { id, tireId } = useLocalSearchParams<{ id: string; tireId?: string }>();
  const { getVehicle, upsertVehicle } = useStore();
  const v = getVehicle(id);
  const editing = v?.tires?.find((t) => t.id === tireId);
  const unit = editing?.unit ?? (v ? latestReading(v)?.unit : undefined) ?? 'mi';

  const [step, setStep] = useState(0);
  const [date, setDate] = useState<string | undefined>(editing?.date);
  const [miles, setMiles] = useState(editing?.miles !== undefined ? String(editing.miles) : '');
  const [which, setWhich] = useState<TireSet['which']>(editing?.which ?? 'all');
  const [brand, setBrand] = useState(editing?.brand ?? '');
  const [warranty, setWarranty] = useState(editing?.treadWarrantyMiles ? String(editing.treadWarrantyMiles) : '');

  if (!v) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const milesNum = miles ? Number(digits(miles)) : undefined;
  const future = !!date && date > todayISO();
  const canNext = (!!date || !!milesNum) && !future;
  // Preview the value we'll work out, so the owner can sanity-check it.
  const guess = date && !milesNum ? milesOn(v, date, unit) : milesNum && !date ? dateAt(v, milesNum, unit) : undefined;

  const save = async () => {
    const set: TireSet = {
      id: editing?.id ?? newId(),
      date: date || undefined,
      miles: milesNum,
      unit,
      which,
      brand: brand.trim() || undefined,
      treadWarrantyMiles: warranty ? Number(digits(warranty)) || undefined : undefined,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    };
    const others = (v.tires ?? []).filter((t) => t.id !== set.id);
    await upsertVehicle({ ...v, tires: [...others, set] });
    router.back();
  };

  const remove = () =>
    Alert.alert('Delete these tires?', 'This removes them from your record.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await upsertVehicle({ ...v, tires: (v.tires ?? []).filter((t) => t.id !== editing?.id) }); router.back(); } },
    ]);

  const question = (text: string) => <Text style={{ fontFamily: fonts.serif, fontSize: 24, fontWeight: '700', color: colors.ink, marginBottom: space(4) }}>{text}</Text>;

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: editing ? 'Edit tires' : 'Add tires' }} />
      <View style={{ marginBottom: space(6) }}><ProgressBar pct={((step + 1) / 3) * 100} /></View>

      {step === 0 && (
        <>
          {question('When did you get new tires?')}
          <DateField label="Approximate date" value={date} onChange={setDate} hint={future ? 'That date is in the future.' : undefined} />
          <Text style={{ textAlign: 'center', color: colors.inkMuted, fontSize: 18, marginVertical: space(2) }}>or</Text>
          <Field label={`Approximate odometer reading (${unit})`} value={miles} onChangeText={(t) => setMiles(digits(t))} keyboardType="number-pad" placeholder="e.g. 21,000" />
          {guess !== undefined ? (
            <Body muted style={{ fontSize: 13, marginBottom: space(3) }}>
              From your mileage history, that’s about {typeof guess === 'number' ? formatMiles(guess, unit) : formatDate(guess)}.
            </Body>
          ) : null}
          <Button title="Next" onPress={() => setStep(1)} disabled={!canNext} />
        </>
      )}

      {step === 1 && (
        <>
          {question('Which tires?')}
          <Segmented label="Replaced" options={WHICH} value={which} onChange={setWhich} />
          <View style={{ flexDirection: 'row', gap: space(3), marginTop: space(4) }}>
            <Button title="Back" variant="secondary" onPress={() => setStep(0)} style={{ flex: 1 }} />
            <Button title="Next" onPress={() => setStep(2)} style={{ flex: 1 }} />
          </View>
        </>
      )}

      {step === 2 && (
        <>
          {question('Anything else?')}
          <Body muted style={{ marginBottom: space(4) }}>Optional. The tread-life warranty is on the tire maker’s site or your receipt; we’ll track how much is left.</Body>
          <Field label="Brand and model" value={brand} onChangeText={setBrand} placeholder="e.g. Michelin Defender2" autoCapitalize="words" />
          <Field label={`Tread-life warranty (${unit})`} value={warranty} onChangeText={(t) => setWarranty(digits(t))} keyboardType="number-pad" placeholder="e.g. 60,000" />
          <View style={{ flexDirection: 'row', gap: space(3), marginTop: space(2) }}>
            <Button title="Back" variant="secondary" onPress={() => setStep(1)} style={{ flex: 1 }} />
            <Button title="Save" onPress={save} style={{ flex: 1 }} />
          </View>
        </>
      )}

      {editing ? <Button title="Delete these tires" variant="danger" onPress={remove} style={{ marginTop: space(6) }} /> : null}
    </ScrollView>
  );
}
