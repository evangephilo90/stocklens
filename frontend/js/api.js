const BASE = "http://localhost:5000/api";

async function fetchJSON(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

export async function checkHealth() {
  try {
    const data = await fetchJSON(`${BASE}/health`);
    return data.status === "ok";
  } catch {
    return false;
  }
}

export async function getPrice(ticker) {
  return fetchJSON(`${BASE}/price/${encodeURIComponent(ticker)}`);
}

export async function getPricesBatch(tickers) {
  if (!tickers.length) return {};
  return fetchJSON(`${BASE}/prices`, {
    method: "POST",
    body: JSON.stringify({ tickers }),
  });
}

export async function getHistory(ticker, period = "1y") {
  return fetchJSON(`${BASE}/history/${encodeURIComponent(ticker)}?period=${period}`);
}

export async function getPortfolioHistory(holdings, period = "1y") {
  return fetchJSON(`${BASE}/portfolio/history`, {
    method: "POST",
    body: JSON.stringify({ holdings, period }),
  });
}

export async function getRisk(holdings) {
  return fetchJSON(`${BASE}/risk`, {
    method: "POST",
    body: JSON.stringify({ holdings }),
  });
}

export async function searchTicker(query) {
  try {
    return fetchJSON(`${BASE}/search/${encodeURIComponent(query)}`);
  } catch {
    return [];
  }
}

export async function getSectors(tickers) {
  try {
    return fetchJSON(`${BASE}/sectors`, {
      method: "POST",
      body: JSON.stringify({ tickers }),
    });
  } catch {
    return {};
  }
}

// Demo data for when backend is offline
export const DEMO_HOLDINGS = [
  { id: "demo1", ticker: "RELIANCE.NS", name: "Reliance Industries", qty: 50, avg_price: 2480, buy_date: "2023-04-01" },
  { id: "demo2", ticker: "TCS.NS", name: "Tata Consultancy Services", qty: 30, avg_price: 3650, buy_date: "2023-06-15" },
  { id: "demo3", ticker: "HDFCBANK.NS", name: "HDFC Bank", qty: 80, avg_price: 1520, buy_date: "2023-03-10" },
  { id: "demo4", ticker: "INFY.NS", name: "Infosys", qty: 60, avg_price: 1480, buy_date: "2023-07-20" },
  { id: "demo5", ticker: "SUNPHARMA.NS", name: "Sun Pharmaceutical", qty: 40, avg_price: 1180, buy_date: "2023-09-01" },
  { id: "demo6", ticker: "HINDUNILVR.NS", name: "Hindustan Unilever", qty: 25, avg_price: 2540, buy_date: "2023-11-05" },
];

export const DEMO_PRICES = {
  "RELIANCE.NS": { ltp: 2891, prev_close: 2856, day_change: 1.2, name: "Reliance Industries" },
  "TCS.NS": { ltp: 3980, prev_close: 3948, day_change: 0.81, name: "Tata Consultancy Services" },
  "HDFCBANK.NS": { ltp: 1643, prev_close: 1650, day_change: -0.42, name: "HDFC Bank" },
  "INFY.NS": { ltp: 1521, prev_close: 1516, day_change: 0.33, name: "Infosys" },
  "SUNPHARMA.NS": { ltp: 1312, prev_close: 1320, day_change: -0.61, name: "Sun Pharmaceutical" },
  "HINDUNILVR.NS": { ltp: 2603, prev_close: 2598, day_change: 0.19, name: "Hindustan Unilever" },
};

export const DEMO_RISK = {
  overall: 6.2,
  label: "moderate risk",
  concentration: 5.5,
  diversity: 7.0,
  volatility: 6.0,
  sector_allocation: {
    "Energy": 28.3,
    "IT": 36.2,
    "Finance": 18.8,
    "Pharma": 9.4,
    "FMCG": 7.3,
  },
};
