import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Cookies from 'js-cookie';
import { CandlestickSeries, AreaSeries, ColorType, createChart } from 'lightweight-charts';
import { Activity, Wifi, WifiOff } from 'lucide-react';
import PageIcon from '@/components/console/PageIcon';
import { roleColors, withAlpha } from '@/lib/roleColors';
import { ErrorState, StaleNote, StatePanel } from '@/components/console/StatePanel';

const ASSETS = [
  { value: 'bitcoin', label: 'BTC/USD' },
  { value: 'gold', label: 'XAU/USD' },
  { value: 'silver', label: 'XAG/USD' },
];
const VIEW_OPTIONS = [
  { id: '1s', label: '1s', apiTimeframe: '1s', wsTimeframe: '1s', limit: 320, secondsVisible: true },
  { id: '1m', label: '1m', apiTimeframe: '1m', wsTimeframe: '1m', limit: 300, secondsVisible: false },
  { id: '5m', label: '5m', apiTimeframe: '5m', wsTimeframe: '5m', limit: 220, secondsVisible: false },
  { id: '15m', label: '15m', apiTimeframe: '15m', wsTimeframe: '15m', limit: 180, secondsVisible: false },
];
const AUTH_COOKIE_KEY = 'ff_admin_token';
const DEFAULT_VISIBLE_BARS = {
  '1s': 200,  // Show ~3.3 minutes of data
  '1m': 80,
  '5m': 80,
  '15m': 80,
};

function getClientApiBaseUrl() {
  const configured = import.meta.env.VITE_CLIENT_API_URL;
  if (configured) return configured.replace(/\/$/, '');

  const adminApi = import.meta.env.VITE_API_URL || 'http://localhost:5002/api/v1';
  if (adminApi.includes('admin-api.')) {
    return adminApi.replace('admin-api.', 'api.');
  }
  if (adminApi.includes(':5002')) {
    return adminApi.replace(':5002', ':5001');
  }
  return adminApi;
}

function getLiveEngineUrl() {
  const configured = import.meta.env.VITE_LIVE_ENGINE_URL;
  if (!configured) {
    console.error('VITE_LIVE_ENGINE_URL is not configured!');
    return null;
  }
  return configured.replace(/\/$/, '');
}

function toWsUrl(apiBase, token) {
  const root = apiBase.replace(/\/api\/v1\/?$/, '');
  const wsRoot = root.startsWith('https://')
    ? root.replace('https://', 'wss://')
    : root.replace('http://', 'ws://');
  return `${wsRoot}/api/v1/prediction/stream?token=${encodeURIComponent(token)}`;
}

function parseBackendTimestamp(value) {
  // Backend sends ISO strings without timezone suffix (naive UTC).
  // Treat them as UTC explicitly to avoid browsers reading as local time.
  if (typeof value !== 'string') {
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  const hasTz = /[Zz]|[+-]\d\d:?\d\d$/.test(value);
  const normalized = hasTz ? value : `${value}Z`;
  const ms = new Date(normalized).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function asUnixSeconds(value) {
  const ms = parseBackendTimestamp(value);
  if (ms === null) return null;
  return Math.floor(ms / 1000);
}

function isFiniteNumber(value) {
  return Number.isFinite(Number(value));
}

function buildSeedOneSecondCandles(lastPrice, nowMs, size = 120) {
  const price = Number(lastPrice);
  if (!Number.isFinite(price)) return [];
  const endMs = Math.floor(nowMs / 1000) * 1000;
  const startMs = endMs - (size - 1) * 1000;
  const seeded = [];
  for (let t = startMs; t <= endMs; t += 1000) {
    seeded.push({
      timestamp: new Date(t).toISOString(),
      open: price,
      high: price,
      low: price,
      close: price,
      volume: 0,
    });
  }
  return seeded;
}

function appendTickToOneSecondCandles(prev, tickPrice, tickMs) {
  const bucketMs = Math.floor(tickMs / 1000) * 1000;
  const bucketIso = new Date(bucketMs).toISOString();
  const price = Number(tickPrice);
  if (!Number.isFinite(price)) return prev;

  if (!prev.length) {
    return [
      {
        timestamp: bucketIso,
        open: price,
        high: price,
        low: price,
        close: price,
        volume: 1,
      },
    ];
  }

  const next = [...prev];
  const last = next[next.length - 1];
  const lastMs = parseBackendTimestamp(last.timestamp);
  if (lastMs === null) return prev;

  if (bucketMs === lastMs) {
    next[next.length - 1] = {
      ...last,
      high: Math.max(Number(last.high), price),
      low: Math.min(Number(last.low), price),
      close: price,
      volume: (Number(last.volume) || 0) + 1,
    };
    return next.slice(-600);
  }

  // Fill any missing seconds with flat candles (terminal-like continuity).
  let cursor = lastMs + 1000;
  let prevClose = Number(last.close);
  while (cursor < bucketMs) {
    const flatIso = new Date(cursor).toISOString();
    next.push({
      timestamp: flatIso,
      open: prevClose,
      high: prevClose,
      low: prevClose,
      close: prevClose,
      volume: 0,
    });
    cursor += 1000;
  }

  next.push({
    timestamp: bucketIso,
    open: prevClose,
    high: Math.max(prevClose, price),
    low: Math.min(prevClose, price),
    close: price,
    volume: 1,
  });
  return next.slice(-600);
}

function formatLocalFromChartTime(time, showSeconds = true) {
  if (typeof time !== 'number') return '';
  return new Date(time * 1000).toLocaleTimeString('en-IN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    ...(showSeconds ? { second: '2-digit' } : {}),
  });
}

const LiveChart = () => {
  const [asset, setAsset] = useState('bitcoin');
  const [viewId, setViewId] = useState('1s');
  const [candles, setCandles] = useState([]);
  const [latestPrice, setLatestPrice] = useState(null);
  const [wsStatus, setWsStatus] = useState('idle');
  const [error, setError] = useState('');
  // Candle history: loading, and whether the last read failed (kept apart from feed messages).
  const [loadingCandles, setLoadingCandles] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [tries, setTries] = useState(0);
  const wsRef = useRef(null);
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const shouldAutoFitRef = useRef(true);

  const apiBase = useMemo(() => getClientApiBaseUrl(), []);
  const liveEngineUrl = useMemo(() => getLiveEngineUrl(), []);
  const isDark = document.documentElement.classList.contains('dark');
  const selectedView = useMemo(
    () => VIEW_OPTIONS.find((item) => item.id === viewId) ?? VIEW_OPTIONS[0],
    [viewId]
  );

  useEffect(() => {
    shouldAutoFitRef.current = true;
  }, [asset, viewId]);

  const loadCandles = useCallback(async () => {
    setError('');
    setHistoryError(false);

    // Without the live engine URL there is nothing to load; the chart says so.
    if (!liveEngineUrl) return;

    setLoadingCandles(true);
    try {
      const response = await fetch(
        `${liveEngineUrl}/api/candles?asset=${asset}&interval=${selectedView.apiTimeframe}&limit=${selectedView.limit}`
      );
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.detail || 'Failed to load candles');
      }
      
      // live-engine returns array of candles with "time" field
      if (Array.isArray(payload)) {
        // Map "time" to "timestamp" for compatibility
        const mappedCandles = payload.map(c => ({
          timestamp: c.time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
          volume: c.volume || 0,
        }));
        setCandles(mappedCandles);
      } else {
        setCandles([]);
      }
    } catch (err) {
      console.error('Error loading candles:', err);
      setHistoryError(true);
    } finally {
      setLoadingCandles(false);
    }
  }, [liveEngineUrl, asset, selectedView]);

  const disconnectWebSocket = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  const connectWebSocket = useCallback(() => {
    const authToken = Cookies.get(AUTH_COOKIE_KEY);
    if (!authToken) {
      setError('Admin auth token not found. Please log in again.');
      setWsStatus('error');
      return;
    }
    disconnectWebSocket();
    const wsUrl = toWsUrl(apiBase, authToken);
    setWsStatus('connecting');

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsStatus('connected');
      ws.send(JSON.stringify({ type: 'subscribe', asset, timeframe: selectedView.wsTimeframe }));
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'error') {
          setError(message.message || 'WebSocket error');
          return;
        }
        if (message.type === 'subscribed') {
          if (typeof message.price === 'number') {
            setLatestPrice(message.price);
            // Don't seed for 1s - we now load historical data from API
          }
          return;
        }
        if (
          message.type !== 'priceTick' ||
          message.asset !== asset ||
          message.timeframe !== selectedView.wsTimeframe
        ) {
          return;
        }

        const price = Number(message.price);
        if (!Number.isFinite(price)) return;
        setLatestPrice(price);

        if (selectedView.id === '1s') {
          // Build terminal-style 1-second candles directly from ticks.
          const tickMs = parseBackendTimestamp(message.asOf) ?? Date.now();
          setCandles((prev) => appendTickToOneSecondCandles(prev, price, tickMs));
          return;
        }

        if (!message.candle) return;
        const candle = message.candle;
        if (
          !isFiniteNumber(candle.open) ||
          !isFiniteNumber(candle.high) ||
          !isFiniteNumber(candle.low) ||
          !isFiniteNumber(candle.close)
        ) {
          return;
        }
        const incomingSec = asUnixSeconds(candle.timestamp);
        if (incomingSec === null) return;
        setCandles((prev) => {
          const next = [...prev];
          // Match on bucketed unix seconds so timestamps like "...Z" and "..." merge correctly.
          const idx = next.findIndex((c) => asUnixSeconds(c.timestamp) === incomingSec);
          const merged = {
            timestamp: candle.timestamp,
            open: Number(candle.open),
            high: Number(candle.high),
            low: Number(candle.low),
            close: Number(candle.close),
            volume: isFiniteNumber(candle.volume) ? Number(candle.volume) : 0,
          };
          if (idx >= 0) {
            next[idx] = merged;
          } else {
            next.push(merged);
          }
          return next.slice(-600);
        });
      } catch {
        // Ignore malformed event payloads.
      }
    };

    ws.onerror = () => {
      setWsStatus('error');
    };

    ws.onclose = () => {
      setWsStatus('disconnected');
    };
  }, [apiBase, asset, selectedView, disconnectWebSocket]);

  useEffect(() => {
    const authToken = Cookies.get(AUTH_COOKIE_KEY);
    if (!authToken) {
      disconnectWebSocket();
      return;
    }
    // A new asset or view starts empty, so the last one's candles never stand in for it.
    setCandles([]);
    setLatestPrice(null);
    loadCandles();
    connectWebSocket();

    return () => disconnectWebSocket();
  }, [asset, viewId, loadCandles, connectWebSocket, disconnectWebSocket]);

  const authMissing = !Cookies.get(AUTH_COOKIE_KEY);
  const displayError = authMissing ? '' : error;
  const retry = () => {
    setTries((t) => t + 1);
    loadCandles();
    connectWebSocket();
  };
  // What covers the chart while it has no candles, in order: not set up, signed out, loading,
  // couldn't load, nothing yet.
  const chartState = candles.length ? null
    : !liveEngineUrl ? <StatePanel art="offline" title="Live engine not set up" text="Set VITE_LIVE_ENGINE_URL for this console, then rebuild it." />
    : authMissing ? <StatePanel art="offline" title="Sign in again to see prices" text="Your session has ended. Sign in again, then reopen this page." action={{ label: 'Sign in', to: '/auth/login' }} />
    : loadingCandles ? 'loading'
    : historyError ? <ErrorState art="offline" what="the price history" text="The market data feed isn’t answering. Nothing was changed. Try again in a moment." onRetry={retry} retrying={loadingCandles} tries={tries} />
    : <StatePanel art="data" title="No prices yet" text="Prices show here as the feed sends them. Try another view or asset." />;

  useEffect(() => {
    if (!chartContainerRef.current) return undefined;

    try {
      const chart = createChart(chartContainerRef.current, {
        autoSize: true,
        localization: {
          // Keep chart labels aligned with user's local system clock.
          timeFormatter: (time) => formatLocalFromChartTime(time, selectedView.secondsVisible),
        },
        layout: {
          attributionLogo: false,
          background: { type: ColorType.Solid, color: roleColors(isDark).surface },
          textColor: roleColors(isDark).text2,
        },
        grid: {
          vertLines: { color: roleColors(isDark).divider },
          horzLines: { color: roleColors(isDark).divider },
        },
        crosshair: {
          vertLine: { color: roleColors(isDark).text3 },
          horzLine: { color: roleColors(isDark).text3 },
        },
        handleScroll: {
          mouseWheel: true,
          pressedMouseMove: true,
          horzTouchDrag: true,
          vertTouchDrag: false,
        },
        handleScale: {
          axisPressedMouseMove: true,
          mouseWheel: true,
          pinch: true,
        },
        rightPriceScale: {
          borderColor: roleColors(isDark).borderStrong,
          autoScale: true,
          scaleMargins: { top: 0.08, bottom: 0.08 },
        },
        timeScale: {
          borderColor: roleColors(isDark).borderStrong,
          timeVisible: true,
          secondsVisible: selectedView.secondsVisible,
          tickMarkFormatter: (time) =>
            formatLocalFromChartTime(time, selectedView.secondsVisible),
          rightOffset: 2,
          barSpacing: selectedView.id === '1s' ? 16 : 18,
          minBarSpacing: selectedView.id === '1s' ? 10 : 12,
        },
      });

      let mainSeries;
      
      if (selectedView.id === '1s') {
        const areaOptions = {
          lineColor: roleColors(isDark).series1,
          topColor: withAlpha(roleColors(isDark).series1, 0.22),
          bottomColor: withAlpha(roleColors(isDark).series1, 0),
          lineWidth: 2,
          priceLineVisible: true,
        };
        mainSeries = typeof chart.addAreaSeries === 'function'
          ? chart.addAreaSeries(areaOptions)
          : chart.addSeries(AreaSeries, areaOptions);
      } else {
        const candleOptions = {
          upColor: roleColors(isDark).profit,
          downColor: roleColors(isDark).loss,
          borderVisible: true,
          borderUpColor: roleColors(isDark).profit,
          borderDownColor: roleColors(isDark).loss,
          wickUpColor: roleColors(isDark).profit,
          wickDownColor: roleColors(isDark).loss,
          priceLineVisible: true,
        };

        mainSeries = typeof chart.addCandlestickSeries === 'function'
          ? chart.addCandlestickSeries(candleOptions)
          : chart.addSeries(CandlestickSeries, candleOptions);
      }

      mainSeries.priceScale().applyOptions({
        autoScale: true,
        scaleMargins: { top: 0.08, bottom: 0.08 },
      });

      chartRef.current = chart;
      candleSeriesRef.current = mainSeries;
    } catch (chartError) {
      console.error('Failed to initialize trading chart', chartError);
    }

    return () => {
      if (chartRef.current) {
        chartRef.current.remove();
      }
      chartRef.current = null;
      candleSeriesRef.current = null;
    };
  }, [isDark, selectedView.id, selectedView.secondsVisible]);

  useEffect(() => {
    if (!candleSeriesRef.current) return;

    const mapped = candles
      .map((c) => {
        const time = asUnixSeconds(c.timestamp);
        if (time === null) return null;
        if (
          !isFiniteNumber(c.open) ||
          !isFiniteNumber(c.high) ||
          !isFiniteNumber(c.low) ||
          !isFiniteNumber(c.close)
        ) {
          return null;
        }

        if (selectedView.id === '1s') {
          return {
            time,
            value: Number(c.close),
          };
        }

        return {
          time,
          open: Number(c.open),
          high: Number(c.high),
          low: Number(c.low),
          close: Number(c.close),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.time - b.time);

    const deduped = [];
    for (const row of mapped) {
      if (deduped.length && deduped[deduped.length - 1].time === row.time) {
        deduped[deduped.length - 1] = row;
      } else {
        deduped.push(row);
      }
    }

    try {
      candleSeriesRef.current.setData(deduped);
    } catch (updateError) {
      console.error('Chart setData failed', updateError);
      return;
    }

    if (deduped.length && chartRef.current && shouldAutoFitRef.current) {
      const visibleBars = DEFAULT_VISIBLE_BARS[selectedView.id] ?? 60;
      const from = Math.max(0, deduped.length - visibleBars);
      const to = deduped.length + 1;
      chartRef.current.timeScale().setVisibleLogicalRange({ from, to });
      chartRef.current.timeScale().scrollToRealTime();
      candleSeriesRef.current.priceScale().applyOptions({ autoScale: true });
      shouldAutoFitRef.current = false;
    }
  }, [candles, selectedView.id]);

  return (
    <div className="space-y-3 pb-6 pt-1">
      <div className="rounded-2xl ff-card p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
              Live market chart
            </h1>
            <p className="text-sm text-[var(--ff-text-2)]">
              Tiingo live feed routed through FastAPI websocket.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            {wsStatus === 'connected' ? (
              <Wifi className="h-4 w-4 text-[var(--ff-profit)]" />
            ) : (
              <WifiOff className="h-4 w-4 text-[var(--ff-loss)]" />
            )}
            <span className="capitalize text-[var(--ff-text-2)]">{wsStatus}</span>
            <Activity className="ml-2 h-4 w-4 text-[var(--ff-link)]" />
            <span className="font-medium text-[var(--ff-text-1)]">
              {Number.isFinite(latestPrice) ? latestPrice.toFixed(2) : '—'}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {ASSETS.map((item) => (
            <button
              key={item.value}
              onClick={() => setAsset(item.value)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                asset === item.value
                  ? 'border border-transparent bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]'
                  : 'border border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
            {VIEW_OPTIONS.map((option) => (
              <button
                key={option.id}
                onClick={() => setViewId(option.id)}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  viewId === option.id
                    ? 'border border-transparent bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]'
                    : 'border border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
                }`}
              >
                {option.label}
              </button>
            ))}
        </div>
        {displayError ? <p className="mt-3 text-sm text-[var(--ff-loss)]">{displayError}</p> : null}
        {historyError && candles.length > 0 && <StaleNote className="mt-3" onRetry={retry} what="the prices received so far" />}
      </div>

      <div className="rounded-2xl ff-card p-3">
        <div className="relative h-[320px] sm:h-[420px]">
          <div ref={chartContainerRef} className="h-full w-full" />
          {chartState && (
            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-[var(--ff-surface)]">
              {chartState === 'loading' ? (
                <div className="flex h-full w-full items-end gap-1.5 p-4" aria-busy="true" aria-label="Loading prices">
                  {Array.from({ length: 24 }, (_, i) => (
                    <div key={i} className="flex-1 animate-pulse rounded bg-[var(--ff-sunken)]" style={{ height: `${30 + ((i * 37) % 50)}%` }} />
                  ))}
                </div>
              ) : chartState}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LiveChart;
