import yfinance as yf
import time
import numpy as np

_cache = {}
CACHE_TTL = 900  # 15 minutes

def _get_cached(key):
    entry = _cache.get(key)
    if entry and (time.time() - entry["ts"]) < CACHE_TTL:
        return entry["data"]
    return None

def _set_cache(key, data):
    _cache[key] = {"data": data, "ts": time.time()}

def get_price(ticker):
    key = f"price:{ticker}"
    cached = _get_cached(key)
    if cached:
        return cached
    try:
        t = yf.Ticker(ticker)
        info = t.fast_info
        hist = t.history(period="2d")
        if hist.empty:
            return None
        ltp = float(hist["Close"].iloc[-1])
        prev = float(hist["Close"].iloc[-2]) if len(hist) >= 2 else ltp
        day_change = round(((ltp - prev) / prev) * 100, 2) if prev else 0
        name = getattr(info, "quote_type", ticker)
        try:
            long_name = t.info.get("longName", ticker)
        except Exception:
            long_name = ticker
        result = {
            "ticker": ticker,
            "name": long_name,
            "ltp": round(ltp, 2),
            "prev_close": round(prev, 2),
            "day_change": day_change,
        }
        _set_cache(key, result)
        return result
    except Exception as e:
        return None

def get_prices_batch(tickers):
    results = {}
    for ticker in tickers:
        data = get_price(ticker)
        if data:
            results[ticker] = data
    return results

def get_history(ticker, period="1y"):
    key = f"hist:{ticker}:{period}"
    cached = _get_cached(key)
    if cached:
        return cached
    try:
        t = yf.Ticker(ticker)
        hist = t.history(period=period)
        if hist.empty:
            return []
        data = []
        for date, row in hist.iterrows():
            data.append({
                "date": date.strftime("%Y-%m-%d"),
                "close": round(float(row["Close"]), 2),
                "volume": int(row["Volume"]),
            })
        _set_cache(key, data)
        return data
    except Exception:
        return []

def search_ticker(query):
    try:
        t = yf.Ticker(query)
        info = t.info
        if info and info.get("regularMarketPrice"):
            return [{
                "ticker": query.upper(),
                "name": info.get("longName", query),
                "exchange": info.get("exchange", ""),
            }]
    except Exception:
        pass
    suggestions = []
    common = {
        "reliance": "RELIANCE.NS", "tcs": "TCS.NS", "infosys": "INFY.NS",
        "hdfc": "HDFCBANK.NS", "icici": "ICICIBANK.NS", "wipro": "WIPRO.NS",
        "sbi": "SBIN.NS", "bajaj": "BAJFINANCE.NS", "hindustan": "HINDUNILVR.NS",
        "sun pharma": "SUNPHARMA.NS", "apple": "AAPL", "microsoft": "MSFT",
        "google": "GOOGL", "amazon": "AMZN", "tesla": "TSLA", "meta": "META",
        "nvidia": "NVDA", "netflix": "NFLX",
    }
    q = query.lower()
    for name, sym in common.items():
        if q in name or q in sym.lower():
            suggestions.append({"ticker": sym, "name": name.title(), "exchange": ""})
    return suggestions[:5]

def compute_portfolio_history(holdings, period="1y"):
    if not holdings:
        return [], []
    all_dates = set()
    stock_hist = {}
    for h in holdings:
        hist = get_history(h["ticker"], period)
        if hist:
            stock_hist[h["ticker"]] = {d["date"]: d["close"] for d in hist}
            all_dates.update(stock_hist[h["ticker"]].keys())
    if not all_dates:
        return [], []
    dates = sorted(all_dates)
    portfolio_values = []
    for date in dates:
        total = 0
        for h in holdings:
            price = stock_hist.get(h["ticker"], {}).get(date)
            if price:
                total += price * h["qty"]
        if total > 0:
            portfolio_values.append({"date": date, "value": round(total, 2)})
    return portfolio_values

def get_sector_info(tickers):
    sectors = {}
    for ticker in tickers:
        key = f"sector:{ticker}"
        cached = _get_cached(key)
        if cached:
            sectors[ticker] = cached
            continue
        try:
            info = yf.Ticker(ticker).info
            sector = info.get("sector", "Unknown")
            sectors[ticker] = sector
            _set_cache(key, sector)
        except Exception:
            sectors[ticker] = "Unknown"
    return sectors
