// Data for the Bursa Harga Ayam page, read straight from the public Panel Harga of
// Badan Pangan Nasional (https://panelharga.badanpangan.go.id).
//
// The browser calls Bapanas directly because Bapanas only answers Indonesian IP addresses,
// so a Vercel function (US/Singapore) cannot reach it. Past days are cached in localStorage
// to stay well under Bapanas' limit of 60 requests per minute per IP.

const API = 'https://api-panelhargav2.badanpangan.go.id/api/front';
const CONCURRENCY = 3;
const MAX_ATTEMPTS = 5;
const TIMEOUT_MS = 25000;
const CACHE_PREFIX = 'rjm-bursa:v1:';
const CACHE_KEEP_DAYS = 60;

// level_harga_id: 1 = produsen, 3 = konsumen.
export const COMMODITIES = {
  13: { level: 1, name: 'Ayam Ras Pedaging (Hidup)', short: 'Ayam Hidup', levelName: 'Produsen' },
  35: { level: 3, name: 'Daging Ayam Ras', short: 'Daging Ayam', levelName: 'Konsumen' },
  36: { level: 3, name: 'Telur Ayam Ras', short: 'Telur Ayam', levelName: 'Konsumen' },
};

export const STATUS_TONE = {
  Aman: 'ok',
  Waspada: 'warn',
  Intervensi: 'alert',
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const toNumber = (value) => {
  const n = Number(String(value ?? '').replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

const wibFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' });
const todayWib = () => wibFormat.format(new Date());
const daysAgoWib = (n) => wibFormat.format(new Date(Date.now() - n * 86400000));

async function getJson(path, params, signal) {
  const url = `${API}/${path}?${new URLSearchParams(params)}`;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
    const onAbort = () => timeout.abort();
    signal?.addEventListener('abort', onAbort);
    let res = null;
    try {
      res = await fetch(url, { signal: timeout.signal, headers: { Accept: 'application/json' } });
    } catch (error) {
      if (signal?.aborted) throw error;
      res = null; // network error or timeout: retry
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }

    if (res?.ok) {
      const body = await res.json();
      if (body?.status !== 'success') throw new Error(body?.message || 'Data Bapanas tidak tersedia.');
      return body;
    }

    const retryable = !res || res.status === 429 || res.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) {
      throw new Error(
        res ? `Bapanas membalas status ${res.status}.` : 'Server Bapanas tidak merespons. Coba lagi nanti.'
      );
    }
    const retryAfter = Number(res?.headers.get('Retry-After')) || 0;
    const backoff = res?.status === 429 ? 10000 * attempt : 1500 * attempt;
    await wait(Math.max(retryAfter * 1000, backoff));
  }
  return null;
}

// ---- localStorage cache -------------------------------------------------------------

function cacheTtlMs(isoDate) {
  if (isoDate >= todayWib()) return 30 * 60 * 1000;
  if (isoDate === daysAgoWib(1)) return 6 * 3600 * 1000;
  return Infinity; // older days no longer change
}

function readCache(key, isoDate) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const { savedAt, value } = JSON.parse(raw);
    if (Date.now() - savedAt > cacheTtlMs(isoDate)) return null;
    return value;
  } catch {
    return null;
  }
}

function writeCache(key, value) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ savedAt: Date.now(), value }));
  } catch {
    // storage full or blocked: data still shows, it just is not cached
  }
}

function pruneCache() {
  try {
    const oldest = daysAgoWib(CACHE_KEEP_DAYS);
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i);
      if (!key?.startsWith(CACHE_PREFIX)) continue;
      const date = key.split(':').pop();
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date < oldest) localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

// ---- public API ---------------------------------------------------------------------

/** Today's and the previous day's national price for every Bursa commodity. */
export async function fetchSummary(signal) {
  const [produsen, konsumen] = await Promise.all([
    getJson('harga-pangan-informasi', { level_harga_id: 1 }, signal),
    getJson('harga-pangan-informasi', { level_harga_id: 3 }, signal),
  ]);
  const all = [...(produsen.data || []), ...(konsumen.data || [])];
  const items = Object.entries(COMMODITIES).map(([id, meta]) => {
    const row = all.find((r) => Number(r.id) === Number(id)) || {};
    return {
      komoditasId: Number(id),
      ...meta,
      today: toNumber(row.today),
      yesterday: toNumber(row.yesterday),
    };
  });
  return { fetchedAt: new Date().toISOString(), items };
}

/** National average and per-province prices for one commodity on one day. */
export async function fetchDay(komoditasId, isoDate, signal) {
  const commodity = COMMODITIES[komoditasId];
  if (!commodity) throw new Error('Komoditas tidak dikenal.');
  const cacheKey = `${komoditasId}:${isoDate}`;
  const cached = readCache(cacheKey, isoDate);
  if (cached) return cached;

  const body = await getJson(
    'harga-peta-provinsi',
    {
      level_harga_id: commodity.level,
      komoditas_id: komoditasId,
      period_date: isoDate.split('-').reverse().join('/'), // DD/MM/YYYY
    },
    signal
  );
  const detail = body.detail || {};
  const day = {
    date: isoDate,
    komoditasId: Number(komoditasId),
    national: toNumber(detail.hargaratarata),
    hap: toNumber(detail.hpp_hap),
    status: detail.status_map || null,
    provinces: (Array.isArray(body.data) ? body.data : [])
      .map((p) => ({
        id: p.province_id,
        name: p.province_name,
        price: toNumber(p.rata_rata_geometrik),
        status: p.status_map || null,
      }))
      .filter((p) => p.price)
      .sort((a, b) => b.price - a.price),
  };
  if (day.national) writeCache(cacheKey, day);
  return day;
}

/** Calendar dates (YYYY-MM-DD, WIB) from `days` days ago up to today. */
export function recentDates(days) {
  return Array.from({ length: days + 1 }, (_, i) => daysAgoWib(days - i));
}

/**
 * Loads one commodity's daily data for the given dates with limited concurrency.
 * The newest days are fetched first, and `onProgress(done, total, daysSoFar)` lets the
 * page show today's prices before the older chart points arrive.
 * Days that fail are skipped so a single bad day does not break the chart.
 */
export async function fetchHistory(komoditasId, dates, { signal, onProgress } = {}) {
  pruneCache();
  const results = new Array(dates.length).fill(null);
  const collected = () => results.filter((day) => day && day.national);
  let next = dates.length - 1;
  let done = 0;
  let failures = 0;
  let lastError = null;

  async function worker() {
    while (next >= 0) {
      const index = next;
      next -= 1;
      try {
        results[index] = await fetchDay(komoditasId, dates[index], signal);
      } catch (error) {
        if (signal?.aborted) throw error;
        failures += 1;
        lastError = error;
      }
      done += 1;
      onProgress?.(done, dates.length, collected());
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, dates.length) }, worker));
  const days = collected();
  if (!days.length && failures) throw lastError;
  return days;
}
