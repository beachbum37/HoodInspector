import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

import { parseOdometer, type Candidate } from './odometer';
import { recognizeText } from './ocr';
import { storePhoto } from './storage';
import { newId } from './store';
import type { ISODate } from './types';

export type OdometerScan = {
  id: string;
  photoUri: string;
  takenOn?: ISODate; // from the photo's EXIF data, when the photo came from the library
  ocrText: string;
  ocrEngine: 'mlkit' | 'vision' | 'none';
  best?: Candidate;
  others: Candidate[];
};

/** EXIF dates look like "2026:11:03 08:14:22". */
function exifDate(exif: Record<string, unknown> | null | undefined): ISODate | undefined {
  const raw = (exif?.DateTimeOriginal ?? exif?.DateTime) as string | undefined;
  const m = typeof raw === 'string' ? raw.match(/^(\d{4}):(\d{2}):(\d{2})/) : null;
  return m ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
}

/**
 * Dashboards are glossy and lit from behind, so this uses the plain camera rather than a
 * document scanner (which looks for paper edges). The photo is read on the device.
 */
export async function captureOdometer(source: 'camera' | 'library', previous?: number): Promise<OdometerScan | null> {
  const perm = source === 'camera'
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(
      source === 'camera' ? 'Camera access needed' : 'Photo access needed',
      'You can enable it in Settings, or type your mileage instead.',
      [{ text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => Linking.openSettings() }],
    );
    return null;
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false, exif: source === 'library' };
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  const id = newId();
  const stored = storePhoto(asset.uri.includes('://') ? asset.uri : `file://${asset.uri}`, id);
  const ocr = await recognizeText(stored);
  const parsed = ocr.lines.length ? parseOdometer(ocr.lines, previous) : null;
  return {
    id,
    photoUri: stored,
    takenOn: source === 'library' ? exifDate(asset.exif) : undefined,
    ocrText: ocr.lines.join('\n') || (ocr.error ? `(${ocr.error})` : ''),
    ocrEngine: ocr.engine,
    best: parsed?.best,
    others: parsed?.others ?? [],
  };
}
