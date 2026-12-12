// Client side of the Bursa Harga Ayam page. Data comes from /api/harga-ayam,
// which proxies and caches the public Panel Harga of Badan Pangan Nasional.

const ENDPOINT = '/api/harga-ayam';
const CONCURRENCY = 3;
const MAX_ATTEMPTS = 4;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(params, signal) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const res = await fetch(`${ENDPOINT}?${new URLSearchParams(params)}`, { signal });
    if (res.ok) return res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) {
      let message = `Gagal memuat data (${res.status}).`;
      try {
        message = (await res.json()).error || message;
      } catch {
        // keep the generic message
      }
      throw new Error(message);
    }
    const retryAfter = Number(res.headers.get('Retry-After')) || 0;
    await wait(Math.max(retryAfter * 1000, 1500 * attempt));
  }
  return null;
}

export function fetchSummary(signal) {
  return getJson({ type: 'summary' }, signal);
}

/** Calendar dates (YYYY-MM-DD, WIB) from `days` days ago up to today. */
export function recentDates(days) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' });
  const now = Date.now();
  return Array.from({ length: days + 1 }, (_, i) => fmt.format(new Date(now - (days - i) * 86400000)));
}

/**
 * Loads one commodity's daily data for the given dates with limited concurrency.
 * Days that fail are skipped so a single bad day does not break the chart.
 */
export async function fetchHistory(komoditasId, dates, { signal, onProgress } = {}) {
  const results = new Array(dates.length).fill(null);
  let next = 0;
  let done = 0;

  async function worker() {
    while (next < dates.length) {
      const index = next;
      next += 1;
      try {
        results[index] = await getJson({ type: 'day', komoditas: komoditasId, date: dates[index] }, signal);
      } catch (error) {
        if (error.name === 'AbortError') throw error;
        results[index] = null;
      }
      done += 1;
      onProgress?.(done, dates.length);
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, dates.length) }, worker));
  return results.filter((day) => day && day.national);
}

export const STATUS_TONE = {
  Aman: 'ok',
  Waspada: 'warn',
  Intervensi: 'alert',
};
