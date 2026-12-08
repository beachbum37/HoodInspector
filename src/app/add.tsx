// Add or edit a vehicle. Only a name is needed; the VIN can fill in year/make/model.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView } from 'react-native';

import { Body, Button, Card, Field, Row, SectionTitle } from '@/components/ui';
import { emptyVehicle, useStore } from '@/lib/store';
import { colors, space } from '@/lib/theme';
import type { Vehicle } from '@/lib/types';
import { guessFromVin } from '@/lib/priority/profile';
import { decodeVin, isValidVin, normalizeVin } from '@/lib/vin';

export default function AddVehicle() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { getVehicle, upsertVehicle } = useStore();
  const existing = id ? getVehicle(id) : undefined;
  const [v, setV] = useState<Vehicle>(() => existing ?? emptyVehicle());
  const [decoding, setDecoding] = useState(false);
  const [vinNote, setVinNote] = useState<string | undefined>();

  const set = (patch: Partial<Vehicle>) => setV((cur) => ({ ...cur, ...patch }));
  const vin = normalizeVin(v.vin);
  const vinOk = isValidVin(vin);
  const canSave = !!(v.nickname.trim() || v.make.trim() || v.model.trim());

  const fillFromVin = async () => {
    setDecoding(true);
    setVinNote(undefined);
    const d = await decodeVin(vin);
    setDecoding(false);
    if (d) set({ year: d.year, make: d.make, model: d.model, vin, vinGuess: guessFromVin(d.facts), ...(d.engine ? { engine: d.engine } : {}) });
    else setVinNote('We couldn’t look up this VIN. You can type the details instead.');
  };

  const save = async () => {
    await upsertVehicle({ ...v, vin: v.vin ? vin : '' });
    if (existing) router.back();
    else router.replace(`/vehicle/${v.id}/reading`);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3) }}>
      <Stack.Screen options={{ title: existing ? 'Vehicle details' : 'Add a vehicle' }} />
      <Card>
        <SectionTitle>Your vehicle</SectionTitle>
        <Field label="Nickname" placeholder="e.g. Blue Civic" value={v.nickname} onChangeText={(nickname) => set({ nickname })} />
        <Row>
          <Field label="Year" placeholder="2019" keyboardType="number-pad" maxLength={4} value={v.year} onChangeText={(year) => set({ year })} />
          <Field label="Make" placeholder="Honda" value={v.make} onChangeText={(make) => set({ make })} />
        </Row>
        <Field label="Model" placeholder="Civic" value={v.model} onChangeText={(model) => set({ model })} />
        <Field label="Engine (optional)" placeholder="e.g. Gas 2.0L or Diesel" value={v.engine ?? ''} onChangeText={(engine) => set({ engine })} hint="We’ll ask if your maintenance depends on it." />
      </Card>

      <Card>
        <SectionTitle>VIN (optional)</SectionTitle>
        <Field
          label="VIN"
          placeholder="17 characters"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
          value={v.vin}
          onChangeText={(t) => set({ vin: t })}
          hint={v.vin && !vinOk ? 'That doesn’t look like a valid VIN yet.' : 'On your registration, insurance card, or the driver-side windshield.'}
        />
        {decoding ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Button title="Fill year/make/model from VIN" variant="secondary" disabled={!vinOk} onPress={fillFromVin} />
        )}
        {vinNote ? <Body muted style={{ marginTop: space(2), fontSize: 13 }}>{vinNote}</Body> : null}
      </Card>

      <Button title={existing ? 'Save' : 'Save and log mileage'} onPress={save} disabled={!canSave} />
      {!canSave && <Body muted style={{ textAlign: 'center', fontSize: 13 }}>Add a nickname or the make and model.</Body>}
    </ScrollView>
  );
}
