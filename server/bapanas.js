// Fetches chicken prices from the public Panel Harga of Badan Pangan Nasional (Bapanas).
// Source: https://panelharga.badanpangan.go.id — data per day, completed around 11:00 WIB.

const API = 'https://api-panelhargav2.badanpangan.go.id/api/front';
const USER_AGENT = 'RJMFinance/1.0 (+https://rjm-finance.vercel.app)';
const TIMEOUT_MS = 20000;

// Commodities offered by the Bursa page. level_harga_id: 1 = produsen, 3 = konsumen.
export const COMMODITIES = {
  13: { level: 1, key: 'ayam-hidup', name: 'Ayam Ras Pedaging (Hidup)', short: 'Ayam Hidup', levelName: 'Produsen' },
  35: { level: 3, key: 'daging-ayam', name: 'Daging Ayam Ras', short: 'Daging Ayam', levelName: 'Konsumen' },
  36: { level: 3, key: 'telur-ayam', name: 'Telur Ayam Ras', short: 'Telur Ayam', levelName: 'Konsumen' },
};

export class UpstreamError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
  } catch (error) {
    throw new UpstreamError(
      error.name === 'AbortError' ? 'Server Bapanas tidak merespons.' : 'Gagal menghubungi server Bapanas.',
      504
    );
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 429) throw new UpstreamError('Terlalu banyak permintaan ke Bapanas.', 429);
  if (!response.ok) throw new UpstreamError(`Bapanas membalas status ${response.status}.`);
  let body;
  try {
    body = await response.json();
  } catch {
    throw new UpstreamError('Respons Bapanas tidak bisa dibaca.');
  }
  if (body?.status !== 'success') throw new UpstreamError(body?.message || 'Data Bapanas tidak tersedia.');
  return body;
}

const toNumber = (value) => {
  const n = Number(String(value ?? '').replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

// "YYYY-MM-DD" -> "DD/MM/YYYY", the format the Bapanas endpoint expects.
const toBapanasDate = (iso) => iso.split('-').reverse().join('/');

/** National average and per-province prices for one commodity on one day. */
export async function fetchDay(komoditasId, isoDate) {
  const commodity = COMMODITIES[komoditasId];
  if (!commodity) throw new UpstreamError('Komoditas tidak dikenal.', 400);
  const params = new URLSearchParams({
    level_harga_id: String(commodity.level),
    komoditas_id: String(komoditasId),
    period_date: toBapanasDate(isoDate),
  });
  const body = await getJson(`${API}/harga-peta-provinsi?${params}`);
  const detail = body.detail || {};
  const provinces = (Array.isArray(body.data) ? body.data : [])
    .map((p) => ({
      id: p.province_id,
      name: p.province_name,
      price: toNumber(p.rata_rata_geometrik),
      status: p.status_map || null,
    }))
    .filter((p) => p.price)
    .sort((a, b) => b.price - a.price);

  return {
    date: isoDate,
    komoditasId: Number(komoditasId),
    national: toNumber(detail.hargaratarata),
    hap: toNumber(detail.hpp_hap),
    status: detail.status_map || null,
    provinces,
  };
}

/** Today's and the previous day's national price for every Bursa commodity, in two calls. */
export async function fetchSummary() {
  const [produsen, konsumen] = await Promise.all([
    getJson(`${API}/harga-pangan-informasi?level_harga_id=1`),
    getJson(`${API}/harga-pangan-informasi?level_harga_id=3`),
  ]);
  const all = [...(produsen.data || []), ...(konsumen.data || [])];
  const items = Object.entries(COMMODITIES).map(([id, meta]) => {
    const row = all.find((r) => Number(r.id) === Number(id)) || {};
    return {
      komoditasId: Number(id),
      ...meta,
      unit: 'Rp/kg',
      today: toNumber(row.today),
      yesterday: toNumber(row.yesterday),
      yesterdayDate: row.yesterday_date ? row.yesterday_date.split('-').reverse().join('-') : null,
    };
  });
  return { fetchedAt: new Date().toISOString(), items };
}

/** Today's date in WIB as YYYY-MM-DD. */
export function todayWib(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
}

/** How long the CDN may keep a day's data: past days barely change, today keeps filling in. */
export function cacheSecondsFor(isoDate, now = new Date()) {
  const today = todayWib(now);
  if (isoDate >= today) return 1800;
  const yesterday = todayWib(new Date(now.getTime() - 86400000));
  if (isoDate === yesterday) return 6 * 3600;
  return 30 * 86400;
}
