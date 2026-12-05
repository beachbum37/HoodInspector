import { ScrollView } from 'react-native';

import { Body, Card, SectionTitle } from '@/components/ui';
import { space } from '@/lib/theme';

// In-app summary. Host the full policy at a public URL too: both stores require a link
// in the listing. Have counsel review before launch.
const SECTIONS: [string, string][] = [
  ['What we collect', 'Photos of your odometer, the mileage readings and dates you save, and the vehicle details you enter (nickname, year, make, model and, optionally, VIN).'],
  ['Where it lives', 'On your device only, in the app\'s private storage. Odometer photos are read on your phone; images are never uploaded for scanning.'],
  ['VIN lookup', 'If you tap "Fill year/make/model from VIN", only the VIN is sent to the U.S. government\'s free NHTSA vPIC service.'],
  ['Maintenance lookup', 'To show your maintenance schedule, only the vehicle\'s year, make, model, engine (if you entered it) and your answers to its questions (such as gas or diesel) are sent to our server, which asks an AI service (Anthropic) for the manufacturer\'s schedule. No readings, photos, VIN or personal details are sent.'],
  ['Sharing', 'Apart from the lookups above, nothing leaves your phone unless you tap "Share mileage record", which hands a text summary to the app you choose. We never sell your information, and we do not use it for advertising or tracking.'],
  ['Notifications', 'Mileage reminders are scheduled on your device. No push token is collected.'],
  ['Deleting your data', 'Delete a reading or vehicle from its screen, or everything from Settings → Delete all data. Uninstalling the app also removes it.'],
  ['Children', 'Hood Inspector is intended for adult vehicle owners.'],
];

export default function Privacy() {
  return (
    <ScrollView contentContainerStyle={{ padding: space(4), paddingBottom: space(12) }}>
      {SECTIONS.map(([h, t]) => (
        <Card key={h}>
          <SectionTitle>{h}</SectionTitle>
          <Body>{t}</Body>
        </Card>
      ))}
    </ScrollView>
  );
}
