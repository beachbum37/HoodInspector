import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, Text, View } from 'react-native';

import { Badge, Body, Button, Card, SectionTitle } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { todayISO } from '@/lib/mileage';
import { isUrgent, NHTSA_RECALLS_PAGE, openRecalls, recallStatus, type RecallStatus } from '@/lib/recalls';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/lib/theme';
import type { Recall, Vehicle } from '@/lib/types';

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function RecallRow({ r, status, onSet, last }: { r: Recall; status: RecallStatus; onSet: (kind: 'repaired' | 'cleared' | 'open') => void; last: boolean }) {
  const [open, setOpen] = useState(false);
  const done = status.kind !== 'open';
  return (
    <Pressable accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={{ paddingVertical: space(3), gap: space(2), borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, opacity: done ? 0.6 : 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space(2) }}>
        <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: colors.ink }}>{sentence(r.component)}</Text>
        {status.kind === 'repaired' ? <Badge tone="ok" text="Repaired" /> : status.kind === 'cleared' ? <Badge tone="muted" text="Not open" /> : r.parkIt ? <Badge tone="alert" text="Don’t drive" /> : r.parkOutside ? <Badge tone="alert" text="Park outside" /> : null}
      </View>
      <Body muted style={{ fontSize: 13 }}>
        {r.campaign}{r.reported ? ` · ${formatDate(r.reported)}` : ''}{status.kind === 'repaired' ? ` · repaired ${formatDate(status.on)}` : status.kind === 'cleared' ? ` · VIN checked ${formatDate(status.on)}` : ''}
      </Body>
      <Text numberOfLines={open ? undefined : 2} style={{ color: colors.ink, fontSize: 14, lineHeight: 20 }}>{r.consequence || r.summary}</Text>
      {open ? (
        <>
          {r.consequence ? <Body muted style={{ fontSize: 13 }}>{r.summary}</Body> : null}
          {r.remedy ? <Body style={{ fontSize: 13 }}><Text style={{ fontWeight: '700' }}>Fix: </Text>{r.remedy}</Body> : null}
          {done ? (
            <Button variant="secondary" title="Mark as still open" onPress={() => onSet('open')} />
          ) : (
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              <Button variant="secondary" title="Repaired" onPress={() => onSet('repaired')} style={{ flex: 1 }} />
              <Button variant="secondary" title="Not open for my VIN" onPress={() => onSet('cleared')} style={{ flex: 1 }} />
            </View>
          )}
        </>
      ) : null}
    </Pressable>
  );
}

/**
 * NHTSA safety recalls for the vehicle's year/make/model. NHTSA lists them per model, not per
 * VIN, so the owner checks their VIN on nhtsa.gov and records what applies: repaired, or not open.
 */
export function RecallsCard({ v, checking, failed }: { v: Vehicle; checking: boolean; failed: boolean }) {
  const { upsertVehicle } = useStore();
  const [showAll, setShowAll] = useState(false);
  if (!(v.year && v.make && v.model)) return null;
  const list = v.recalls;
  if (!list) {
    return checking ? (
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <ActivityIndicator color={colors.primary} />
        <Body muted>Checking safety recalls…</Body>
      </Card>
    ) : failed ? (
      <Card><Body muted style={{ fontSize: 13 }}>Couldn’t reach NHTSA to check safety recalls. We’ll try again next time.</Body></Card>
    ) : null;
  }

  if (list.items.length === 0) {
    const check = list.nameCheck;
    const unknown = check?.known === false;
    const useSuggestion = () => check?.suggestion && upsertVehicle({ ...v, model: check.suggestion });
    return (
      <Card style={{ gap: space(2), ...(unknown ? { borderColor: colors.warn, backgroundColor: colors.warnSoft } : {}) }}>
        <SectionTitle right={<Badge tone={unknown ? 'warn' : 'muted'} text={unknown ? 'Name not found' : 'None found'} />}>Safety recalls</SectionTitle>
        {unknown ? (
          <Body style={{ fontSize: 14 }}>
            NHTSA doesn’t list a “{v.model.trim()}” for {v.year} {v.make}, so we couldn’t check recalls.{check?.suggestion ? ` Did you mean “${check.suggestion}”?` : ' Check the model name, or search your VIN.'}
          </Body>
        ) : (
          <Body muted style={{ fontSize: 13 }}>
            NHTSA lists no recalls under the name “{list.forVehicle}”. Its lists sometimes use a longer name (like “Sprinter 2500”), so search your VIN to be sure. Checked {formatDate(list.fetchedAt.slice(0, 10))}.
          </Body>
        )}
        {unknown && check?.suggestion ? <Button title={`Use “${check.suggestion}”`} onPress={useSuggestion} /> : null}
        <Button variant={unknown && check?.suggestion ? 'secondary' : 'ghost'} title="Search my VIN at NHTSA" onPress={() => Linking.openURL(NHTSA_RECALLS_PAGE)} />
      </Card>
    );
  }

  const open = openRecalls(v);
  const closed = list.items.filter((r) => !open.includes(r));
  const urgent = open.some(isUrgent);
  const tone = urgent ? colors.alert : open.length ? colors.warn : colors.inkMuted;

  const set = (r: Recall, kind: 'repaired' | 'cleared' | 'open') => {
    const { [r.campaign]: _f, ...fixed } = v.recallsFixed ?? {};
    const { [r.campaign]: _c, ...cleared } = v.recallsCleared ?? {};
    const today = todayISO();
    upsertVehicle({
      ...v,
      recallsFixed: kind === 'repaired' ? { ...fixed, [r.campaign]: today } : fixed,
      recallsCleared: kind === 'cleared' ? { ...cleared, [r.campaign]: today } : cleared,
    });
  };
  const noneOpen = () =>
    Alert.alert('None open for your VIN?', `Only if NHTSA’s VIN search shows no open recalls. We’ll record today’s check for these ${open.length} and still flag any new recall.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'None open', onPress: () => {
        const today = todayISO();
        upsertVehicle({ ...v, recallsCleared: { ...v.recallsCleared, ...Object.fromEntries(open.map((r) => [r.campaign, today])) } });
      } },
    ]);

  const shown = showAll ? [...open, ...closed] : open;
  return (
    <Card style={open.length ? { borderColor: tone, backgroundColor: urgent ? colors.alertSoft : colors.warnSoft } : undefined}>
      <Text style={{ color: tone, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>SAFETY RECALLS · FREE TO FIX</Text>
      <Text style={{ fontFamily: fonts.serif, fontSize: 20, fontWeight: '700', color: colors.ink, marginTop: space(1) }}>
        {open.length ? `${open.length} recall${open.length === 1 ? '' : 's'} listed for this model` : 'No open recalls for your VIN'}
      </Text>
      {open.length ? (
        <Body muted style={{ fontSize: 13, marginTop: space(1) }}>
          NHTSA lists recalls for every {list.forVehicle}, so most may not apply to yours or may already be fixed. Search your VIN{v.vin ? ` (${v.vin})` : ''} on NHTSA’s site to see which are open; a dealer fixes those for free.
        </Body>
      ) : (
        <Body muted style={{ fontSize: 13, marginTop: space(1) }}>All {list.items.length} listed recalls are marked repaired or not open. New recalls will show up here.</Body>
      )}
      {open.length ? (
        <View style={{ gap: space(2), marginTop: space(3) }}>
          <Button title="Search my VIN at NHTSA" onPress={() => Linking.openURL(NHTSA_RECALLS_PAGE)} />
          <Button variant="secondary" title="My VIN shows none open" onPress={noneOpen} />
        </View>
      ) : null}
      {shown.map((r, i) => <RecallRow key={r.campaign} r={r} status={recallStatus(v, r.campaign)} onSet={(k) => set(r, k)} last={i === shown.length - 1} />)}
      {closed.length > 0 && (
        <Button variant="ghost" title={showAll ? 'Hide closed recalls' : `Show ${closed.length} closed recall${closed.length === 1 ? '' : 's'}`} onPress={() => setShowAll((s) => !s)} />
      )}
      {open.length > 0 && <Body muted style={{ fontSize: 12 }}>Tap a recall for details, or to mark it repaired or not open.</Body>}
    </Card>
  );
}
