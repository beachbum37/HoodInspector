# Hood Inspector: website build plan

Status: draft v0.1 (2026-12-04). Covers product scope, visual design system, information architecture, data/AI architecture, and a phased build order.

---

## 1. What the site must do

One job, in two parts. After an owner saves their vehicle:

1. **Show what's due.** A model-specific maintenance schedule pinned to the car's actual mileage: what's overdue, due now, and coming up.
2. **Explain a code.** Look up an engine code (e.g. `P0301`) for *this* car and get a plain-English read: what it likely means, how urgent it is, what a fair repair costs, and what to ask the shop.

Everything else (photo capture, triage of shop estimates, shop handoff, insurance nudges) builds on those two features and on a single record: **the vehicle's dated mileage and service history.**

### Design principles that come from the user research
| Problem owners described | What the site does about it |
|---|---|
| No maintenance info at the point of sale; surprise check-engine light when plugs were simply due | Schedule is the home screen, not a buried tab. "Due now" is the first thing visible. |
| Can't tell urgent from upsell under pressure at the counter | Every code and estimate line gets a **Now / Soon / Optional** tag plus a fair-price range. Fast to read on a phone in a service lane. |
| Already uses free AutoZone scan, then AI/YouTube, then dealer, then independent shop | Meet that workflow: photograph the scan printout, get the read, take the decision to a trusted shop. Don't try to replace the free scan. |

### Tone rule for diagnostics
A code is **a lead to check, not a verdict.** Copy says "commonly caused by…", "check first…", "confirm with a mechanic before replacing parts." Never "your car needs X." This also limits liability.

---

## 2. Visual direction (from the three galleries)

### What the galleries actually showed
I reviewed DesignRush (automotive), Siteinspire (automotive) and Made in Webflow (cars). The gallery pages are mostly lists of sites with little written about the design, so the guidelines below combine:
- **What the galleries say directly:** DesignRush's April 2026 winner (Lando Norris, by Off+Brand.) is praised for high-contrast neon accents on a modular layout; its Land Rover write-up highlights a restrained white/black/slate palette, sections separated by color blocks, full-vehicle and close-up detail photography, and big, clear CTAs. Siteinspire's most common automotive tags are *Typographic*, *E-commerce*, *Minimal* and *Grid Layout*. Webflow's car showcases lean on page-load intros, parallax and color-swap interactions.
- **The recurring look of the featured sites** (Rivian, Polestar, Lucid, Koenigsegg, Zoox, Land Rover, Lando Norris). This comes from my own knowledge of those sites, not from the gallery text, so check it against the live sites before locking anything in.

### What we take, and what we leave
Those sites sell a $90k car. We sell **calm confidence at a service counter.** Borrow their restraint and precision; skip their spectacle.

| Take | Leave |
|---|---|
| Minimal, mostly monochrome layout with **one** high-signal accent (Lando Norris neon, Polestar's restraint) | Heavy page-load intros, horizontal scroll, parallax: slow on a phone in a parking lot |
| Large, confident typography, often uppercase/condensed for labels (the "Typographic" tag) | Full-screen hero video |
| Modular cards and color-block sections (Land Rover, Lando Norris "on track / off track" split) | Configurator-style 3D |
| Spec-sheet data display: big number, small label | Moody low-contrast text on photos |
| Precise detail photography / line illustration of components | Stock "smiling mechanic" photos |
| One bold primary CTA per screen | Multiple competing CTAs |

### Design tokens (starting point)

**Color.** Dark-first UI (a nod to the galleries and readable in a garage), with a full light theme.

| Token | Dark | Light | Use |
|---|---|---|---|
| `bg` | `#0E0F11` | `#F6F6F4` | page |
| `surface` | `#17191C` | `#FFFFFF` | cards |
| `ink` | `#F2F2EF` | `#111214` | primary text |
| `ink-muted` | `#9AA0A6` | `#5B6168` | labels |
| `accent` | `#D4FF3A` (signal lime) | `#3D5200` text / `#D4FF3A` fills | primary CTA, "your car" highlights |
| `now` | `#FF5A4E` | `#C62E24` | urgent tag |
| `soon` | `#FFB547` | `#9A5B00` | soon tag |
| `optional` | `#7FA7FF` | `#2F5BD3` | optional tag |
| `ok` | `#4BD18A` | `#1D7A48` | done / healthy |

Rules: accent is never used for status. Status is never shown by color alone: always tag text + icon. Check every pair for WCAG AA contrast before shipping.

**Type.**
- Display / labels: a condensed grotesk (e.g. *Barlow Condensed* or *Archivo Narrow*), uppercase, tracking +4%, used for section labels and big numbers ("12,400 MI").
- Body / UI: a neutral grotesk with tabular numerals (e.g. *Inter*). Mileage, prices and code numbers always use `font-variant-numeric: tabular-nums`.
- Code numbers (`P0301`) in a mono (e.g. *JetBrains Mono*) so they read like the scan printout.
- Scale: 12 / 14 / 16 / 20 / 28 / 40 / 64. The 64 is reserved for the odometer number and the single "due now" count.

**Layout.** 4-col mobile, 8-col tablet, 12-col desktop; 8px spacing grid; generous whitespace; cards with 1px hairline borders instead of shadows; corner radius 12px for cards and 999px for tags.

**Imagery.** No stock photos. Use:
- The user's own vehicle (a photo they add, or a clean side-profile silhouette by body type).
- Single-weight line illustrations of components (spark plug, brake pad, belt) to anchor schedule items. Same stroke as the icon set.

**Motion.** Useful only: 150–250ms ease-out on state changes, progress rings filling to show "% of interval used", a short shimmer while a photo is being read. Respect `prefers-reduced-motion`.

**Signature element.** A horizontal **mileage timeline** (the car's odometer as a ruler) with service items placed along it and a marker for "you are here." It's the visual anchor of the brand, on the same footing as the spec sheets on the gallery sites.

---

## 3. Information architecture

```
/                         Landing (logged-out): value prop + "Add your car" CTA
/garage                   List of saved vehicles (most users: 1)
/v/:id                    Vehicle home = Maintenance dashboard
/v/:id/schedule           Full schedule (timeline + list)
/v/:id/codes              Code lookup + history of looked-up codes
/v/:id/codes/:code        Code detail (triage card)
/v/:id/capture            Photo capture: odometer, receipt, estimate, scan printout
/v/:id/estimate/:eid      Estimate triage (line-by-line Now/Soon/Optional)
/v/:id/history            Service + mileage log (receipts, readings)
/v/:id/ask                Symptom helper (chat)
/shops                    Find/send to a trusted independent shop (phase 3)
/account                  Profile, reminders, policy renewal date (opt-in)
/codes/:code              Public SEO page per generic code (logged-out entry point)
```

### Key screens

**A. Add vehicle (onboarding, 3 steps, under 60 seconds)**
1. VIN (type it, or photograph the door-jamb sticker or windshield) *or* Year → Make → Model → Trim dropdowns.
2. Current mileage: type it, or photograph the odometer.
3. Optional: last oil change date/mileage. Skip allowed.
Result: drop straight into the dashboard with something already "due."

**B. Vehicle dashboard (home)**
- Header: vehicle name, big odometer number, "last reading 14 days ago · update".
- **Due now** card stack (red/amber tags), each with: item, why it matters in one line, typical cost range, "Mark done" / "Add receipt".
- Mileage timeline (signature element).
- Quick actions row: *Look up a code* · *Snap a receipt* · *Check an estimate*.

**C. Code lookup**
- One input that accepts `P0301`, `p 0301`, or a photo of the scan printout.
- Result card (the triage card):
  - Code + plain-English title ("Cylinder 1 misfire")
  - **Urgency tag** (Now / Soon / Optional) + one-line reason ("A flashing check-engine light means stop driving: risk of catalytic converter damage.")
  - **Most likely causes for this car at this mileage**, ranked, each with a fair price range (parts + labor at independent vs dealer rates)
  - **Check first:** cheap things to rule out (e.g. plugs due at 100k, and you're at 104k)
  - **Questions to ask the shop**
  - CTA: *Get this checked by an independent shop* (phase 3) · *Ask a follow-up* (symptom helper)
- Ties to the schedule: if a related maintenance item is overdue, say so first. This is the "spark plugs were simply due" insight.

**D. Estimate triage**
- Photograph the estimate → line items extracted → each tagged Now / Soon / Optional with a fair-price range and "why."
- Totals: "Must do today: $___ · Can wait: $___ · Optional: $___".
- Big readable layout for use at the counter.

---

## 4. Data and integrations

| Need | Source | Phase | Notes |
|---|---|---|---|
| VIN → year/make/model/trim/engine | **NHTSA vPIC** (free) | 1 | No key. Cache results. |
| Recalls | **NHTSA Recalls API** (free) | 1 | Cheap win; show open recalls on the dashboard. |
| Maintenance schedule by mileage | **CarMD maintenance API** | 1 | Per-call credits: fetch once per vehicle per interval band and cache. |
| Code → causes, cost, urgency | **CarMD diagnostic API** | 1 | Per-call credits; cache by (code, year, make, model, engine). |
| Generic code definitions | Seeded table of generic OBD-II P0xxx definitions | 1 | Free fallback + public SEO pages; no credits burned for "what does P0420 mean." |
| OEM diagnostic flowcharts | MOTOR | Later | Enterprise pricing; only once revenue justifies it. |
| Live odometer | Smartcar | Later / optional | ~$1.99/vehicle/mo is too much for free users; possible paid tier or insurer-funded. |
| Bluetooth OBD dongle | — | Later / optional | GearWrench has no public API. Revisit with a dongle that has an open protocol (ELM327-class) via a native app. |

### Cost control on CarMD credits
- Cache aggressively (results for the same code on the same vehicle config don't change week to week).
- Serve generic definitions from our own table; call CarMD only when the user opens "causes and cost for my car."
- Rate-limit per user; log credits used per feature to see which one burns money.

### AI (Claude API)
| Task | Approach |
|---|---|
| **Photo reading** (odometer, receipt, estimate, scan printout) | One pipeline: image → Claude vision with **structured outputs** (`output_config.format` with a JSON schema per document type) → validated JSON → user confirms before saving. Model: `claude-opus-5-5` by default; measure whether a cheaper model holds accuracy on a test set of real photos before switching. |
| **Document type detection** | Same call returns `doc_type` first (odometer / receipt / estimate / scan_printout / other), so the user takes one photo and doesn't have to pick. |
| **Estimate triage** | Extracted line items + vehicle + mileage + schedule + CarMD data → Now/Soon/Optional + reason. Prices come from data, not from the model. |
| **Symptom helper** | Chat grounded in: vehicle, mileage, service history, recent codes, CarMD results. System prompt enforces the "lead, not a verdict" tone and always ends with a next step. Stream responses. |

Guardrails: the model never invents prices (only shows ranges from CarMD/our data), always states uncertainty, and safety-critical cases (flashing CEL, brakes, overheating, fuel smell) get a hard-coded "stop driving / get it checked now" banner that doesn't depend on model output.

**Extraction schemas (sketch):**
- `odometer`: `{ reading: int, unit: "mi"|"km", confidence: 0–1 }` + photo EXIF timestamp
- `receipt`: `{ shop_name, date, odometer, vin_last6?, line_items:[{desc, parts, labor, total}], total }`
- `estimate`: same as receipt + `{ labor_rate?, recommended_by? }`
- `scan_printout`: `{ codes:[{code, description?, status: "stored"|"pending"|"permanent"?}], freeze_frame? }`

### Mileage record (needed for InsureProof)
Each reading stores: value, unit, **source** (`receipt` > `odometer_photo` > `manual`), date taken (EXIF or receipt date), photo hash, and a link to the source document. Annualized mileage is shown only once there are ≥2 readings at least ~30 days apart. A receipt reading is marked as the stronger proof.

---

## 5. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Web app | **Next.js (App Router) + TypeScript** | SSR for public SEO code pages; one codebase for app + marketing. |
| Styling | Tailwind with the tokens above as CSS variables | Dark/light themes from one token set. |
| Mobile | **Installable PWA first** (camera via `<input capture>` / `getUserMedia`) | Covers photo capture without app-store friction. An Expo/React Native app can follow in phase 3 for push reminders + BLE dongles, reusing the API. |
| Backend / DB | Postgres (e.g. Supabase or Neon) + row-level security | Relational fits vehicles, readings, services, codes. |
| File storage | S3-compatible bucket, private, signed URLs | Receipts/odometer photos are evidence for insurance: keep originals with a content hash. |
| Auth | Email magic link + Google/Apple sign-in | Low friction; let people try a code lookup without an account. |
| Jobs | Queue for photo processing + reminder emails/SMS | Photo reading is async; show progress. |
| Notifications | Email first; SMS / push later | Reminders for "due soon" and the renewal-window mileage nudge. |
| Analytics | Privacy-respecting product analytics | Track funnel: add car → first "due now" → first code lookup → first capture. |

### Core data model
```
users(id, email, state, policy_renewal_date?, insurance_opt_in)
vehicles(id, user_id, vin?, year, make, model, trim, engine, use_type: personal|rideshare)
mileage_readings(id, vehicle_id, value, unit, source, taken_at, document_id?)
documents(id, vehicle_id, type, storage_key, sha256, extracted_json, confirmed_at)
service_events(id, vehicle_id, date, odometer, shop_name?, document_id?)
service_items(id, service_event_id, schedule_item_key?, desc, cost)
schedule_items(vehicle_config_key, item_key, interval_miles, interval_months, severity, source)  -- cache
code_lookups(id, vehicle_id, code, looked_up_at, source_document_id?, result_cache_id)
code_results_cache(key=(code, year, make, model, engine), payload, fetched_at)
estimates(id, vehicle_id, document_id, triage_json)
```

---

## 6. Build phases

**Phase 1: MVP (vehicle + schedule + code lookup)**
- Add vehicle (VIN or YMM), manual mileage entry
- Maintenance dashboard + mileage timeline (CarMD + cache)
- Recalls (NHTSA)
- Code lookup by typed code, triage card, public `/codes/:code` SEO pages
- Accounts, reminder emails
- Design system v1 (tokens, type, components: tag, card, timeline, big-number)
- *Done when:* a new user adds a car and sees a correct "due now" list in under 60s; a code lookup returns a triage card in under 3s from cache.

**Phase 2: Photo pipeline + triage**
- Single capture flow → auto-detect odometer / receipt / estimate / scan printout
- Receipts write service history + dated mileage
- Estimate triage screen
- Symptom helper (chat)
- Mileage history + annualized estimate (≥2 readings)

**Phase 3: Handoff + insurance**
- "Send to a trusted independent shop / mobile mechanic" (lead routing)
- Renewal-aware nudge 30–45 days before the policy date
- InsureProof / InsureSave opt-in handoff (CA verified-mileage flow; rideshare-gap flow for gig drivers)
- Native app (Expo) for push + optional OBD dongle

---

## 7. Segments in the UI
- **General owners:** reminders tied to oil-change intervals naturally produce a reading every 3–6 months.
- **Rideshare / gig drivers:** a `use_type = rideshare` toggle adds a Jan 1 odometer prompt, a business-miles log, and points the insurance handoff to the **rideshare coverage gap** (endorsement/policy), not a low-mileage discount.

---

## 8. Trust, privacy, compliance
- Insurance sharing is **explicit opt-in**, per handoff, with a plain list of what is shared (readings + dates + source documents).
- Photos are stored privately; EXIF location stripped from anything shared.
- Show a disclaimer on diagnostics ("informational, not a diagnosis").
- Lead-gen to insurers is regulated (state producer licensing, TCPA consent for calls/SMS, CCPA in California): get counsel review before phase 3.

---

## 9. Open questions
1. **Monetization list is unfinished** in the brief (the third bullet is blank). Any other model in mind (e.g. premium tier, shop subscriptions)?
2. Launch geography: California only (for the InsureProof tie-in) or US-wide?
3. Is there a CarMD account/budget yet? Credit cost per lookup sets how hard to cache and whether code lookups need an account.
4. Brand name: is "Hood Inspector" the product name or a working title? It affects the logo and accent color.
5. Web-first PWA vs. native app first: is push notification day-one critical?
