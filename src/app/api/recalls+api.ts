// Pass-through to NHTSA's public recalls API for the web build (NHTSA sends no CORS headers).
// Phones call NHTSA directly. Only year, make and model are forwarded.

const NHTSA = 'https://api.nhtsa.gov/recalls/recallsByVehicle';

export async function GET(request: Request): Promise<Response> {
  const q = new URL(request.url).searchParams;
  const year = q.get('modelYear') ?? '';
  const make = (q.get('make') ?? '').slice(0, 40);
  const model = (q.get('model') ?? '').slice(0, 60);
  if (!/^(19|20)\d{2}$/.test(year) || !make.trim() || !model.trim()) {
    return Response.json({ error: 'bad_request' }, { status: 400 });
  }
  try {
    const res = await fetch(`${NHTSA}?make=${encodeURIComponent(make)}&model=${encodeURIComponent(model)}&modelYear=${year}`);
    // NHTSA answers an unknown model with HTTP 400 and an empty results list.
    const json = await res.json().catch(() => null);
    if (!Array.isArray(json?.results)) return Response.json({ error: 'upstream' }, { status: 502 });
    return Response.json({ results: json.results }, { headers: { 'Cache-Control': 'public, max-age=86400' } });
  } catch {
    return Response.json({ error: 'upstream' }, { status: 502 });
  }
}
