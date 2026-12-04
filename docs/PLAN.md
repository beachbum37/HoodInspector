# Hood Inspector: website build plan

Status: draft v0.2 (2026-12-04). Covers product scope, visual design system, information architecture, the AI engine, and a phased build order.

**Scope of this document: the website.** The companion mobile app handles all photo scanning (odometer, receipts, shop estimates, scan printouts). Both share one backend, so anything the app captures shows up on the website.

---

## 1. What the site must do

One job, in two parts. After an owner saves their vehicle:

1. **Show what's due.** An AI-built, model-specific maintenance schedule pinned to the car's actual mileage: what's overdue, due now, and coming up.
2. **Explain a code.** Type an engine code (e.g. `P0301`) and get an AI read for *this* car at *this* mileage: what it likely means, how urgent it is, what a fair repair costs, and what to ask the shop.

Everything else (shop handoff, insurance nudges, the symptom helper) builds on those two features and on a single record: **the vehicle's dated mileage and service history**, which grows from the app's photo captures and from manual entries on the web.

### Design principles that come from the user research
| Problem owners described | What the site does about it |
|---|---|
| No maintenance info at the point of sale; surprise check-engine light when plugs were simply due | Schedule is the home screen, not a buried tab. "Due now" is the first thing visible. |
| Can't tell urgent from upsell under pressure at the counter | Every code and estimate line gets a **Now / Soon / Optional** tag plus a fair-price range. Fast to read on a phone in a service lane. |
| Already uses free AutoZone scan, then AI/YouTube, then dealer, then independent shop | Meet that workflow: type the code from the scan (or scan the printout in the app), get the read, take the decision to a trusted shop. Don't try to replace the free scan. |

### Tone rule for diagnostics
A code is **a lead to check, not a verdict.** Copy says "commonly caused by…", "check first…", "confirm with a mechanic before replacing parts." Never "your car needs X." This also limits liability, which matters more now that the answers are AI-generated.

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

**Color.** Dark-first UI (a nod to the galleries and readable in a garage), with a full light theme. Share these tokens with the app so both feel like one product.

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
- The user's own vehicle (a photo added in the app, or a clean side-profile silhouette by body type).
- Single-weight line illustrations of components (spark plug, brake pad, belt) to anchor schedule items. Same stroke as the icon set.

**Motion.** Useful only: 150–250ms ease-out on state changes, progress rings filling to show "% of interval used", and a calm progress state while the AI builds a schedule or reads a code. Respect `prefers-reduced-motion`.

**Signature element.** A horizontal **mileage timeline** (the car's odometer as a ruler) with service items placed along it and a marker for "you are here." It's the visual anchor of the brand, on the same footing as the spec sheets on the gallery sites.

**Showing AI output honestly.** Every AI-generated card carries a small "How we got this" link: sources consulted, when it was generated, and a confidence level. Low-confidence items get a muted style and "verify in your owner's manual."

---

## 3. Information architecture

```
/                         Landing (logged-out): value prop + "Add your car" CTA
/garage                   List of saved vehicles (most users: 1)
/v/:id                    Vehicle home = Maintenance dashboard
/v/:id/schedule           Full schedule (timeline + list)
/v/:id/codes              Code lookup + history of looked-up codes
/v/:id/codes/:code        Code detail (triage card)
/v/:id/estimate/:eid      Estimate triage (estimates scanned in the app, or typed here)
/v/:id/history            Service + mileage log (app captures + manual entries)
/v/:id/ask                Symptom helper (chat)
/shops                    Find/send to a trusted independent shop (phase 3)
/account                  Profile, reminders, policy renewal date (opt-in)
/codes/:code              Public SEO page per generic code (logged-out entry point)
/get-the-app              App download + QR code (for scanning)
```

### Key screens

**A. Add vehicle (onboarding, 3 steps, under 60 seconds)**
1. VIN (typed) *or* Year → Make → Model → Trim dropdowns. A "Scan VIN with the app" link points to the app.
2. Current mileage (typed).
3. Optional: last oil change date/mileage, and "mostly city / highway / rideshare" (picks normal vs severe schedule). Skip allowed.
Result: drop straight into the dashboard with something already "due." If the schedule for this vehicle isn't in the cache yet, show the AI build progress (target: under 20 seconds).

**B. Vehicle dashboard (home)**
- Header: vehicle name, big odometer number, "last reading 14 days ago · update".
- **Due now** card stack (red/amber tags), each with: item, why it matters in one line, typical cost range, "Mark done" / "Log service".
- Mileage timeline (signature element).
- Quick actions row: *Look up a code* · *Log a service* · *Scan with the app*.

**C. Code lookup**
- One input that accepts `P0301`, `p 0301`, or several codes at once. Codes scanned in the app arrive here automatically.
- Result card (the triage card):
  - Code + plain-English title ("Cylinder 1 misfire")
  - **Urgency tag** (Now / Soon / Optional) + one-line reason ("A flashing check-engine light means stop driving: risk of catalytic converter damage.")
  - **Most likely causes for this car at this mileage**, ranked, each with a fair price range at independent and dealer rates
  - **Check first:** cheap things to rule out, drawn from the schedule (e.g. plugs due at 100k, and you're at 104k)
  - **Questions to ask the shop**
  - "How we got this" (sources, confidence)
  - CTA: *Get this checked by an independent shop* (phase 3) · *Ask a follow-up* (symptom helper)
- When several codes are entered together, the AI looks at them as a set (e.g. multiple misfires plus a lean code point to a shared cause).

**D. Estimate triage**
- Estimates photographed in the app show up here; on the web, the user can also type or paste line items.
- Each line tagged Now / Soon / Optional with a fair-price range and "why."
- Totals: "Must do today: $___ · Can wait: $___ · Optional: $___".
- Big readable layout for use at the counter.

---

## 4. AI engine (drives the schedule and code lookup)

The schedule and the code lookup are both AI-generated. To keep them accurate and affordable, the AI does the research and judgment, and plain code does the math. Generated results are cached and shared, so each car and each code is only researched once.

### 4.1 Maintenance schedule

**Step 1: build the base schedule once per vehicle configuration** (AI).
- Key: year + make + model + engine (+ transmission where it matters).
- Claude researches the manufacturer's schedule using **web search restricted to trusted domains** (OEM owner-manual and maintenance-schedule pages, NHTSA, manufacturer service bulletins), then returns a fixed JSON shape via **structured outputs**:
  ```
  { items: [{ key, name, interval_miles, interval_months,
              severe_interval_miles?, severe_interval_months?,
              first_due_miles?, notes, sources:[url], confidence }],
    fluids: { oil_spec, coolant_spec, ... },
    known_issues: [{ title, mileage_range, sources }] }
  ```
- Item keys come from a fixed list (oil_change, spark_plugs, timing_belt, brake_fluid, …), so every schedule lines up with the timeline, reminders and logged services.
- Saved to `schedule_items` with sources and a generated date. Regenerated only on request or when the model/prompt version changes.

**Step 2: apply it to the user's car** (code, not AI).
- Due/overdue status is simple math: last service for each item (from logged services or app receipts) + interval vs. current mileage and date.
- Normal vs severe interval chosen from the driving profile (rideshare defaults to severe).
- This keeps "due now" instant, free to compute, and the same every time.

**Step 3: explain it** (AI, optional).
- A short personalized note on the dashboard ("You're 4,000 miles past the plug interval; that's a common cause of misfire codes on this engine"), generated from the computed status, not from scratch.

### 4.2 Code lookup

**Step 1: base analysis per code + vehicle configuration** (AI, cached).
- Input: code, year/make/model/engine.
- Claude (with the same restricted web search: OEM bulletins, NHTSA complaints/recalls, reputable repair references) returns:
  ```
  { code, title, plain_english, system,
    urgency: "now"|"soon"|"optional", urgency_reason,
    drive_safety: "stop"|"caution"|"ok",
    causes: [{ name, likelihood: "high"|"medium"|"low",
               parts_cost_low, parts_cost_high, labor_hours, why }],
    check_first: [string], ask_the_shop: [string],
    related_schedule_keys: [string], sources:[url], confidence }
  ```
- Generic codes (P0xxx) also get a vehicle-independent version that powers the public `/codes/:code` SEO pages.

**Step 2: personalize** (AI, small call, per lookup).
- Feed in the cached base analysis + the user's mileage, overdue schedule items, recent services and other active codes. Claude re-ranks causes and writes "check first" for this specific car.
- If a related schedule item is overdue, it leads the card (the spark plug insight).

**Prices.** The AI supplies parts-cost ranges and **labor hours**; the dollar range is computed in code as labor hours × a labor-rate table (independent vs dealer, by region; dealer default $200–$350/hr). This makes prices explainable ("1.5 hrs at $140–$180/hr") and easy to adjust without re-running the AI.

### 4.3 Symptom helper (chat)
Grounded in the vehicle, mileage, service history, active codes and their cached analyses. System prompt enforces the "lead, not a verdict" tone and always ends with a next step. Responses stream.

### 4.4 Guardrails
- **Hard-coded safety rules** that don't depend on AI output: flashing check-engine light, brake warnings, overheating, oil pressure, fuel smell → "stop driving / get it checked now" banner.
- Every AI result stores its sources, model, prompt version and generation date. No sources or low confidence → shown with "verify in your owner's manual" styling, never as a confident answer.
- Structured outputs with a fixed schema, validated server-side before saving or display.
- **Accuracy test set before launch:** ~50 popular vehicle configs with known OEM schedules and ~100 common codes with known answers. Run it on every prompt or model change. Hand-review the top ~100 configs by traffic (they will cover most users).
- "Report a problem" on every AI card feeds a review queue.

### 4.5 Model and cost
- Model: `claude-opus-5-5` for schedule research and code analysis (accuracy matters most, and results are cached so each runs rarely). Measure whether a cheaper model (e.g. `claude-haiku-5-5`) holds accuracy on the test set for the per-lookup personalization and chat, and switch only if it does.
- Cost is driven by cache misses, not traffic: popular cars and codes are researched once and served to everyone after. Use prompt caching for the shared system prompts. Track cost per feature from day one.
- Pre-generate schedules for the top few hundred vehicle configs before launch so most users never wait.

### 4.6 Other data sources
| Need | Source | Phase | Notes |
|---|---|---|---|
| VIN → year/make/model/trim/engine | **NHTSA vPIC** (free) | 1 | No key. Gives the exact config key the AI cache needs. |
| Recalls | **NHTSA Recalls API** (free) | 1 | Show open recalls on the dashboard; also fed to code analysis. |
| Cross-check for AI results | CarMD (optional) | Later | No longer the core data source. Could spot-check AI schedules/costs on a sample, or be dropped. |
| OEM diagnostic flowcharts | MOTOR | Later | Enterprise pricing; only if AI accuracy on the test set isn't good enough for some makes. |
| Live odometer | Smartcar | Later / optional | ~$1.99/vehicle/mo is too much for free users; possible paid tier or insurer-funded. |

### Mileage record (needed for InsureProof)
Each reading stores: value, unit, **source** (`receipt` > `odometer_photo` > `manual`), date taken, and a link to the source document. App captures carry photo hashes; web entries are marked `manual` (weakest proof). Annualized mileage is shown only once there are ≥2 readings at least ~30 days apart.

---

## 5. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Website | **Next.js (App Router) + TypeScript** | SSR for public SEO code pages; one codebase for app pages + marketing. |
| Styling | Tailwind with the tokens above as CSS variables | Dark/light themes from one token set; tokens exported for the app. |
| Mobile app (separate) | Native app (e.g. Expo / React Native) | Owns photo scanning; talks to the same API. |
| API | Shared backend used by web and app | One source of truth for vehicles, readings, services, AI results. |
| AI | Claude API via the official TypeScript SDK; structured outputs + web search tool with allowed domains | See section 4. |
| Jobs | Queue for AI generation (schedule builds, code analyses) and reminder emails | AI calls are async with a progress state; retries and cost logging in one place. |
| Database | Postgres (e.g. Supabase or Neon) + row-level security | Relational fits vehicles, readings, services, codes; JSONB for AI payloads. |
| Auth | Email magic link + Google/Apple sign-in, shared with the app | Let people try a code lookup without an account. |
| Notifications | Email from the web; push from the app | Reminders for "due soon" and the renewal-window mileage nudge. |
| Analytics | Privacy-respecting product analytics | Funnel: add car → first "due now" → first code lookup → app install. |

### Core data model
```
users(id, email, state, policy_renewal_date?, insurance_opt_in)
vehicles(id, user_id, vin?, year, make, model, trim, engine, config_key, use_type: personal|rideshare, driving_profile)
mileage_readings(id, vehicle_id, value, unit, source, taken_at, document_id?)
documents(id, vehicle_id, type, storage_key, sha256, extracted_json, confirmed_at)   -- written by the app
service_events(id, vehicle_id, date, odometer, shop_name?, document_id?)
service_items(id, service_event_id, schedule_item_key?, desc, cost)
schedule_items(config_key, item_key, interval_miles, interval_months, severe_*, notes, sources, confidence, ai_run_id)
code_analyses(code, config_key, payload, sources, confidence, ai_run_id)            -- cache
code_lookups(id, vehicle_id, code, looked_up_at, personalized_payload, analysis_key)
estimates(id, vehicle_id, document_id?, line_items, triage_json)
labor_rates(region, shop_type, low, high)
ai_runs(id, task, model, prompt_version, input_tokens, output_tokens, cost, created_at)
```

---

## 6. Build phases

**Phase 1: MVP website (vehicle + AI schedule + AI code lookup)**
- Add vehicle (VIN or YMM), manual mileage and service entry
- AI schedule engine + cache, pre-generated for top vehicle configs
- Maintenance dashboard + mileage timeline
- Recalls (NHTSA)
- AI code lookup with triage card, public `/codes/:code` SEO pages
- Accuracy test set + "How we got this" + report-a-problem
- Accounts, reminder emails
- Design system v1 (tokens, type, components: tag, card, timeline, big-number)
- *Done when:* a new user adds a popular car and sees a correct "due now" list in under 60s; a cached code lookup returns in under 3s; the test set passes the agreed accuracy bar.

**Phase 2: Connect the app + deeper help**
- App captures (receipts, odometer, estimates, scan printouts) flow into web history, mileage and code lookup
- Estimate triage on the web (app-scanned or typed)
- Symptom helper (chat)
- Mileage history + annualized estimate (≥2 readings)

**Phase 3: Handoff + insurance**
- "Send to a trusted independent shop / mobile mechanic" (lead routing)
- Renewal-aware nudge 30–45 days before the policy date
- InsureProof / InsureSave opt-in handoff (CA verified-mileage flow; rideshare-gap flow for gig drivers)

---

## 7. Segments in the UI
- **General owners:** reminders tied to oil-change intervals naturally produce a reading every 3–6 months.
- **Rideshare / gig drivers:** a `use_type = rideshare` toggle switches to severe-service intervals, adds a Jan 1 odometer prompt and a business-miles log, and points the insurance handoff to the **rideshare coverage gap** (endorsement/policy), not a low-mileage discount.

---

## 8. Trust, privacy, compliance
- Insurance sharing is **explicit opt-in**, per handoff, with a plain list of what is shared (readings + dates + source documents).
- Photos (from the app) are stored privately; EXIF location stripped from anything shared.
- AI-generated content is labeled as such, with sources, and the disclaimer "informational, not a diagnosis."
- Lead-gen to insurers is regulated (state producer licensing, TCPA consent for calls/SMS, CCPA in California): get counsel review before phase 3.

---

## 9. Open questions
1. **Monetization list is unfinished** in the brief (the third bullet is blank). Any other model in mind (e.g. premium tier, shop subscriptions)?
2. Launch geography: California only (for the InsureProof tie-in) or US-wide? This also sets the first labor-rate regions.
3. Accuracy bar: what share of the test set must match the OEM schedule before launch (e.g. 95% of items within the stated interval)?
4. Brand name: is "Hood Inspector" the product name or a working title? It affects the logo and accent color.
5. Does the website or the app ship first? If the app ships first, the website's phase 1 should include viewing app captures.
