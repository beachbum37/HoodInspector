# Hood Inspector: website build plan

Status: draft v0.4 (2026-12-04). Covers product scope, visual design system, information architecture, the AI engine, and a phased build order.

> **On hold (2026-12-04).** Focus has moved to the odometer-scanning app in this repository (see `README.md`). This plan is kept for the code-lookup and maintenance features.

**Scope of this document: the website.** The companion mobile app handles all photo scanning (odometer, receipts, shop estimates, scan printouts). Both share one backend, so anything the app captures shows up on the website.

**Decisions so far**
| Decision | Answer |
|---|---|
| Name | **Hood Inspector** (final) |
| Market | US-wide |
| Audience | Consumers, not dealers |
| Ships first | **The app** (runs the first test with photos). The website follows, focused on code checking. |
| Shop handoff | An existing shop / mobile-mechanic network, not our own directory |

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

## 2. Positioning and business model

### Where we win (and where we don't)
| Competitor | What they own | Implication for us |
|---|---|---|
| **CARFAX Car Care** (50M+ users, free, 90k+ shop partners, GEICO white-label, dealer loyalty program) | Maintenance reminders and service history at scale | **Reminders are a commodity.** We can't win on "never miss an oil change." The schedule is supporting context, not the headline. |
| Drivvo | Fuel economy / expense tracking | Not a direct threat. |
| Xtime, myKaarma, DMS reminder tools | Dealer-side service scheduling | Dealers already have tools; a consumer product that sends people to independents is our opening, not theirs. |
| RepairSolutions2, CarMD, code dictionaries | "What does P0420 mean?" | Generic definitions are a commodity too. Our difference is the answer **for this car, at this mileage, with this history, with a fair price.** |

**The gap nobody owns: the decision moment.** "The shop says I need $1,400 of work; what actually has to happen today, and what should it cost?" Every screen should push toward that moment. The schedule and code lookup feed it; they aren't the product on their own.

So the website leads with **"Is this repair really necessary?"**, not "track your maintenance." The landing page, the SEO code pages and the dashboard all point to the triage card and the shop handoff.

### Consumer, not dealer (decided)
The independent-shop handoff and "what can wait" triage both work against a dealer's interests, so a dealer reskin can't share this product's core. **Start consumer-only.** If a dealer version comes later, the data says build it around prepaid service bundles (87% retention vs 58%), not reminders, since dealer retention collapses with vehicle age (~56% in year 1 → ~22% in year 4). Those aging-out owners are exactly our consumer audience.

### Revenue, and where each one appears in the UI
| Revenue line | Where it shows up | Phase | Notes |
|---|---|---|---|
| **Repair leads** to independent shops / mobile mechanics | "Send to a trusted shop" on every triage card and estimate | 1 | This is the first test's success metric. Through an existing shop / mobile-mechanic network (decided). Candidates to evaluate: RepairPal (certified shop network), Openbay (shop marketplace), Wrench and YourMechanic (mobile). Confirm each one's referral/API terms and US coverage. |
| **Insurance leads** (InsureSave / InsureProof) | Account → "Check if you're overpaying"; renewal-window nudge; rideshare-gap prompt | 3 (test interest in 1) | US-wide: the verified low-mileage angle is strongest in California (mandatory rating factor). Elsewhere, lead with general quote comparison and the rideshare coverage gap, which applies in every state. |
| **Mobile repair** | Shown as a handoff option next to shops | 1–2 | Referral/marketplace partner only; we don't run technicians. |
| **Sell / trade-in timing leads** to dealers | Schedule view, when a big-ticket milestone is ~5k miles away (timing belt, transmission service, 100k service): "This service runs $X. Here's what your car is worth today." | 2 | The AI schedule already knows these milestones and their costs, so this is a natural add-on. Keep it informational, never pushy. |
| **Extended warranty leads** | Not shown | Hold | Lucrative but the category has a poor reputation, and it conflicts with "we tell you what you *don't* need." Revisit only with a vetted partner and clear labeling, after trust is established. |

### Launch segment
US-wide launch. Recommendation: **build for general consumers, go after rideshare drivers on purpose.**
- General consumers come in for free through SEO: every code page ("P0420 Honda Civic 2016") is a landing page, and that traffic scales nationally.
- Rideshare drivers are the sharpest early segment: high mileage means frequent service decisions, downtime costs them income, and the rideshare insurance gap is a strong lead in every state. Give them their own landing page and targeted acquisition from day one.
- The California low-mileage insurance flow is a feature for one state, not the launch story.

### First test (what phase 1 must prove)
The brief's test: *scan or estimate → items sorted Now / Soon / Optional with a fair price → "send to trusted shop" → measure how many go on to a shop handoff or insurance quote.*

**The app runs this test first** (photo of the scan or estimate in). The website's version uses typed codes and follows once the app has proved the flow. Track for both:
- Started triage → saw results → clicked "Send to trusted shop" → shop confirmed contact
- Clicked an insurance prompt → started a quote
- Time from landing to triage result (target: under 90 seconds without an account)

---

## 3. Visual direction (from the three galleries)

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

## 4. Information architecture

```
/                         Landing (logged-out): "Is this repair really necessary?" + code/estimate entry box, no account needed
/garage                   List of saved vehicles (most users: 1)
/v/:id                    Vehicle home = Maintenance dashboard
/v/:id/schedule           Full schedule (timeline + list)
/v/:id/codes              Code lookup + history of looked-up codes
/v/:id/codes/:code        Code detail (triage card)
/v/:id/estimate/:eid      Estimate triage (estimates scanned in the app, or typed here)
/v/:id/history            Service + mileage log (app captures + manual entries)
/v/:id/ask                Symptom helper (chat)
/check                    Logged-out triage: enter codes or estimate lines + vehicle, get results (the first test)
/rideshare                Landing page for rideshare / gig drivers
/shops                    Send to a trusted independent shop / mobile mechanic (partner network)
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
  - CTA: **Send to a trusted shop** · *Ask a follow-up* (symptom helper)
- When several codes are entered together, the AI looks at them as a set (e.g. multiple misfires plus a lean code point to a shared cause).

**D. Estimate triage**
- Estimates photographed in the app show up here; on the web, the user can also type or paste line items.
- Each line tagged Now / Soon / Optional with a fair-price range and "why."
- Totals: "Must do today: $___ · Can wait: $___ · Optional: $___".
- Big readable layout for use at the counter.
- Primary CTA: **Send to a trusted shop** (sends the triage summary to a partner shop or mobile mechanic, who contacts the user). Secondary: *Ask a follow-up*.

**E. Logged-out triage (`/check`, the first test)**
- One box: "Enter your codes or paste your estimate," plus year/make/model/mileage. No account.
- Shows the triage card / estimate breakdown, then "Send to a trusted shop" and "Save this car" (account creation happens *after* the value, not before).

---

## 5. AI engine (drives the schedule and code lookup)

The schedule and the code lookup are both AI-generated. To keep them accurate and affordable, the AI does the research and judgment, and plain code does the math. Generated results are cached and shared, so each car and each code is only researched once.

### 5.1 Maintenance schedule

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

### 5.2 Code lookup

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

### 5.3 Symptom helper (chat)
Grounded in the vehicle, mileage, service history, active codes and their cached analyses. System prompt enforces the "lead, not a verdict" tone and always ends with a next step. Responses stream.

### 5.4 Guardrails
- **Hard-coded safety rules** that don't depend on AI output: flashing check-engine light, brake warnings, overheating, oil pressure, fuel smell → "stop driving / get it checked now" banner.
- Every AI result stores its sources, model, prompt version and generation date. No sources or low confidence → shown with "verify in your owner's manual" styling, never as a confident answer.
- Structured outputs with a fixed schema, validated server-side before saving or display.
- **Vetting before launch:** see 5.7. The vetted answers become a test set that is re-run on every prompt or model change.
- "Report a problem" on every AI card feeds a review queue.

### 5.5 Model and cost
- Model: `claude-opus-5-5` for schedule research and code analysis (accuracy matters most, and results are cached so each runs rarely). Measure whether a cheaper model (e.g. `claude-haiku-5-5`) holds accuracy on the test set for the per-lookup personalization and chat, and switch only if it does.
- Cost is driven by cache misses, not traffic: popular cars and codes are researched once and served to everyone after. Use prompt caching for the shared system prompts. Track cost per feature from day one.
- Pre-generate schedules for the top few hundred vehicle configs before launch so most users never wait.

### 5.6 Other data sources
| Need | Source | Phase | Notes |
|---|---|---|---|
| VIN → year/make/model/trim/engine | **NHTSA vPIC** (free) | 1 | No key. Gives the exact config key the AI cache needs. |
| Recalls | **NHTSA Recalls API** (free) | 1 | Show open recalls on the dashboard; also fed to code analysis. |
| Cross-check for AI results | CarMD (optional) | Later | No longer the core data source. Could spot-check AI schedules/costs on a sample, or be dropped. |
| OEM diagnostic flowcharts | MOTOR | Later | Enterprise pricing; only if AI accuracy on the test set isn't good enough for some makes. |
| Live odometer | Smartcar | Later / optional | ~$1.99/vehicle/mo is too much for free users; possible paid tier or insurer-funded. |

### 5.7 Vetting the AI (before launch)
The app's first test (photo → triage) runs on the same AI engine as the website, so this vetting is needed whichever ships first. Do it once and both products use it. Vet **codes first**, because the first test depends on them; schedules can start smaller because they are supporting context.

**Codes: ~100 codes, reviewed by a mechanic**
- *Which codes:* the most common check-engine codes seen at retail scans (published "top codes / top repairs" lists, e.g. CarMD's annual Vehicle Health Index), then replaced over time by the codes the app actually sees.
- *Who:* an ASE-certified technician on contract. This needs real shop judgment (urgency, likely causes, fair price), which an owner's manual can't give.
- *How:* an internal review page shows each AI card with checkboxes: urgency right/wrong, top cause present in the top 3, anything missing or dangerous, price range plausible. Each code is checked as a generic answer plus spot-checks on 2–3 popular vehicles where the cause usually differs.
- *Pass bar (proposed):* urgency 100% correct on safety-critical codes (misfire with flashing light, overheating, brakes, oil pressure); the reviewer's top cause appears in the AI's top 3 for ≥90% of codes.
- *Effort:* about 10–15 minutes per code → roughly 20–25 hours of technician time.

**Schedules: start with ~25 vehicles, checked against the owner's manual**
- *Which vehicles:* the most common on US roads (full-size pickups, RAV4, CR-V, Camry, Civic, Equinox, Rogue, …), in their most common recent model years.
- *Who:* doesn't need a mechanic. The owner's manual maintenance schedule (free on most manufacturer owner sites) is the answer key, so you or an assistant can compare item by item.
- *How:* the same review page: for each item, interval matches / wrong / missing / extra.
- *Pass bar (proposed):* ≥95% of items match the manual's interval; nothing safety-related missing (brake fluid, timing belt).
- *Effort:* about 20–30 minutes per vehicle → roughly 10–12 hours for 25. Grow toward 100 as traffic shows which cars matter.
- Vehicles outside the vetted set show the schedule with "AI-generated: verify against your owner's manual" styling.

### Mileage record (needed for InsureProof; strongest in California)
Each reading stores: value, unit, **source** (`receipt` > `odometer_photo` > `manual`), date taken, and a link to the source document. App captures carry photo hashes; web entries are marked `manual` (weakest proof). Annualized mileage is shown only once there are ≥2 readings at least ~30 days apart.

---

## 6. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Website | **Next.js (App Router) + TypeScript** | SSR for public SEO code pages; one codebase for app pages + marketing. |
| Styling | Tailwind with the tokens above as CSS variables | Dark/light themes from one token set; tokens exported for the app. |
| Mobile app (separate) | Native app (e.g. Expo / React Native) | Owns photo scanning; talks to the same API. |
| API | Shared backend used by web and app | One source of truth for vehicles, readings, services, AI results. |
| AI | Claude API via the official TypeScript SDK; structured outputs + web search tool with allowed domains | See section 5. |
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
labor_rates(zip3, shop_type, low, high)                                             -- US-wide, by 3-digit ZIP
handoffs(id, vehicle_id, type: shop|mobile|insurance|trade_in, partner_id, payload, status, created_at)
ai_runs(id, task, model, prompt_version, input_tokens, output_tokens, cost, created_at)
```

---

## 7. Build phases

The app ships first. These are the **website's** phases, lined up with it.

**Phase 0: Shared engine (before the app launches)**
- AI code engine and AI schedule engine, cache, labor-rate table by 3-digit ZIP
- Vetting (5.7): ~100 codes by a technician, ~25 vehicle schedules against owner's manuals
- Shop / mobile-mechanic network partnership signed and integrated
- Funnel tracking

**Phase 1: Code-checking website (launches alongside or soon after the app)**
- Public `/codes/:code` pages (generic + per popular vehicle) built from the vetted engine. Search traffic takes months to build, so publishing early pays off.
- `/check`: typed codes + vehicle + mileage → triage card → **Send to a trusted shop**. No account needed.
- `/get-the-app` and app prompts on every page ("Scan your estimate with the app")
- "How we got this" + report-a-problem on every AI card
- Design system v1 (tokens, type, components: tag, card, big-number), shared with the app
- *Done when:* a visitor with no account gets a triage result in under 90 seconds; cached lookups return in under 3s; handoff rate is measured.

**Phase 2: Logged-in website (the app's data on the web)**
- Accounts shared with the app; garage, maintenance dashboard + mileage timeline, recalls
- App captures (receipts, odometer, estimates, scan printouts) show in history and triage
- Estimate triage on the web (app-scanned or typed)
- Symptom helper (chat); reminder emails
- Sell / trade-in timing prompt before big-ticket milestones
- Rideshare tools: Jan 1 odometer prompt, business-miles log

**Phase 3: Insurance**
- Renewal-aware nudge 30–45 days before the policy date
- InsureProof / InsureSave opt-in handoff: CA verified-mileage flow; rideshare-gap flow (all states); general quote comparison (all states)

---

## 8. Segments in the UI
- **General owners:** reminders tied to oil-change intervals naturally produce a reading every 3–6 months.
- **Rideshare / gig drivers:** a `use_type = rideshare` toggle switches to severe-service intervals, adds a Jan 1 odometer prompt and a business-miles log, and points the insurance handoff to the **rideshare coverage gap** (endorsement/policy), not a low-mileage discount.

---

## 9. Trust, privacy, compliance
- Insurance sharing is **explicit opt-in**, per handoff, with a plain list of what is shared (readings + dates + source documents).
- Photos (from the app) are stored privately; EXIF location stripped from anything shared.
- AI-generated content is labeled as such, with sources, and the disclaimer "informational, not a diagnosis."
- Insurance lead-gen is regulated **state by state** now that launch is US-wide (producer licensing or a licensed partner handling the quote, TCPA consent for calls/SMS, state privacy laws such as CCPA). Get counsel review before phase 3. Repair-shop leads are lighter but still need clear consent before sharing contact details.

---

## 10. Open questions
1. **Which shop network?** Pick one or two of RepairPal, Openbay, Wrench, YourMechanic to approach, based on their referral terms and coverage.
2. **Accuracy bars:** are the proposed pass bars in 5.7 right (100% urgency on safety codes, 90% top-3 cause, 95% schedule match)?
3. **Insurance outside InsureSave's states:** where InsureSave can't quote, do we send the lead to an outside licensed agency or lead buyer (outbound), or just not show the insurance prompt in those states?
