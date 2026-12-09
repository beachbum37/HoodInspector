import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Body } from '@/components/ui';
import { openQuestions } from '@/lib/priority/profile';
import { useStore } from '@/lib/store';
import { colors, fonts, radius, space } from '@/lib/theme';

/**
 * Asks, once for the whole app, how and where the owner drives (answered at the top of
 * Settings). Everything else about the vehicle is estimated.
 */
export function DrivingCard() {
  const { settings } = useStore();
  const open = openQuestions(settings);
  if (!open.length) return null;
  const title = open.length === 2 ? 'How do you drive, and are roads salted in winter?' : open[0] === 'usage' ? 'How do you drive?' : 'Are roads salted where you drive in winter?';
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/settings')}
      style={{ backgroundColor: colors.warnSoft, borderRadius: radius.lg, padding: space(4), gap: space(2), marginBottom: space(4) }}>
      <Text style={{ color: colors.warn, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>{open.length} QUICK QUESTION{open.length === 1 ? '' : 'S'}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Text style={{ flex: 1, fontFamily: fonts.serif, fontSize: 19, fontWeight: '700', color: colors.ink }}>{title}</Text>
        <Text style={{ color: colors.warn, fontSize: 22 }}>›</Text>
      </View>
      <Body muted style={{ fontSize: 13 }}>Asked once for all your vehicles. Until then, plans assume normal driving.</Body>
    </Pressable>
  );
}
