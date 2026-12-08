// POST /api/schedule  { year, make, model }  ->  { items, clarify, profile, confidence, notes, model }
// Runs on the server (EAS Hosting) so the Anthropic API key never ships in the app.
// Set ANTHROPIC_API_KEY as a "sensitive" EAS environment variable (see README).

import Anthropic from '@anthropic-ai/sdk';

import { DRIVETRAIN_CHOICES, ENGINE_CHOICES, TRANSMISSION_CHOICES } from '@/lib/priority/profile';

const MODEL = 'claude-opus-5-5';

const ITEM_KEYS = [
  'oil_change', 'tire_rotation', 'engine_air_filter', 'cabin_air_filter', 'brake_fluid', 'coolant',
  'spark_plugs', 'transmission_fluid', 'timing_belt', 'drive_belt', 'differential_fluid',
  'transfer_case_fluid', 'brake_inspection', 'valve_adjustment', 'fuel_filter', 'other',
] as const;

// The priority engine's option labels. The model picks one per part, or null when it varies by trim.
const PARTS = {
  engine: ENGINE_CHOICES.map((o) => o.label),
  transmission: TRANSMISSION_CHOICES.map((o) => o.label),
  drivetrain: DRIVETRAIN_CHOICES.map((o) => o.label),
};
const choice = (labels: string[]) => ({ anyOf: [{ type: 'string', enum: labels }, { type: 'null' }] });

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['recognized', 'items', 'clarify', 'profile', 'confidence', 'notes'],
  properties: {
    recognized: { type: 'boolean', description: 'false if this year/make/model is not a real vehicle you know' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['key', 'name', 'interval_miles', 'interval_months', 'required', 'note'],
        properties: {
          key: { type: 'string', enum: ITEM_KEYS },
          name: { type: 'string' },
          interval_miles: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
          interval_months: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
          required: { type: 'boolean', description: 'true for a manufacturer-required replacement/change; false for inspections, rotations and other suggested items' },
          note: { type: 'string' },
        },
      },
    },
    clarify: {
      description: 'One question for the owner when required services differ between versions of this vehicle and the details given do not settle it; otherwise null',
      anyOf: [
        { type: 'null' },
        {
          type: 'object',
          additionalProperties: false,
          required: ['question', 'options'],
          properties: { question: { type: 'string' }, options: { type: 'array', items: { type: 'string' } } },
        },
      ],
    },
    profile: {
      type: 'object',
      additionalProperties: false,
      required: ['engine', 'transmission', 'drivetrain'],
      properties: { engine: choice(PARTS.engine), transmission: choice(PARTS.transmission), drivetrain: choice(PARTS.drivetrain) },
    },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    notes: { type: 'string' },
  },
} as const;

const SYSTEM = `You provide manufacturer-recommended maintenance schedules for passenger vehicles sold in the United States.
Give the schedule for NORMAL driving conditions, as printed in the owner's manual or the manufacturer's maintenance guide (for cars with an oil-life monitor, give the typical interval it produces and say so in the note).
Rules:
- Mark each item "required" or not. Required means the manufacturer's maintenance schedule calls for replacing or changing it at a set interval (oil and filter, spark plugs, filters, fluids, belts, and model-specific items such as diesel fuel filters or DEF/AdBlue filters). Not required: inspections ("inspect", "check"), tire rotations, top-offs, items only for severe/special conditions, and dealer recommendations. Owners rely on this to tell required work from upsells, so be strict.
- Always include one "brake_inspection" item named "Inspect brakes (pads and rotors)", with required false. Brake pads wear rather than having a set life, so use the manufacturer's interval for brake pads: a stated pad replacement interval if there is one, otherwise the schedule's interval for inspecting the brake pads/linings and rotors. In its note say which one it is (e.g. "Pad inspection interval in the maintenance guide").
- Only include recurring service items with a stated interval. Use the item keys provided; use "other" only for a manufacturer-specific item, and name it clearly.
- interval_miles and interval_months are the manufacturer's intervals. Use null when the manufacturer gives no interval of that kind.
- Do not invent intervals. If you are not sure of this specific vehicle, give the schedule you are confident applies to its model line and engine, lower the confidence, and explain in notes.
- Use the engine and owner's answers if given. If the REQUIRED services differ between versions of this vehicle (gas vs diesel, engine size, hybrid, 2WD vs 4WD/AWD, manual vs automatic) and the details given don't settle it, set clarify to ONE short plain-English question with 2-4 short answer options (e.g. "Gas or diesel engine?" with ["Gas", "Diesel"]), and return the items for the most common version. Otherwise clarify is null. Never ask about something already answered.
- In "profile", pick the option that fits this vehicle's engine, transmission and drivetrain. Prefer a specific option (e.g. "Nissan/Jatco CVT") over a generic one when it applies; use the generic option ("Conventional automatic (other)", "AWD (other)") when no specific one does. Use null when it varies between versions and the details given don't settle it. Never guess.
- If the year/make/model is not a real vehicle, set recognized to false and return no items.
- Keep each note under 15 words. Keep notes (overall) under 40 words; mention that owners should confirm against their owner's manual.`;

type Item = { key: string; name: string; interval_miles: number | null; interval_months: number | null; required: boolean; note: string };
type Part = keyof typeof PARTS;
type Result = { recognized: boolean; items: Item[]; clarify: { question: string; options: string[] } | null; profile: Record<Part, string | null>; confidence: 'high' | 'medium' | 'low'; notes: string };

const clean = (s: unknown, max: number) => (typeof s === 'string' ? s.trim().slice(0, max) : '');
const okInterval = (n: unknown, max: number) => n === null || (Number.isInteger(n) && (n as number) > 0 && (n as number) <= max);

function valid(r: Result): boolean {
  const c = r.clarify;
  if (c !== null && (typeof c?.question !== 'string' || !Array.isArray(c.options) || c.options.length < 2 || c.options.length > 4 || !c.options.every((o) => typeof o === 'string'))) return false;
  const p = r.profile;
  if (!p || typeof p !== 'object' || !(Object.keys(PARTS) as Part[]).every((k) => p[k] === null || PARTS[k].includes(p[k] as string))) return false;
  return typeof r.recognized === 'boolean' && Array.isArray(r.items) && r.items.length <= 30 &&
    r.items.every((i) => ITEM_KEYS.includes(i.key as (typeof ITEM_KEYS)[number]) && typeof i.name === 'string' &&
      okInterval(i.interval_miles, 300_000) && okInterval(i.interval_months, 240) && typeof i.required === 'boolean' && (i.interval_miles !== null || i.interval_months !== null));
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }
  const year = clean(body.year, 4);
  const make = clean(body.make, 40);
  const model = clean(body.model, 60);
  const engine = clean(body.engine, 60);
  const details = (Array.isArray(body.details) ? body.details : []).slice(0, 5).map((d) => clean(d, 120)).filter(Boolean);
  if (!/^(19[89]\d|20\d\d)$/.test(year) || !make || !model) {
    return Response.json({ error: 'need_year_make_model' }, { status: 400 });
  }
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: 'not_configured' }, { status: 503 });

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // if the main model declines, the API retries on a fallback model
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{
        role: 'user',
        content: [`Vehicle: ${year} ${make} ${model}`, engine && `Engine: ${engine}`, ...details.map((d) => `Owner answered: ${d}`)].filter(Boolean).join('\n'),
      }],
    });
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
      return Response.json({ error: 'no_answer' }, { status: 502 });
    }
    const text = response.content.find((b) => b.type === 'text');
    const result = JSON.parse(text && 'text' in text ? text.text : '') as Result;
    if (!valid(result)) return Response.json({ error: 'invalid_answer' }, { status: 502 });
    if (!result.recognized) return Response.json({ error: 'unknown_vehicle' }, { status: 404 });
    return Response.json({
      items: result.items.map((i) => ({ key: i.key, name: clean(i.name, 60), intervalMiles: i.interval_miles, intervalMonths: i.interval_months, required: i.required, note: clean(i.note, 120) || undefined })),
      clarify: result.clarify ? { question: clean(result.clarify.question, 120), options: result.clarify.options.map((o) => clean(o, 40)).filter(Boolean) } : null,
      profile: { engine: result.profile.engine ?? undefined, transmission: result.profile.transmission ?? undefined, drivetrain: result.profile.drivetrain ?? undefined },
      confidence: result.confidence,
      notes: clean(result.notes, 300),
      model: response.model,
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: 'busy' }, { status: 503 });
    if (e instanceof SyntaxError) return Response.json({ error: 'invalid_answer' }, { status: 502 });
    return Response.json({ error: 'lookup_failed' }, { status: 502 });
  }
}
