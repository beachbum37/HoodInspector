// On-device text recognition. Free, offline, and the image never leaves the phone.
// Primary: Google ML Kit (both platforms) with line positions, so text that sits on the
// same row of the card ("Expiration Date   09/01/2026") is rejoined into one line.
// Backup: expo-text-extractor (Apple Vision on iOS, ML Kit on Android).

import { Platform } from 'react-native';

import { rowsFromBoxes, type Box } from './ocrLayout';

export type OcrResult = { lines: string[]; engine: 'mlkit' | 'vision' | 'none'; error?: string };

type MlKit = { recognize: (uri: string) => Promise<{ blocks: { lines: { text: string; frame?: { top: number; left: number; height: number } }[] }[] }> };
type Extractor = { isSupported: boolean; extractTextFromImage: (uri: string) => Promise<string[]> };

function load<T>(load: () => T): T | null {
  try {
    return load();
  } catch {
    return null;
  }
}

// Native-only modules: absent on web and in Expo Go, so load defensively.
/* eslint-disable @typescript-eslint/no-require-imports */
const mlkit = Platform.OS === 'web' ? null : load<MlKit>(() => require('@react-native-ml-kit/text-recognition').default);
const extractor = Platform.OS === 'web' ? null : load<Extractor>(() => require('expo-text-extractor'));
/* eslint-enable @typescript-eslint/no-require-imports */

export async function recognizeText(uri: string): Promise<OcrResult> {
  const errors: string[] = [];

  if (mlkit) {
    try {
      const result = await mlkit.recognize(uri);
      const all = result.blocks.flatMap((b) => b.lines);
      if (all.length) {
        const positioned = all.every((l) => l.frame);
        const lines = positioned
          ? rowsFromBoxes(all.map<Box>((l) => ({ text: l.text, top: l.frame!.top, left: l.frame!.left, height: l.frame!.height })))
          : all.map((l) => l.text);
        return { lines, engine: 'mlkit' };
      }
    } catch (e) {
      errors.push(`ML Kit: ${String(e)}`);
    }
  }

  if (extractor?.isSupported) {
    try {
      const blocks = await extractor.extractTextFromImage(uri);
      const lines = blocks.flatMap((b) => b.split(/\r?\n/)).map((l) => l.trim()).filter(Boolean);
      if (lines.length) return { lines, engine: 'vision' };
    } catch (e) {
      errors.push(`Vision: ${String(e)}`);
    }
  }

  return { lines: [], engine: 'none', error: errors.join('; ') || (mlkit || extractor ? undefined : 'No text reader in this build') };
}
