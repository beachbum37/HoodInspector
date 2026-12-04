// One job: get today's odometer reading.
//   snap -> number found?  yes -> confirm (one tap, or pick another number / fix it) -> saved
//                          no  -> retake (or type it)
// Typing is always available, and every reading can be corrected before it's saved.

import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge, Body, Button, Card, DateField, Field, Logo, SectionTitle, Segmented } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { annualEstimate, conflictsWith, formatMiles, latestReading, todayISO, vehicleName } from '@/lib/mileage';
import { ensurePermission } from '@/lib/reminders';
import { captureOdometer, type OdometerScan } from '@/lib/scan';
import { deleteFile } from '@/lib/storage';
import { newId, useStore } from '@/lib/store';
import { colors, fonts, radius, space } from '@/lib/theme';
import type { Reading, Unit } from '@/lib/types';

type Step = 'intro' | 'reading' | 'retake' | 'confirm' | 'added';

const UNITS: { value: Unit; label: string }[] = [{ value: 'mi', label: 'Miles' }, { value: 'km', label: 'Kilometers' }];

export default function LogReading() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getVehicle, addReading } = useStore();
  const vehicle = getVehicle(id);
  const last = vehicle ? latestReading(vehicle) : undefined;

  const [step, setStep] = useState<Step>('intro');
  const [scan, setScan] = useState<OdometerScan | null>(null);
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState<Unit>(last?.unit ?? 'mi');
  const [date, setDate] = useState(todayISO());
  const [saved, setSaved] = useState<Reading | null>(null);
  const [showText, setShowText] = useState(false);
  const askedNotifications = useRef(false);

  if (!vehicle) return <Body muted style={{ padding: space(4) }}>This vehicle was removed.</Body>;

  const discardScan = () => {
    if (scan) deleteFile(scan.photoUri);
    setScan(null);
  };

  const capture = async (source: 'camera' | 'library') => {
    const prev = step;
    discardScan();
    setStep('reading');
    const s = await captureOdometer(source, last?.value);
    if (!s) {
      setStep(prev === 'reading' ? 'intro' : prev); // cancelled
      return;
    }
    setScan(s);
    setShowText(false);
    if (s.takenOn) setDate(s.takenOn);
    if (!s.best) {
      setStep('retake');
      return;
    }
    setValue(String(s.best.value));
    if (s.best.unit) setUnit(s.best.unit);
    setStep('confirm');
  };

  const typeInstead = () => {
    discardScan();
    setValue('');
    setDate(todayISO());
    setStep('confirm');
  };

  const num = Number(value.replace(/[^0-9]/g, ''));
  const valid = value.trim() !== '' && Number.isFinite(num) && num > 0 && num < 10_000_000;
  const conflict = valid ? conflictsWith(vehicle, num, unit, date) : undefined;
  const future = date > todayISO();

  const save = async () => {
    const r: Reading = {
      id: scan?.id ?? newId(),
      value: num,
      unit,
      date,
      source: scan ? 'photo' : 'manual',
      photoUri: scan?.photoUri,
      ocrText: scan?.ocrText,
      ocrEngine: scan?.ocrEngine,
      createdAt: new Date().toISOString(),
    };
    await addReading(vehicle.id, r);
    setScan(null); // now owned by the saved reading
    setSaved(r);
    setStep('added');
    if (!askedNotifications.current) {
      askedNotifications.current = true;
      await ensurePermission(); // asked in context: we now have a reading to follow up on
    }
  };

  const updated = getVehicle(vehicle.id) ?? vehicle;
  const est = annualEstimate(updated);

  return (
    <ScrollView contentContainerStyle={{ padding: space(4), gap: space(3) }}>
      <Stack.Screen options={{ title: vehicleName(vehicle) }} />

      {step === 'intro' && (
        <>
          <Card style={{ alignItems: 'center', gap: space(3) }}>
            <Logo size={56} />
            <SectionTitle>Snap your odometer</SectionTitle>
            <Body muted style={{ textAlign: 'center' }}>
              Turn the car on so the dashboard lights up, then photograph the mileage. We read it on your phone; the photo stays here.
            </Body>
            {last ? <Body muted style={{ fontSize: 13 }}>Last reading: {formatMiles(last.value, last.unit)} on {formatDate(last.date)}</Body> : null}
          </Card>
          <Button title="Take a photo" onPress={() => capture('camera')} />
          <Button title="Choose from photos" variant="secondary" onPress={() => capture('library')} />
          <Button title="Type the mileage instead" variant="ghost" onPress={typeInstead} />
        </>
      )}

      {step === 'reading' && (
        <View style={{ padding: space(10), alignItems: 'center', gap: space(3) }}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Body muted>Reading your odometer…</Body>
        </View>
      )}

      {step === 'retake' && scan && (
        <>
          <Card style={{ gap: space(3), backgroundColor: colors.warnSoft }}>
            <SectionTitle>We couldn’t find the mileage</SectionTitle>
            <Image source={{ uri: scan.photoUri }} style={styles.photo} contentFit="contain" />
            <Body>Let’s try once more:</Body>
            <Body muted>• Turn the ignition on so the display is lit{'\n'}• Get close: fill the frame with the odometer{'\n'}• Tilt slightly to avoid glare on the glass</Body>
          </Card>
          <Button title="Retake photo" onPress={() => capture('camera')} />
          <Button title="Choose a different photo" variant="secondary" onPress={() => capture('library')} />
          <Button title="Type the mileage instead" variant="ghost" onPress={typeInstead} />
        </>
      )}

      {step === 'confirm' && (
        <>
          {scan ? (
            <Card style={{ gap: space(3) }}>
              <SectionTitle right={<Badge tone="ok" text="Read from photo" />}>Is this right?</SectionTitle>
              <Image source={{ uri: scan.photoUri }} style={styles.photo} contentFit="contain" />
              {scan.others.length > 0 && (
                <View style={{ gap: space(2) }}>
                  <Body muted style={{ fontSize: 13 }}>Not it? Tap the right number:</Body>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
                    {[scan.best!, ...scan.others].map((c) => {
                      const on = String(c.value) === value.replace(/[^0-9]/g, '');
                      return (
                        <Pressable key={c.value} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => { setValue(String(c.value)); if (c.unit) setUnit(c.unit); }} style={[styles.chip, on && styles.chipOn]}>
                          <Text style={{ color: on ? colors.onPrimary : colors.ink, fontSize: 15, fontVariant: ['tabular-nums'] }}>{c.value.toLocaleString('en-US')}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </Card>
          ) : (
            <Card>
              <SectionTitle right={<Badge tone="muted" text="Typed" />}>Enter your mileage</SectionTitle>
              <Body muted style={{ fontSize: 13 }}>A photo makes a stronger record, but typing works too.</Body>
            </Card>
          )}

          <Card>
            <Field label="Odometer" keyboardType="number-pad" placeholder="e.g. 48213" value={value} onChangeText={setValue} style={styles.bigInput} />
            <Segmented label="Unit" options={UNITS} value={unit} onChange={setUnit} />
            <DateField label="Date" value={date} onChange={setDate} hint={scan?.takenOn ? 'Taken from the photo.' : undefined} />
            {conflict && (
              <Body style={{ color: colors.alert, fontSize: 13 }}>
                That’s lower than your {formatDate(conflict.date)} reading ({formatMiles(conflict.value, conflict.unit)}). Odometers don’t go backwards; please double-check.
              </Body>
            )}
            {future && <Body style={{ color: colors.alert, fontSize: 13 }}>That date is in the future.</Body>}
          </Card>

          <Button title="Save reading" onPress={save} disabled={!valid || future} />
          {scan ? <Button title="Retake photo" variant="secondary" onPress={() => capture('camera')} /> : <Button title="Take a photo instead" variant="secondary" onPress={() => capture('camera')} />}
          {scan?.ocrText ? (
            <>
              <Button title={showText ? 'Hide text we read' : 'Text we read'} variant="ghost" onPress={() => setShowText((s) => !s)} />
              {showText && <Card><Text style={{ fontFamily: 'Courier', color: colors.inkMuted, fontSize: 12 }}>{scan.ocrText}</Text></Card>}
            </>
          ) : null}
        </>
      )}

      {step === 'added' && saved && (
        <>
          <Card style={{ gap: space(2), backgroundColor: colors.okSoft }}>
            <Text style={{ fontSize: 34, color: colors.ok }}>✓</Text>
            <SectionTitle>Reading saved</SectionTitle>
            <Text style={styles.bigNumber}>{formatMiles(saved.value, saved.unit)}</Text>
            <Body muted>{formatDate(saved.date)} · {saved.source === 'photo' ? 'from photo' : 'typed'}</Body>
          </Card>
          <Card style={{ gap: space(1), backgroundColor: colors.accentBox, borderColor: colors.primarySoft }}>
            {'perYear' in est ? (
              <Body>You drive about <Text style={{ fontWeight: '700' }}>{formatMiles(est.perYear, est.unit)}</Text> a year, based on {est.days} days of readings.</Body>
            ) : est.needs === 'second' ? (
              <Body>We’ll remind you to take a second reading in about a month. Two readings let us estimate how much you drive each year.</Body>
            ) : (
              <Body>Readings need to be at least 30 days apart to estimate yearly miles. {est.daysToGo} more day{est.daysToGo === 1 ? '' : 's'} to go.</Body>
            )}
          </Card>
          <Button title="Done" onPress={() => router.replace(`/vehicle/${vehicle.id}`)} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: colors.bgDeep },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: space(3.5), paddingVertical: space(2) },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  bigInput: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'], borderRadius: radius.sm },
  bigNumber: { fontFamily: fonts.serif, fontSize: 34, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
});
