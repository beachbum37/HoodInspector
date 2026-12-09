# Hood Inspector

A maintenance planner for the services your vehicle **requires** (not the suggested extras). The home screen shows each vehicle's next required service in a box, with the rest of the checklist underneath in the order you'll reach them. Reminders fire when your projected mileage gets close. Mileage comes from odometer photos (typing works too); the schedule comes from an AI lookup by year/make/model. After two readings at least 30 days apart, it estimates your yearly miles; until then it assumes 10,000 miles a year.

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
| Maintenance planner (main screen) | `src/app/vehicle/[id]/planner.tsx`. Required services only, soonest first. The next one is boxed (`NextServiceBox`), the rest form a checklist (`ChecklistRow`). Tap a circle to mark a service done; the next one is then counted from today's mileage. Suggested items (inspections, rotations) are hidden behind "Show suggested services". The home screen shows the box plus the next two items for each vehicle, and saving a reading opens the planner |
| Required vs suggested | `src/app/api/schedule+api.ts` (server) asks Claude for the manufacturer's normal-driving schedule as structured JSON. Each item is marked `required` (replace/change at a set interval: oil, plugs, filters, fluids, belts) or not (inspections, rotations, severe-only, dealer suggestions) |
| When it's due | `src/lib/maintenance.ts`: due mileage = last service + interval, or the next standard milestone. Date = miles to go ÷ driving rate (10,000 mi/yr until two readings 30+ days apart). Time limits (e.g. brake fluid every 2 years) apply once a service date is known |
| Service reminders | `src/lib/reminders.ts`: a push reminder for each of the next 3 required services, set for the day the car is projected to be 500 mi short of the due mileage (14 days ahead for date-based limits). Rescheduled every time a reading or service changes the projection. Can be turned off in Settings |
| Failure prevention | `src/lib/priority/` ports the Vehicle Maintenance Priority Engine v2 workbook (`docs/priority-engine/`). Each service that applies to the vehicle's engine, transmission and drivetrain is scored as expected avoided loss = (chance of failure if skipped − chance if serviced) × midpoint repair cost, times how overdue it is (capped at 3×), with a $150 floor for safety and slow-damage items. Only services overdue or due within 3,000 mi-equivalent score. Repair costs scale by the vehicle's class in a filed extended-warranty rate table. `src/lib/plan.ts` merges these with the looked-up schedule into one checklist (the shorter interval wins, and the wording says whose it is: "Your manufacturer schedules this." or "Owners and mechanics recommend this sooner…"). The box shows the top score ("Do this next") and what skipping it risks. Without a record, routine services (≤15,000 mi) are assumed done at milestones and fluid changes are assumed never done since new; "Done earlier…" logs a past service by date or odometer. Condition-only items and common upsells sit in a separate "Not on a schedule" card. The app estimates the engine, transmission and drivetrain (lookup classification, else VIN decode, else make and engine field); the owner can correct them (`vehicle/[id]/profile`) but is never asked. How you drive and winter road salt are asked once, at the top of Settings, and apply to every vehicle. Explanations sit behind an ⓘ. Failure chances are estimates, not measurements |
| Brakes | Brake pads wear rather than having a set life, so the checklist always includes "Inspect brakes (pads and rotors)" at the manufacturer's brake pad interval (a stated pad replacement interval, otherwise its pad inspection interval). The lookup is told to always return it; if it doesn't, the app adds a 15,000 mi / 12 month fallback labeled as typical (`BRAKE_INSPECTION_FALLBACK` in `src/lib/maintenance.ts`) |
| Tires | "Add tires" (`src/app/vehicle/[id]/tires.tsx`): three steps, like Carfax's. When (approximate date **or** odometer reading), which tires (all four, front or rear pair, one), then optional brand and tread-life warranty. The missing date or mileage is estimated from the mileage log, up to a year past it (`src/lib/tires.ts`). The Tires card shows age, miles driven on them, tread warranty left, and a warning after 6 years. Tires are in the PDF record |
| Asks when needed | When required services differ between versions (gas vs diesel, engine size, AWD, transmission) and the lookup can't tell which one you have, it returns one question with 2–4 answers. The question appears above the plan on the home screen and in the planner (`ClarifyCard`). Answering saves the fact on the vehicle (and as the engine, if it's about the engine) and runs the lookup again; "Not sure" keeps the plan for the most common version. There's also an optional Engine field, filled in from the VIN when you enter one |
| Fallback | If the lookup fails or the vehicle has no year/make/model, a generic schedule is shown, labeled "Generic", and retried at most once a day |
| Safety recalls | `src/lib/recalls.ts`: NHTSA's free recalls API (no key) by year/make/model, rechecked weekly. NHTSA matches model names exactly and answers "no recalls" and "unknown name" the same way (HTTP 400, empty list), so the app tries other spellings (F150 ↔ F-150), then payload ratings ("SPRINTER 2500", 1500–4500). If nothing matches, it checks the name against NHTSA's vPIC model list: an unknown name shows "Name not found" with a suggested fix, and a known name shows "None found" (never a green all-clear) with the VIN search. Open recalls show as a red line on the home screen and a card in the planner; the owner marks each one repaired. NHTSA has no public VIN recall API, so the card links to nhtsa.gov to confirm by VIN. The web build goes through `src/app/api/recalls+api.ts` because NHTSA sends no CORS headers |
| Vehicle record (PDF) | `src/lib/record.ts` builds the owner's record: mileage log, the newest 12 odometer photos, services marked done and recall repairs. `src/lib/exportRecord.ts` prints it with `expo-print` and opens the share sheet (`expo-sharing`); on web it opens the print dialog. "Share as text" still sends the plain-text history |
| Title history | A link to the U.S. Department of Justice NMVTIS page, which lists the approved paid providers. The app doesn't buy or store third-party reports |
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
src/app/            routes: home, add (vehicle), vehicle/[id], vehicle/[id]/reading, vehicle/[id]/planner, vehicle/[id]/tires, vehicle/[id]/profile, vehicle/[id]/service, settings, privacy
src/app/api/        server routes: schedule+api.ts (AI schedule lookup)
src/components/     UI kit shared with InsureProof (theme, logo, fields, date picker, badges)
src/lib/            odometer (number picking), mileage (estimates), maintenance (due dates), scheduleApi, ocr, scan, reminders, storage(.web), store
src/lib/priority/   priority engine: rules.ts (generated), engine.ts, profile.ts
docs/priority-engine/  the source workbook; regenerate rules with
                    python3 scripts/import-priority-engine.py docs/priority-engine/Vehicle_Maintenance_Priority_Engine_v2.xlsx
docs/PLAN.md        earlier website plan (codes + maintenance), on hold
```

## Before store submission

The same checklist as InsureProof applies. You need a hosted privacy policy URL, Apple's App Privacy label and Google's Data safety form (declare: photos, vehicle info, VIN), and legal review of `src/app/privacy.tsx`.
