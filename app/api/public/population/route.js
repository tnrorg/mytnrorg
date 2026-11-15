import { ok, fail } from '@/lib/api';
import { getPublishedPopulation } from '@/lib/populationServer';

/* Published Roundu population figures.
 *
 *   GET /api/public/population              → the current published dataset
 *   GET /api/public/population?dataset=<id> → a specific published dataset
 *
 * Only ever published data (see lib/populationServer.js). Cached at the edge
 * for five minutes: these figures change when an admin publishes a new
 * dataset, which is a rare event, not per request.
 */
export const revalidate = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req) {
  const id = new URL(req.url).searchParams.get('dataset');
  if (id && !UUID.test(id)) return fail('BAD_DATASET', 400, { message: 'Unknown dataset.' });
  try {
    const data = await getPublishedPopulation(id || null);
    if (id && !data.dataset) return fail('NOT_FOUND', 404, { message: 'That dataset is not published.' });
    return ok(data, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
  } catch {
    return fail('UNAVAILABLE', 503, { message: 'Population statistics are temporarily unavailable.' });
  }
}
