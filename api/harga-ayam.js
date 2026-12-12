import { COMMODITIES, UpstreamError, cacheSecondsFor, fetchDay, fetchSummary, todayWib } from '../server/bapanas.js';

const MAX_HISTORY_DAYS = 400;

function send(res, status, body, cacheSeconds = 0) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    cacheSeconds > 0
      ? `public, max-age=0, s-maxage=${cacheSeconds}, stale-while-revalidate=86400`
      : 'no-store'
  );
  res.end(JSON.stringify(body));
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// GET /api/harga-ayam?type=summary
// GET /api/harga-ayam?type=day&komoditas=13&date=2026-12-11
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  const url = new URL(req.url, 'http://localhost');
  const type = url.searchParams.get('type') || 'summary';

  try {
    if (type === 'summary') {
      return send(res, 200, await fetchSummary(), 1800);
    }

    if (type === 'day') {
      const komoditas = url.searchParams.get('komoditas');
      const date = url.searchParams.get('date') || '';
      if (!COMMODITIES[komoditas]) return send(res, 400, { error: 'Komoditas tidak dikenal.' });
      if (!isValidDate(date)) return send(res, 400, { error: 'Format tanggal harus YYYY-MM-DD.' });

      const today = todayWib();
      const oldest = new Date(Date.now() - MAX_HISTORY_DAYS * 86400000).toISOString().slice(0, 10);
      if (date > today || date < oldest) return send(res, 400, { error: 'Tanggal di luar jangkauan.' });

      return send(res, 200, await fetchDay(komoditas, date), cacheSecondsFor(date));
    }

    return send(res, 400, { error: 'Parameter type harus summary atau day.' });
  } catch (error) {
    const status = error instanceof UpstreamError ? error.status : 500;
    if (status === 429) res.setHeader('Retry-After', '10');
    return send(res, status, { error: error.message || 'Gagal mengambil data harga.' });
  }
}
