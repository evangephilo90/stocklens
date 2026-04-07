# StockLens 📈

**A full-stack portfolio tracker and risk analyzer for Indian (NSE/BSE) and global stocks.**

Track your holdings, visualize P&L with an interactive treemap, benchmark your portfolio against Nifty50, and get a real-time risk score — all in a clean, dark-mode dashboard. No login. No subscriptions. Free forever.

![StockLens Dashboard](https://img.shields.io/badge/Status-Active-22c55e?style=flat-square) ![Python](https://img.shields.io/badge/Python-3.10+-3b82f6?style=flat-square&logo=python&logoColor=white) ![Flask](https://img.shields.io/badge/Flask-3.0-f59e0b?style=flat-square&logo=flask&logoColor=white) ![License](https://img.shields.io/badge/License-MIT-8b5cf6?style=flat-square)

---

## Features

- **Live Prices** — Real-time (delayed 15 min) stock prices via yfinance. Supports NSE, BSE, NYSE, NASDAQ.
- **Treemap Visualization** — See your portfolio allocation at a glance. Bigger box = bigger position. Green = profit, Red = loss.
- **P&L Tracking** — Per-stock and total portfolio profit/loss since purchase.
- **Benchmark Comparison** — Portfolio performance vs Nifty50 over 1M, 3M, 6M, 1Y, 2Y periods.
- **Risk Score** — Composite 1–10 risk score based on concentration (Herfindahl index), sector diversity, and 30-day volatility.
- **Sector Analysis** — Auto-detect sectors and visualize allocation via donut chart.
- **AI Insights** — Actionable recommendations based on your portfolio's risk profile.
- **CSV Export** — Download full portfolio report as CSV.
- **Demo Mode** — Works offline with sample Indian stocks (no backend needed to preview).
- **Persistent Storage** — Holdings saved in localStorage — no account or database required.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.10+, Flask 3.0, Flask-CORS |
| Data | yfinance (Yahoo Finance API) |
| Frontend | Vanilla JS (ES Modules), Chart.js 4, D3.js |
| Styling | Custom CSS (dark theme, CSS variables) |
| Storage | Browser localStorage |

---

## Getting Started

### Prerequisites
- Python 3.10+
- pip
- Any modern browser (Chrome, Firefox, Edge)

### 1. Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/stocklens.git
cd stocklens
```

### 2. Start the backend
```bash
cd backend
pip install -r requirements.txt
python app.py
```
Backend runs on `http://localhost:5000`

### 3. Open the frontend
```bash
cd ../frontend
```
Open `index.html` in your browser — or serve it with:
```bash
python -m http.server 3000
# Then open http://localhost:3000
```

> **Note:** The app works in Demo Mode even without the backend running. You'll see sample Indian stocks pre-loaded.

---

## Supported Ticker Formats

| Market | Format | Example |
|---|---|---|
| NSE (India) | `TICKER.NS` | `RELIANCE.NS` |
| BSE (India) | `TICKER.BO` | `RELIANCE.BO` |
| US (NYSE/NASDAQ) | `TICKER` | `AAPL`, `TSLA` |
| Indices | Standard | `^NSEI`, `^GSPC` |

---

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | GET | Health check |
| `/api/price/<ticker>` | GET | Single stock price |
| `/api/prices` | POST | Batch price fetch |
| `/api/history/<ticker>` | GET | Historical OHLCV data |
| `/api/portfolio/history` | POST | Portfolio value over time |
| `/api/risk` | POST | Risk score + sector data |
| `/api/search/<query>` | GET | Ticker autocomplete |

---

## Project Structure

```
stocklens/
├── backend/
│   ├── app.py              # Flask API server
│   ├── price_service.py    # yfinance wrapper + caching
│   ├── risk_engine.py      # Risk scoring algorithms
│   └── requirements.txt
├── frontend/
│   ├── index.html          # App shell
│   ├── css/
│   │   └── main.css        # Full dark theme stylesheet
│   └── js/
│       ├── app.js          # Main UI controller
│       ├── portfolio.js    # State management
│       ├── charts.js       # Treemap, line chart, donut
│       ├── api.js          # Backend fetch layer + demo data
│       └── storage.js      # localStorage persistence
└── README.md
```

---

## Risk Score Methodology

The risk score (1–10) is a weighted composite of three sub-scores:

| Component | Weight | Method |
|---|---|---|
| Concentration | 40% | Herfindahl-Hirschman Index (HHI) on portfolio weights |
| Sector Diversity | 30% | Inverse of unique sector count, normalized |
| Volatility | 30% | 30-day rolling standard deviation of daily returns |

**Score ranges:** 1–3 = Low risk · 4–6 = Moderate · 7–10 = High

---

## License

MIT — free to use, modify, and distribute.

---

## Contributing

PRs welcome. Open an issue first for large changes.

---

*Built with Python, Flask, yfinance, Chart.js, and D3.js. No paid APIs. No data leaves your browser.*
