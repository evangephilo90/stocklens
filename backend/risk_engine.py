import numpy as np
import yfinance as yf
from price_service import get_history

def herfindahl_index(weights):
    return sum(w**2 for w in weights)

def compute_concentration_score(holdings, prices):
    total_value = 0
    for h in holdings:
        p = prices.get(h["ticker"], {})
        ltp = p.get("ltp", h.get("avg_price", 0))
        total_value += ltp * h["qty"]
    if total_value == 0:
        return 5.0
    weights = []
    for h in holdings:
        p = prices.get(h["ticker"], {})
        ltp = p.get("ltp", h.get("avg_price", 0))
        w = (ltp * h["qty"]) / total_value
        weights.append(w)
    hhi = herfindahl_index(weights)
    n = len(holdings)
    min_hhi = 1 / n if n > 0 else 1
    normalized = (hhi - min_hhi) / (1 - min_hhi + 1e-9)
    score = round(1 + normalized * 9, 1)
    return max(1.0, min(10.0, score))

def compute_diversity_score(sectors):
    unique = set(v for v in sectors.values() if v and v != "Unknown")
    n = len(unique)
    if n >= 6:
        return 9.0
    elif n == 5:
        return 7.5
    elif n == 4:
        return 6.0
    elif n == 3:
        return 4.5
    elif n == 2:
        return 3.0
    else:
        return 1.5

def compute_volatility_score(tickers):
    returns_list = []
    for ticker in tickers:
        hist = get_history(ticker, "3mo")
        if len(hist) < 10:
            continue
        closes = [d["close"] for d in hist]
        daily_returns = np.diff(closes) / np.array(closes[:-1])
        returns_list.append(np.std(daily_returns))
    if not returns_list:
        return 5.0
    avg_vol = np.mean(returns_list)
    score = round(min(10, avg_vol * 500), 1)
    return max(1.0, min(10.0, score))

def compute_sector_allocation(holdings, prices, sectors):
    sector_values = {}
    total = 0
    for h in holdings:
        p = prices.get(h["ticker"], {})
        ltp = p.get("ltp", h.get("avg_price", 0))
        val = ltp * h["qty"]
        sector = sectors.get(h["ticker"], "Unknown")
        sector_values[sector] = sector_values.get(sector, 0) + val
        total += val
    if total == 0:
        return {}
    return {k: round((v / total) * 100, 1) for k, v in sector_values.items()}

def compute_risk(holdings, prices, sectors):
    tickers = [h["ticker"] for h in holdings]
    concentration = compute_concentration_score(holdings, prices)
    diversity = compute_diversity_score(sectors)
    volatility = compute_volatility_score(tickers)
    diversity_risk = 11 - diversity
    overall = round((concentration * 0.4 + diversity_risk * 0.3 + volatility * 0.3), 1)
    overall = max(1.0, min(10.0, overall))
    sector_alloc = compute_sector_allocation(holdings, prices, sectors)
    label = "low risk" if overall < 4 else "moderate risk" if overall < 7 else "high risk"
    return {
        "overall": overall,
        "label": label,
        "concentration": concentration,
        "diversity": round(diversity, 1),
        "volatility": volatility,
        "sector_allocation": sector_alloc,
    }
