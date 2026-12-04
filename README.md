# Hood Inspector

Photograph your odometer and keep a dated mileage record for each vehicle. Typing the mileage works too. The app looks up each vehicle's maintenance schedule with AI and predicts when each service comes due from how much you drive. After two readings at least 30 days apart, it estimates your yearly miles; until then it assumes 10,000 miles a year.

Expo SDK 57 · React Native · TypeScript · Expo Router. One codebase for iOS and Android. Layout, type (Georgia headings, system body text) and components are the same as InsureProof's. The palette is Hood Inspector's own: dark background with a signal-lime accent, plus separate status colors for Now (red), Soon (amber) and Later (blue) (`src/lib/theme.ts`).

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
| Upcoming maintenance | `src/app/api/schedule+api.ts` (server) asks Claude for the manufacturer's normal-driving schedule for the year/make/model, as structured JSON (fixed item keys, mile and month intervals, confidence). The result is saved on the vehicle. `src/lib/maintenance.ts` then works out the due mileage (last service + interval, or the next standard milestone such as every 30,000 mi) and predicts the date from the driving rate. Items are tagged Now / Soon / Later. Tap an item to mark it done. If the lookup fails or the car has no year/make/model, a generic schedule is shown, labeled "Generic" |
| Share | "Share mileage record" sends a plain-text history to any app (email, messages) |
| Privacy & security | Data stays on the device; optional Face ID / fingerprint lock; delete a reading, a vehicle, or everything |

## Run it

```bash
npm install
npm test                 # odometer parser, mileage and maintenance tests (Node built-in test runner)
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

## Schedule lookup server

The AI lookup runs as an Expo Router API route (`web.output: "server"` in `app.json`), so the Anthropic API key stays on the server and never ships in the app.

- **Model:** `claude-opus-5-5`, with server-side refusal fallbacks turned on (`fallbacks: "default"`).
- **Local development:** put `ANTHROPIC_API_KEY=...` in `.env.local` (not committed). `npx expo start` serves `/api/schedule` to the app.
- **Production:** add `ANTHROPIC_API_KEY` as an EAS environment variable with **Sensitive** visibility (Expo Hosting can't deploy "Secret" ones). Then run:

```bash
npx expo export --platform web
```

```bash
npx eas-cli@latest deploy --environment production
```

- **Point the app at the server:** set the deployed URL as `origin` on the `expo-router` plugin in `app.json`, or set `EXPO_PUBLIC_SCHEDULE_API_URL` to the full route URL.
- **Before launch:** add rate limiting and a shared cache per year/make/model. The route is public and each lookup is a paid API call.

## Layout

```
src/app/            routes: home, add (vehicle), vehicle/[id], vehicle/[id]/reading, vehicle/[id]/maintenance, settings, privacy
src/app/api/        server routes: schedule+api.ts (AI schedule lookup)
src/components/     UI kit shared with InsureProof (theme, logo, fields, date picker, badges)
src/lib/            odometer (number picking), mileage (estimates), maintenance (due dates), scheduleApi, ocr, scan, reminders, storage(.web), store
docs/PLAN.md        earlier website plan (codes + maintenance), on hold
```

## Before store submission

The same checklist as InsureProof applies. You need a hosted privacy policy URL, Apple's App Privacy label and Google's Data safety form (declare: photos, vehicle info, VIN), and legal review of `src/app/privacy.tsx`.
