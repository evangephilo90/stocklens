import { loadHoldings, saveHoldings, generateId } from "./storage.js";
import { getPricesBatch, getRisk, DEMO_PRICES, DEMO_RISK, DEMO_HOLDINGS } from "./api.js";

export let state = {
  holdings: [],
  prices: {},
  risk: null,
  isDemo: false,
  loading: false,
};

let listeners = [];

export function subscribe(fn) {
  listeners.push(fn);
  return () => { listeners = listeners.filter(l => l !== fn); };
}

function notify(event) {
  listeners.forEach(fn => fn(event, state));
}

export function initDemo() {
  state.holdings = DEMO_HOLDINGS;
  state.prices = DEMO_PRICES;
  state.risk = DEMO_RISK;
  state.isDemo = true;
  notify("init");
}

export async function initPortfolio(isDemo = false) {
  if (isDemo) { initDemo(); return; }
  state.holdings = loadHoldings();
  state.isDemo = false;
  if (state.holdings.length > 0) {
    await refreshPrices();
  } else {
    notify("init");
  }
}

export async function refreshPrices() {
  if (state.holdings.length === 0) { notify("prices"); return; }
  state.loading = true;
  notify("loading");
  try {
    const tickers = state.holdings.map(h => h.ticker);
    state.prices = await getPricesBatch(tickers);
    notify("prices");
  } catch (e) {
    console.error("Price refresh failed:", e);
    notify("error");
  } finally {
    state.loading = false;
  }
}

export async function refreshRisk() {
  if (state.holdings.length === 0) { state.risk = null; notify("risk"); return; }
  try {
    state.risk = await getRisk(state.holdings);
    notify("risk");
  } catch (e) {
    console.error("Risk fetch failed:", e);
  }
}

export function addHolding(data) {
  const holding = {
    id: generateId(),
    ticker: data.ticker.toUpperCase(),
    name: data.name || data.ticker.toUpperCase(),
    qty: parseFloat(data.qty),
    avg_price: parseFloat(data.avg_price),
    buy_date: data.buy_date || new Date().toISOString().split("T")[0],
  };
  state.holdings.push(holding);
  if (!state.isDemo) saveHoldings(state.holdings);
  notify("holdings");
  return holding;
}

export function removeHolding(id) {
  state.holdings = state.holdings.filter(h => h.id !== id);
  if (!state.isDemo) saveHoldings(state.holdings);
  notify("holdings");
}

export function updateHolding(id, data) {
  const idx = state.holdings.findIndex(h => h.id === id);
  if (idx === -1) return;
  state.holdings[idx] = { ...state.holdings[idx], ...data };
  if (!state.isDemo) saveHoldings(state.holdings);
  notify("holdings");
}

export function computeSummary() {
  let totalInvested = 0;
  let totalCurrent = 0;
  let dayChange = 0;

  state.holdings.forEach(h => {
    const invested = h.qty * h.avg_price;
    const p = state.prices[h.ticker];
    const ltp = p ? p.ltp : h.avg_price;
    const prev = p ? p.prev_close : h.avg_price;
    const current = h.qty * ltp;
    const todayOpen = h.qty * prev;

    totalInvested += invested;
    totalCurrent += current;
    dayChange += current - todayOpen;
  });

  const totalPL = totalCurrent - totalInvested;
  const totalPLPct = totalInvested > 0 ? (totalPL / totalInvested) * 100 : 0;
  const dayPct = (totalCurrent - dayChange) > 0 ? (dayChange / (totalCurrent - dayChange)) * 100 : 0;

  return {
    totalInvested: Math.round(totalInvested),
    totalCurrent: Math.round(totalCurrent),
    totalPL: Math.round(totalPL),
    totalPLPct: parseFloat(totalPLPct.toFixed(2)),
    dayChange: Math.round(dayChange),
    dayPct: parseFloat(dayPct.toFixed(2)),
    count: state.holdings.length,
  };
}

export function exportCSV() {
  const rows = [["Ticker", "Name", "Qty", "Avg Buy Price", "LTP", "Invested", "Current Value", "P&L", "P&L %", "Day Change %", "Buy Date"]];
  state.holdings.forEach(h => {
    const p = state.prices[h.ticker];
    const ltp = p ? p.ltp : h.avg_price;
    const invested = (h.qty * h.avg_price).toFixed(2);
    const current = (h.qty * ltp).toFixed(2);
    const pl = (current - invested).toFixed(2);
    const plPct = invested > 0 ? (((current - invested) / invested) * 100).toFixed(2) : "0";
    const dayChg = p ? p.day_change : 0;
    rows.push([h.ticker, h.name, h.qty, h.avg_price, ltp, invested, current, pl, plPct + "%", dayChg + "%", h.buy_date]);
  });
  const csv = rows.map(r => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "stocklens_portfolio.csv"; a.click();
  URL.revokeObjectURL(url);
}
