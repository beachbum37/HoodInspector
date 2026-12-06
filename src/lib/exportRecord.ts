import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { sortedReadings, todayISO, vehicleName } from './mileage';
import { MAX_PHOTOS, recordHtml } from './record';
import type { Vehicle } from './types';

async function photoData(v: Vehicle): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const withPhotos = sortedReadings(v).reverse().filter((r) => r.photoUri).slice(0, MAX_PHOTOS);
  for (const r of withPhotos) {
    const uri = r.photoUri!;
    if (uri.startsWith('data:') || Platform.OS === 'web') {
      out[r.id] = uri;
      continue;
    }
    try {
      out[r.id] = `data:image/jpeg;base64,${await new File(uri).base64()}`;
    } catch {
      // Photo missing (e.g. deleted from app storage): the reading still prints in the log.
    }
  }
  return out;
}

const fileName = (v: Vehicle) => `${vehicleName(v).replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') || 'Vehicle'}-record-${todayISO()}.pdf`;

/** Builds the owner's vehicle record PDF and opens the share sheet (print dialog on web). */
export async function exportRecord(v: Vehicle): Promise<void> {
  const html = recordHtml(v, await photoData(v));
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  const named = new File(Paths.cache, fileName(v));
  if (named.exists) named.delete();
  new File(uri).moveSync(named);
  await Sharing.shareAsync(named.uri, { UTI: 'com.adobe.pdf', mimeType: 'application/pdf', dialogTitle: `${vehicleName(v)} vehicle record` });
}
