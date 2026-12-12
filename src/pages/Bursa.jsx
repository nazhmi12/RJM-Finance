import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, TrendingUp, TrendingDown, Minus, MapPin, Info, ExternalLink } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { rupiah, dateLabel } from '../utils/format';
import { fetchSummary, fetchHistory, recentDates, STATUS_TONE } from '../lib/bursa';

const HISTORY_DAYS = 30;
const RANGES = [7, 14, 30];
const PROVINCE_KEY = 'rjm-bursa-province';
const SOURCE_URL = 'https://panelharga.badanpangan.go.id';

const COMMODITY_EMOJI = { 13: '🐓', 35: '🍗', 36: '🥚' };

const TOOLTIP_STYLE = {
  background: 'var(--chart-tooltip-bg)',
  border: '1px solid var(--chart-tooltip-border)',
  color: 'var(--chart-tooltip-text)',
  borderRadius: 12,
  fontSize: 12,
};

function readSavedProvince() {
  try {
    return localStorage.getItem(PROVINCE_KEY) || '';
  } catch {
    return '';
  }
}

function change(today, yesterday) {
  if (!today || !yesterday) return null;
  const diff = today - yesterday;
  return { diff, pct: (diff / yesterday) * 100 };
}

function ChangeBadge({ value, size = 'md' }) {
  if (!value) return <span className={`quote-change flat ${size}`}>—</span>;
  const dir = value.diff > 0 ? 'up' : value.diff < 0 ? 'down' : 'flat';
  const Icon = dir === 'up' ? TrendingUp : dir === 'down' ? TrendingDown : Minus;
  const sign = value.diff > 0 ? '+' : value.diff < 0 ? '−' : '';
  return (
    <span className={`quote-change ${dir} ${size}`}>
      <Icon size={size === 'sm' ? 12 : 14} />
      {sign}
      {rupiah(Math.abs(value.diff))} ({sign}
      {Math.abs(value.pct).toFixed(2).replace('.', ',')}%)
    </span>
  );
}

function StatusChip({ status }) {
  if (!status) return null;
  return <span className={`price-status ${STATUS_TONE[status] || 'ok'}`}>{status}</span>;
}

// The most recent day whose province coverage is close to complete
// (today's data keeps filling in until about 11:00 WIB).
function latestCompleteDay(history) {
  if (!history.length) return null;
  const maxProvinces = Math.max(...history.map((d) => d.provinces.length));
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].provinces.length >= maxProvinces * 0.7) return history[i];
  }
  return history[history.length - 1];
}

export default function Bursa() {
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [selected, setSelected] = useState(13);
  const [range, setRange] = useState(30);
  const [histories, setHistories] = useState({});
  const [progress, setProgress] = useState(null);
  const [partial, setPartial] = useState({});
  const [historyError, setHistoryError] = useState('');
  const [province, setProvince] = useState(readSavedProvince);
  const [reloadKey, setReloadKey] = useState(0);
  const loadingRef = useRef({});

  useEffect(() => {
    const controller = new AbortController();
    setSummaryError('');
    fetchSummary(controller.signal)
      .then(setSummary)
      .catch((err) => {
        if (err.name !== 'AbortError') setSummaryError(err.message);
      });
    return () => controller.abort();
  }, [reloadKey]);

  const loadHistory = useCallback(
    (komoditasId, signal) => {
      if (loadingRef.current[komoditasId]) return;
      loadingRef.current[komoditasId] = true;
      setHistoryError('');
      setProgress({ komoditasId, done: 0, total: HISTORY_DAYS + 1 });
      fetchHistory(komoditasId, recentDates(HISTORY_DAYS), {
        signal,
        onProgress: (done, total, days) => {
          setProgress({ komoditasId, done, total });
          setPartial((prev) => ({ ...prev, [komoditasId]: days }));
        },
      })
        .then((days) => {
          setHistories((prev) => ({ ...prev, [komoditasId]: days }));
          if (!days.length) setHistoryError('Riwayat harga belum tersedia dari Bapanas.');
        })
        .catch((err) => {
          if (err.name !== 'AbortError') setHistoryError(err.message);
        })
        .finally(() => {
          loadingRef.current[komoditasId] = false;
          setProgress(null);
          setPartial((prev) => ({ ...prev, [komoditasId]: undefined }));
        });
    },
    []
  );

  useEffect(() => {
    if (histories[selected]) return undefined;
    const controller = new AbortController();
    loadHistory(selected, controller.signal);
    return () => {
      controller.abort();
      loadingRef.current[selected] = false;
    };
  }, [selected, histories, loadHistory, reloadKey]);

  function refresh() {
    setHistories({});
    setPartial({});
    setSummary(null);
    setReloadKey((k) => k + 1);
  }

  function chooseProvince(value) {
    setProvince(value);
    try {
      if (value) localStorage.setItem(PROVINCE_KEY, value);
      else localStorage.removeItem(PROVINCE_KEY);
    } catch {
      // the choice still applies for this visit
    }
  }

  const items = summary?.items || [];
  const selectedItem = items.find((i) => i.komoditasId === selected);
  const history = histories[selected] || partial[selected] || [];
  const latest = latestCompleteDay(history);
  const hap = latest?.hap || history.find((d) => d.hap)?.hap || null;

  const provinceOptions = useMemo(() => {
    const names = new Set();
    Object.values(histories).forEach((days) =>
      days.forEach((d) => d.provinces.forEach((p) => names.add(p.name)))
    );
    return [...names].sort((a, b) => a.localeCompare(b, 'id'));
  }, [histories]);

  const chartData = useMemo(
    () =>
      history.slice(-(range + 1)).map((d) => ({
        date: d.date,
        label: new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
          new Date(`${d.date}T00:00:00`)
        ),
        nasional: d.national,
        provinsi: province ? d.provinces.find((p) => p.name === province)?.price ?? null : null,
      })),
    [history, range, province]
  );

  const rangeChange = useMemo(() => {
    const points = chartData.filter((d) => d.nasional);
    if (points.length < 2) return null;
    return change(points[points.length - 1].nasional, points[0].nasional);
  }, [chartData]);

  const daging = items.find((i) => i.komoditasId === 35);
  const hidup = items.find((i) => i.komoditasId === 13);
  const spread = daging?.today && hidup?.today ? daging.today - hidup.today : null;

  const tickerItems = items.filter((i) => i.today);
  const loadingHistory = progress && progress.komoditasId === selected;

  return (
    <div className="page-content bursa-page">
      <div className="page-intro">
        <div>
          <span className="eyebrow">BURSA HARGA AYAM</span>
          <h2>Harga ayam hari ini</h2>
          <p>Harga rata-rata harian resmi dari Panel Harga Badan Pangan Nasional.</p>
        </div>
        <button type="button" className="btn btn-light" onClick={refresh} disabled={!!progress}>
          <RefreshCw size={16} className={progress ? 'spin' : ''} /> Muat ulang
        </button>
      </div>

      {tickerItems.length > 0 && (
        <div className="price-ticker" aria-label="Ringkasan harga">
          <div className="price-ticker-track">
            {[0, 1].map((copy) => (
              <div className="price-ticker-group" key={copy} aria-hidden={copy === 1}>
                {tickerItems.map((item) => (
                  <span className="ticker-item" key={item.komoditasId}>
                    <span aria-hidden="true">{COMMODITY_EMOJI[item.komoditasId]}</span>
                    <b>{item.short}</b>
                    <span>{rupiah(item.today)}</span>
                    <ChangeBadge value={change(item.today, item.yesterday)} size="sm" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {summaryError && (
        <div className="error-banner bursa-error">
          Gagal memuat harga hari ini: {summaryError}{' '}
          <button type="button" className="text-button inline" onClick={refresh}>
            Coba lagi
          </button>
        </div>
      )}

      <div className="quote-grid">
        {(items.length ? items : [13, 35, 36].map((id) => ({ komoditasId: id }))).map((item) => {
          const active = item.komoditasId === selected;
          return (
            <button
              type="button"
              key={item.komoditasId}
              className={`quote-card ${active ? 'active' : ''}`}
              onClick={() => setSelected(item.komoditasId)}
              aria-pressed={active}
            >
              <div className="quote-top">
                <span className="quote-emoji" aria-hidden="true">
                  {COMMODITY_EMOJI[item.komoditasId]}
                </span>
                <div>
                  <b>{item.name || 'Memuat...'}</b>
                  <small>{item.levelName ? `Tingkat ${item.levelName.toLowerCase()}` : ' '}</small>
                </div>
              </div>
              {item.today ? (
                <>
                  <strong className="quote-price">
                    {rupiah(item.today)}
                    <small>/kg</small>
                  </strong>
                  <ChangeBadge value={change(item.today, item.yesterday)} />
                  <span className="quote-note">
                    Kemarin {rupiah(item.yesterday)}
                  </span>
                </>
              ) : (
                <div className="quote-skeleton" aria-hidden="true">
                  <i />
                  <i />
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="bursa-grid">
        <section className="panel bursa-chart-panel">
          <div className="panel-heading bursa-chart-head">
            <div>
              <h3>
                Pergerakan harga {selectedItem?.short?.toLowerCase() || ''}
              </h3>
              <p>
                {rangeChange ? (
                  <>
                    {range} hari terakhir <ChangeBadge value={rangeChange} size="sm" />
                  </>
                ) : (
                  'Rata-rata nasional per hari'
                )}
              </p>
            </div>
            <div className="segmented" role="group" aria-label="Rentang waktu">
              {RANGES.map((r) => (
                <button
                  type="button"
                  key={r}
                  className={range === r ? 'active' : ''}
                  onClick={() => setRange(r)}
                >
                  {r}H
                </button>
              ))}
            </div>
          </div>

          <div className="bursa-legend">
            <span>
              <i className="dot national" /> Nasional
            </span>
            {province && (
              <span>
                <i className="dot province" /> {province}
              </span>
            )}
            {hap && (
              <span>
                <i className="dash" /> Harga acuan {rupiah(hap)}
              </span>
            )}
          </div>

          <div className="bursa-chart-wrap">
            {loadingHistory && history.length >= 2 && (
              <span className="bursa-chart-progress">
                <RefreshCw size={12} className="spin" /> Memuat riwayat {progress.done}/{progress.total} hari
              </span>
            )}
            {loadingHistory && history.length < 2 ? (
              <div className="bursa-loading">
                <RefreshCw size={18} className="spin" />
                <span>
                  Mengambil riwayat harga dari Bapanas… {progress.done}/{progress.total} hari
                </span>
                <div className="progress-track">
                  <i style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                </div>
              </div>
            ) : historyError && !history.length ? (
              <div className="empty-state">{historyError}</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11 }}
                    interval="preserveStartEnd"
                    minTickGap={18}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10 }}
                    width={56}
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => `${(v / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}rb`}
                  />
                  <Tooltip
                    formatter={(v, name) => [rupiah(v), name]}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.date ? dateLabel(payload[0].payload.date) : ''
                    }
                    contentStyle={TOOLTIP_STYLE}
                    labelStyle={{ color: 'var(--chart-tooltip-text)' }}
                  />
                  {hap && (
                    <ReferenceLine
                      y={hap}
                      stroke="#9a8f7c"
                      strokeDasharray="6 5"
                      ifOverflow="extendDomain"
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="nasional"
                    name="Nasional"
                    stroke="#3a9b70"
                    strokeWidth={2.6}
                    dot={false}
                    activeDot={{ r: 5 }}
                    connectNulls
                    isAnimationActive={!loadingHistory}
                  />
                  {province && (
                    <Line
                      type="monotone"
                      dataKey="provinsi"
                      name={province}
                      stroke="#e58a54"
                      strokeWidth={2.2}
                      dot={false}
                      activeDot={{ r: 4 }}
                      connectNulls
                      isAnimationActive={!loadingHistory}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <aside className="panel bursa-side">
          <div className="panel-heading">
            <div>
              <h3>Status harga nasional</h3>
              <p>{latest ? `Data ${dateLabel(latest.date)}` : 'Menunggu data'}</p>
            </div>
          </div>
          {latest ? (
            <div className="hap-box">
              <div>
                <small>Rata-rata nasional</small>
                <strong>{rupiah(latest.national)}</strong>
              </div>
              <div>
                <small>Harga acuan pemerintah</small>
                <strong>{hap ? rupiah(hap) : '—'}</strong>
              </div>
              <div>
                <small>Status</small>
                <StatusChip status={latest.status} />
              </div>
              {hap && (
                <p className="hap-note">
                  {latest.national >= hap
                    ? `Di atas harga acuan ${((latest.national / hap - 1) * 100).toFixed(1).replace('.', ',')}%.`
                    : `Di bawah harga acuan ${((1 - latest.national / hap) * 100).toFixed(1).replace('.', ',')}%.`}
                </p>
              )}
            </div>
          ) : (
            <div className="quote-skeleton tall" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          )}

          {spread != null && (
            <div className="spread-box">
              <small>Selisih daging ayam vs ayam hidup hari ini</small>
              <strong>{rupiah(spread)}/kg</strong>
              <p>
                Gambaran kasar ruang harga dari kandang ke konsumen. Belum menghitung susut berat
                saat pemotongan dan biaya operasional.
              </p>
            </div>
          )}

          <label className="province-picker">
            <span>
              <MapPin size={14} /> Bandingkan provinsi
            </span>
            <select value={province} onChange={(e) => chooseProvince(e.target.value)}>
              <option value="">Hanya nasional</option>
              {provinceOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </aside>
      </div>

      <section className="panel table-panel bursa-table-panel">
        <div className="table-toolbar">
          <div>
            <h3>Harga per provinsi</h3>
            <p>
              {selectedItem?.name || 'Komoditas'} ·{' '}
              {latest ? dateLabel(latest.date) : 'memuat'} · diurutkan dari termahal
            </p>
          </div>
        </div>
        {latest?.provinces?.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>PROVINSI</th>
                  <th className="align-right">HARGA/KG</th>
                  <th className="align-right">VS NASIONAL</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {latest.provinces.map((p, i) => {
                  const vs = latest.national ? (p.price / latest.national - 1) * 100 : 0;
                  return (
                    <tr key={p.id} className={p.name === province ? 'row-highlight' : ''}>
                      <td className="rank">{i + 1}</td>
                      <td>
                        <button
                          type="button"
                          className="province-link"
                          onClick={() => chooseProvince(p.name === province ? '' : p.name)}
                        >
                          {p.name}
                        </button>
                      </td>
                      <td className="align-right table-amount">{rupiah(p.price)}</td>
                      <td className={`align-right vs ${vs > 0 ? 'up' : vs < 0 ? 'down' : ''}`}>
                        {vs > 0 ? '+' : vs < 0 ? '−' : ''}
                        {Math.abs(vs).toFixed(1).replace('.', ',')}%
                      </td>
                      <td>
                        <StatusChip status={p.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            {loadingHistory ? 'Memuat harga per provinsi…' : 'Belum ada data provinsi.'}
          </div>
        )}
      </section>

      <p className="bursa-source">
        <Info size={13} />
        <span>
          Sumber:{' '}
          <a href={SOURCE_URL} target="_blank" rel="noreferrer">
            Panel Harga Badan Pangan Nasional <ExternalLink size={11} />
          </a>
          . Ayam hidup memakai harga tingkat produsen (peternak); daging dan telur memakai harga
          tingkat konsumen. Data hari ini dihimpun hingga pukul 11.00 WIB, jadi angkanya bisa
          berubah sebelum jam itu. Status mengikuti ketentuan Bapanas terhadap harga acuan.
        </span>
      </p>
    </div>
  );
}
