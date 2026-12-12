import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Cookies from 'js-cookie';
import { CandlestickSeries, AreaSeries, ColorType, createChart } from 'lightweight-charts';
import { Activity, Wifi, WifiOff } from 'lucide-react';
import { US_STOCK_LIST, INDIAN_STOCK_LIST, UK_STOCK_LIST } from '../../../api/simulationApi';
import { useCachedState, useLatestRequest } from '@/lib/pageCache';
import PageIcon from '@/components/console/PageIcon';
import { roleColors, withAlpha } from '@/lib/roleColors';
import { ErrorState, StaleNote, StatePanel } from '@/components/console/StatePanel';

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
  return `${wsRoot}/api/v1/simulation/stream?token=${encodeURIComponent(token)}`;
}

function parseBackendTimestamp(value) {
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

const StockCharts = () => {
  // The chosen market, stock and view are cached, so coming back reopens the
  // same chart. Candles are live data and always load fresh.
  const [selectedMarket, setSelectedMarket] = useCachedState('stock-charts:market', 'US');
  const [selectedStock, setSelectedStock] = useCachedState('stock-charts:stock', US_STOCK_LIST[0]);
  const [viewId, setViewId] = useCachedState('stock-charts:view', '1s');
  const [candles, setCandles] = useState([]);
  const [latestPrice, setLatestPrice] = useState(null);
  const [wsStatus, setWsStatus] = useState('idle');
  const [marketStatus, setMarketStatus] = useState('unknown');
  const [error, setError] = useState('');
  // Candle history: loading, and whether the last read failed (kept apart from feed messages).
  const [loadingCandles, setLoadingCandles] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [tries, setTries] = useState(0);
  const [isDark, setIsDark] = useState(document.documentElement.classList.contains('dark'));
  const wsRef = useRef(null);
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const shouldAutoFitRef = useRef(true);
  // A slow response for a previous stock, market or view must not overwrite
  // the one now selected.
  const { begin: beginStatusRequest, isLatest: isLatestStatus } = useLatestRequest();
  const { begin: beginCandlesRequest, isLatest: isLatestCandles } = useLatestRequest();

  const apiBase = useMemo(() => getClientApiBaseUrl(), []);
  const liveEngineUrl = useMemo(() => getLiveEngineUrl(), []);
  const selectedView = useMemo(
    () => VIEW_OPTIONS.find((item) => item.id === viewId) ?? VIEW_OPTIONS[0],
    [viewId]
  );

  const currentStockList = selectedMarket === 'US' ? US_STOCK_LIST : selectedMarket === 'India' ? INDIAN_STOCK_LIST : UK_STOCK_LIST;

  // Listen for theme changes
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    shouldAutoFitRef.current = true;
  }, [selectedStock, viewId, selectedMarket]);

  const loadMarketStatus = useCallback(async () => {
    if (!liveEngineUrl) return;
    const id = beginStatusRequest();
    
    try {
      // Fetch market-specific status based on selected market
      const endpoint = selectedMarket === 'US' ? '/api/stocks/us' : selectedMarket === 'India' ? '/api/stocks/indian' : '/api/stocks/uk';
      const response = await fetch(`${liveEngineUrl}${endpoint}`);
      const data = await response.json();
      if (!isLatestStatus(id)) return;
      
      // API returns { stocks: [...], total: 12, marketStatus: "closed", market: "US" }
      if (data.marketStatus) {
        setMarketStatus(data.marketStatus);
      }
    } catch (err) {
      console.error('Failed to fetch market status:', err);
    }
  }, [liveEngineUrl, selectedMarket, beginStatusRequest, isLatestStatus]);

  const loadCandles = useCallback(async () => {
    setError('');
    setHistoryError(false);

    // Without the live engine URL there is nothing to load; the chart says so.
    if (!liveEngineUrl) return;

    // Determine asset prefix based on market
    const assetPrefix = selectedMarket === 'US' ? 'stock_' : selectedMarket === 'India' ? 'indian_stock_' : 'uk_stock_';
    const asset = `${assetPrefix}${selectedStock.symbol.toLowerCase()}`;
    const id = beginCandlesRequest();
    setLoadingCandles(true);

    try {
      const response = await fetch(
        `${liveEngineUrl}/api/candles?asset=${asset}&interval=${selectedView.apiTimeframe}&limit=${selectedView.limit}`
      );
      const payload = await response.json();
      if (!isLatestCandles(id)) return;

      if (!response.ok) {
        throw new Error(payload?.detail || 'Failed to load candles');
      }
      
      if (Array.isArray(payload)) {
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
      if (!isLatestCandles(id)) return;
      console.error('Error loading candles:', err);
      setHistoryError(true);
    } finally {
      if (isLatestCandles(id)) setLoadingCandles(false);
    }
  }, [liveEngineUrl, selectedStock, selectedMarket, selectedView, beginCandlesRequest, isLatestCandles]);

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
      // Send subscription message with stock symbol and timeframe
      ws.send(JSON.stringify({ 
        type: 'subscribe', 
        stock: selectedStock.symbol.toLowerCase(),
        timeframe: selectedView.wsTimeframe
      }));
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        // Handle welcome message
        if (message.type === 'welcome') {
          return;
        }
        
        // Handle subscribed confirmation
        if (message.type === 'subscribed') {
          if (typeof message.price === 'number') {
            setLatestPrice(message.price);
          }
          return;
        }
        
        // Handle error messages
        if (message.type === 'error') {
          console.error('❌ WebSocket error:', message.message);
          setError(message.message || 'WebSocket error');
          return;
        }
        
        // Handle priceTick messages (real-time updates with candles)
        if (
          message.type !== 'priceTick' ||
          message.stock !== selectedStock.symbol.toLowerCase() ||
          message.timeframe !== selectedView.wsTimeframe
        ) {
          return;
        }

        const price = Number(message.price);
        if (!Number.isFinite(price)) return;
        setLatestPrice(price);

        if (selectedView.id === '1s') {
          // Build 1-second candles from ticks
          const tickMs = parseBackendTimestamp(message.asOf) ?? Date.now();
          setCandles((prev) => appendTickToOneSecondCandles(prev, price, tickMs));
          return;
        }

        // For 1m, 5m, 15m: use aggregated candle from backend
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
          // Match on bucketed unix seconds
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
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    };

    ws.onerror = () => {
      setWsStatus('error');
    };

    ws.onclose = () => {
      setWsStatus('disconnected');
    };
  }, [apiBase, selectedStock, selectedView, disconnectWebSocket]);

  useEffect(() => {
    const authToken = Cookies.get(AUTH_COOKIE_KEY);
    if (!authToken) {
      disconnectWebSocket();
      return;
    }
    
    // A new stock, market or view starts empty, so the last one's candles never stand in for it.
    setCandles([]);
    setLatestPrice(null);
    loadMarketStatus();
    loadCandles();
    connectWebSocket();

    return () => disconnectWebSocket();
  }, [selectedStock, viewId, selectedMarket, loadMarketStatus, loadCandles, connectWebSocket, disconnectWebSocket]);

  const authMissing = !Cookies.get(AUTH_COOKIE_KEY);
  const displayError = authMissing ? '' : error;
  const retry = () => {
    setTries((t) => t + 1);
    loadCandles();
    connectWebSocket();
  };

  useEffect(() => {
    if (!chartContainerRef.current) return undefined;

    try {
      const chart = createChart(chartContainerRef.current, {
        autoSize: true,
        localization: {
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

    if (deduped.length && chartRef.current) {
      if (shouldAutoFitRef.current) {
        // Initial load: fit to visible bars
        const visibleBars = DEFAULT_VISIBLE_BARS[selectedView.id] ?? 60;
        const from = Math.max(0, deduped.length - visibleBars);
        const to = deduped.length + 1;
        chartRef.current.timeScale().setVisibleLogicalRange({ from, to });
        shouldAutoFitRef.current = false;
      }
      // Always scroll to latest candle for live updates
      chartRef.current.timeScale().scrollToRealTime();
      candleSeriesRef.current.priceScale().applyOptions({ autoScale: true });
    }
  }, [candles, selectedView.id]);

  const isMarketClosed = marketStatus === 'closed';
  // What covers the chart while it has no candles, in order: not set up, signed out, loading,
  // couldn't load, nothing yet.
  const chartState = candles.length ? null
    : !liveEngineUrl ? <StatePanel art="offline" title="Live engine not set up" text="Set VITE_LIVE_ENGINE_URL for this console, then rebuild it." />
    : authMissing ? <StatePanel art="offline" title="Sign in again to see prices" text="Your session has ended. Sign in again, then reopen this page." action={{ label: 'Sign in', to: '/auth/login' }} />
    : loadingCandles ? 'loading'
    : historyError ? <ErrorState art="offline" what="the price history" text="The market data feed isn’t answering. Nothing was changed. Try again in a moment." onRetry={retry} retrying={loadingCandles} tries={tries} />
    : <StatePanel art="data" title="No prices yet" text={isMarketClosed ? 'The market is closed. Prices show here when it opens.' : 'Prices show here as the feed sends them. Try another view or stock.'} />;

  return (
    <div className="space-y-3 pb-6 pt-1">
      {isMarketClosed && (
        <div className="mb-4 rounded-xl border border-[var(--ff-border)] bg-[var(--ff-warning-soft)] p-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[var(--ff-on-warning-soft)]" />
            <div>
              <p className="font-medium text-[var(--ff-on-warning-soft)]">
                {selectedMarket === 'US' ? 'US' : selectedMarket === 'India' ? 'Indian' : 'UK'} Stock Market is Currently Closed
              </p>
              <p className="text-sm text-[var(--ff-on-warning-soft)]">
                {selectedMarket === 'US' 
                  ? 'Market hours: 9:30 AM - 4:00 PM ET, Monday-Friday.'
                  : selectedMarket === 'India'
                  ? 'Market hours: 9:15 AM - 3:30 PM IST, Monday-Friday.'
                  : 'Market hours: 8:00 AM - 4:30 PM GMT, Monday-Friday.'
                } Live data will resume when market opens.
              </p>
            </div>
          </div>
        </div>
      )}
      
      <div className="rounded-2xl ff-card p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-[24px] font-semibold leading-8 tracking-tight text-[var(--ff-text-1)]"><PageIcon />
              Stock live charts
            </h1>
            <p className="text-sm text-[var(--ff-text-2)]">
              Real-time stock prices with candle aggregation via FastAPI backend.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            {wsStatus === 'connected' ? (
              <Wifi className="h-4 w-4 text-[var(--ff-profit)]" />
            ) : (
              <WifiOff className="h-4 w-4 text-[var(--ff-loss)]" />
            )}
            <span className="capitalize text-[var(--ff-text-2)]">{wsStatus}</span>
            {isMarketClosed && (
              <span className="ml-2 rounded-full bg-[var(--ff-warning-soft)] px-2 py-0.5 text-xs font-medium text-[var(--ff-on-warning-soft)]">
                Market closed
              </span>
            )}
            <Activity className="ml-2 h-4 w-4 text-[var(--ff-link)]" />
            <span className="font-medium text-[var(--ff-text-1)]">
              {Number.isFinite(latestPrice) ? latestPrice.toFixed(2) : '—'}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => {
              setSelectedMarket('US');
              setSelectedStock(US_STOCK_LIST[0]);
            }}
            className={`rounded-md px-4 py-2 text-sm font-medium transition ${
              selectedMarket === 'US'
                ? 'border border-transparent bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]'
                : 'border border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
            }`}
          >
            🇺🇸 US Market
          </button>
          <button
            onClick={() => {
              setSelectedMarket('India');
              setSelectedStock(INDIAN_STOCK_LIST[0]);
            }}
            className={`rounded-md px-4 py-2 text-sm font-medium transition ${
              selectedMarket === 'India'
                ? 'border border-transparent bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]'
                : 'border border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
            }`}
          >
            🇮🇳 Indian Market
          </button>
          <button
            onClick={() => {
              setSelectedMarket('UK');
              setSelectedStock(UK_STOCK_LIST[0]);
            }}
            className={`rounded-md px-4 py-2 text-sm font-medium transition ${
              selectedMarket === 'UK'
                ? 'border border-transparent bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]'
                : 'border border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
            }`}
          >
            🇬🇧 UK Market
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {currentStockList.map((stock) => (
            <button
              key={stock.symbol}
              onClick={() => setSelectedStock(stock)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                selectedStock.symbol === stock.symbol
                  ? 'border border-transparent bg-[var(--ff-primary-soft)] text-[var(--ff-on-primary-soft)]'
                  : 'border border-[var(--ff-border)] bg-[var(--ff-surface)] text-[var(--ff-text-2)] hover:bg-[var(--ff-hover)]'
              }`}
            >
              {stock.symbol}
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

export default StockCharts;
