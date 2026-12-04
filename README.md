# Hood Inspector

Photograph your odometer and keep a dated mileage record for each vehicle. Typing the mileage works too. After two readings at least 30 days apart, the app estimates how many miles you drive per year, and it reminds you when the next reading is due.

Expo SDK 57 · React Native · TypeScript · Expo Router. One codebase for iOS and Android. It uses the same look and building blocks as InsureProof: ivory and blue theme, serif headings, and the same UI kit and on-device text reading.

## What it does (MVP)

| Feature | How |
|---|---|
| Vehicles | Nickname and/or year, make, model. The VIN is optional; NHTSA's free vPIC service fills in year, make and model from it |
| Read the odometer | Plain camera or photo library, then on-device text reading: ML Kit with line positions, falling back to `expo-text-extractor` (`src/lib/ocr.ts`). The photo never leaves the phone |
| Pick the right number | `src/lib/odometer.ts` scores every number on the dashboard. It skips trip meters (decimals), clock times, temperatures and range/MPG/speed lines; repairs common misreads (O→0, I→1, B→8); prefers 4–6 digit values with "ODO"/"mi"/"km" nearby; and treats values lower than the last reading as unlikely. The best guess is filled in, and the runners-up are one-tap fixes |
| Manual entry | Always available. Readings are labeled "Photo" or "Typed", so a photo counts as stronger proof |
| Reading date | Today for camera photos. For photos from the library, the date the photo was taken (from its EXIF data). It can be edited before saving |
| Checks | Warns when a reading is lower than an earlier one, and blocks dates in the future |
| Yearly estimate | `src/lib/mileage.ts`: first reading to latest reading, scaled to 365 days. Needs two readings at least 30 days apart |
| Reminders | Local notifications (`expo-notifications`): 30 days after the first reading, then every 1, 3 or 6 months (Settings). No server or push token |
| Share | "Share mileage record" sends a plain-text history to any app (email, messages) |
| Privacy & security | Data stays on the device; optional Face ID / fingerprint lock; delete a reading, a vehicle, or everything |

## Run it

```bash
npm install
npm test                 # odometer parser + mileage math tests (Node built-in test runner)
npx tsc --noEmit         # typecheck
npx expo lint
npx expo start --web     # quick UI preview in a browser (no camera/OCR/notifications)
```

Text reading, biometrics and other native modules need a **development build** (not Expo Go). The first time, link an EAS project (this writes `extra.eas.projectId` into `app.json`):

```bash
npx eas-cli@latest init
```

```bash
npx eas-cli@latest build --profile development --platform android
```

## Layout

```
src/app/            routes: home, add (vehicle), vehicle/[id], vehicle/[id]/reading, settings, privacy
src/components/     UI kit shared with InsureProof (theme, logo, fields, date picker, badges)
src/lib/            odometer (number picking), mileage (estimates), ocr, scan, reminders, storage(.web), store
docs/PLAN.md        earlier website plan (codes + maintenance), on hold
```

## Before store submission

The same checklist as InsureProof applies. You need a hosted privacy policy URL, Apple's App Privacy label and Google's Data safety form (declare: photos, vehicle info, VIN), and legal review of `src/app/privacy.tsx`.
