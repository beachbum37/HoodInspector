import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge, Body, Button, type Tone } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { roughTime, type DueStatus, type Upcoming } from '@/lib/maintenance';
import { formatMiles } from '@/lib/mileage';
import { colors, fonts, radius, space } from '@/lib/theme';
import type { Unit } from '@/lib/types';

export const STATUS: Record<DueStatus, [Tone, string]> = {
  now: ['alert', 'Due now'],
  soon: ['warn', 'Soon'],
  later: ['info', 'Later'],
  unknown: ['muted', 'Track it'],
};

const monthYear = (iso?: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '');

function everyLabel(u: Upcoming): string {
  const m = u.item.intervalMonths;
  if (!m) return 'Periodic';
  return m % 12 ? `Every ${m} months` : `Every ${m / 12} year${m === 12 ? '' : 's'}`;
}

const dollars = (n: number) => '$' + n.toLocaleString('en-US');
/** "Engine ($4,000–$15,000)": what skipping the service risks. */
export const riskText = (u: Upcoming) => (u.risk ? `${u.risk.component} (${dollars(u.risk.costLow)}–${dollars(u.risk.costHigh)})` : undefined);

/** Why the box picked this one, and what the plan assumed. */
function RiskDetails({ u }: { u: Upcoming }) {
  const r = u.risk;
  if (!r) return null;
  return (
    <View style={{ gap: space(1), marginTop: space(1) }}>
      <Body style={{ fontSize: 14 }}>Skipping it risks: <Text style={{ fontWeight: '700' }}>{riskText(u)}</Text></Body>
      <Body muted style={{ fontSize: 13 }}>{r.message}{r.source === 'owners' && r.oemSays ? ` Manufacturer: ${r.oemSays}.` : ''}</Body>
      {r.assumed === 'never' ? <Body style={{ fontSize: 13, color: colors.warn }}>No record of this service, so we assume it hasn’t been done since new. If it has, tap Mark done, then Done earlier.</Body> : null}
      {r.caveat ? <Body muted style={{ fontSize: 13 }}>{r.caveat}</Body> : null}
    </View>
  );
}

/** The single most important line of the app: the next required service, boxed. */
export function NextServiceBox({ u, unit, remindOn, onDone, compact }: { u: Upcoming; unit: Unit; remindOn?: string; onDone?: () => void; compact?: boolean }) {
  const [tone, label] = STATUS[u.status];
  const overdue = (u.milesToGo ?? 1) <= 0 || (u.daysToGo ?? 1) <= 0;
  return (
    <View style={[styles.box, compact && { padding: space(3) }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={styles.kicker}>{(u.risk?.score ?? 0) > 0 ? 'DO THIS NEXT' : 'NEXT REQUIRED SERVICE'}</Text>
        <Badge tone={tone} text={label} />
      </View>
      <Text style={[styles.name, compact && { fontSize: 20 }]}>{u.item.name}</Text>
      {u.dueAtMiles !== undefined && u.basis !== 'time' ? (
        <Text style={[styles.at, compact && { fontSize: 18 }]}>at {formatMiles(u.dueAtMiles, unit)}</Text>
      ) : u.dueDate ? (
        <Text style={[styles.at, compact && { fontSize: 18 }]}>by {formatDate(u.dueDate)}</Text>
      ) : (
        <Text style={[styles.at, compact && { fontSize: 18 }]}>{everyLabel(u)}</Text>
      )}
      {u.status === 'unknown' ? (
        <Body muted style={{ fontSize: 13 }}>Mark it done when it’s serviced and we’ll count from there.</Body>
      ) : overdue ? (
        <Body style={{ color: colors.alert, fontSize: 14 }}>
          {u.milesToGo !== undefined && u.milesToGo <= 0 ? `About ${formatMiles(-u.milesToGo, unit)} past due` : `Past due since ${formatDate(u.dueDate)}`}
        </Body>
      ) : (
        <Body style={{ fontSize: 14 }}>
          {u.milesToGo !== undefined && u.basis !== 'time' ? `${formatMiles(u.milesToGo, unit)} to go · ` : ''}
          {u.daysToGo !== undefined ? `${roughTime(u.daysToGo)} (${monthYear(u.dueDate)})` : ''}
        </Body>
      )}
      {compact && u.risk ? <Body muted style={{ fontSize: 13 }}>Skipping it risks: {riskText(u)}</Body> : null}
      {!compact ? <RiskDetails u={u} /> : null}
      {u.item.note && !compact ? <Body muted style={{ fontSize: 13 }}>{u.item.note}</Body> : null}
      {remindOn ? <Body muted style={{ fontSize: 12 }}>We’ll remind you around {formatDate(remindOn)}.</Body> : null}
      {onDone ? <Button title="Mark done" onPress={onDone} style={{ marginTop: space(2) }} /> : null}
    </View>
  );
}

/** One line of the checklist: circle to mark done, the part, and when it comes due. */
export function ChecklistRow({ u, unit, onDone, last, muted }: { u: Upcoming; unit: Unit; onDone?: () => void; last?: boolean; muted?: boolean }) {
  const [tone, label] = STATUS[u.status];
  const when = u.status === 'unknown'
    ? everyLabel(u)
    : u.dueAtMiles !== undefined && u.basis !== 'time'
      ? [formatMiles(u.dueAtMiles, unit), monthYear(u.dueDate)].filter(Boolean).join(' · ')
      : `by ${formatDate(u.dueDate)}`;
  return (
    <View style={[styles.row, last && { borderBottomWidth: 0 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Mark ${u.item.name} done`} onPress={onDone} hitSlop={10} style={styles.circle} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowName, muted && { color: colors.inkMuted, fontWeight: '600' }]}>{u.item.name}</Text>
        <Text style={styles.rowWhen}>{when}</Text>
        {u.risk && !muted ? <Text style={styles.rowRisk}>Skipping risks: {riskText(u)}</Text> : null}
        {u.risk?.assumed === 'never' && !muted ? <Text style={[styles.rowRisk, { color: colors.warn }]}>Assumes never done · tap the circle to log it</Text> : null}
        {u.risk?.source === 'owners' && !muted ? <View style={{ alignSelf: 'flex-start', marginTop: space(1) }}><Badge tone="muted" text="Owners & mechanics" /></View> : null}
      </View>
      {u.status === 'now' || u.status === 'soon' ? <Badge tone={tone} text={label} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space(4), gap: space(1.5), marginBottom: space(4) },
  kicker: { color: colors.primaryText, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  name: { fontFamily: fonts.serif, fontSize: 26, fontWeight: '700', color: colors.ink },
  at: { fontSize: 22, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3), borderBottomWidth: 1, borderBottomColor: colors.border },
  circle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.inkMuted },
  rowName: { fontSize: 16, fontWeight: '700', color: colors.ink },
  rowRisk: { fontSize: 12, color: colors.inkMuted, marginTop: 2 },
  rowWhen: { fontSize: 13, color: colors.inkMuted, marginTop: 2, fontVariant: ['tabular-nums'] },
});
