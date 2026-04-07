import { state, subscribe, initPortfolio, refreshPrices, refreshRisk, addHolding, removeHolding, computeSummary, exportCSV } from "./portfolio.js";
import { renderTreemap, renderLineChart, renderDonutChart } from "./charts.js";
import { getHistory, getPortfolioHistory, searchTicker, checkHealth } from "./api.js";

const fmt = n => Math.abs(n) >= 10000000
  ? "₹" + (n / 10000000).toFixed(2) + "Cr"
  : Math.abs(n) >= 100000
  ? "₹" + (n / 100000).toFixed(2) + "L"
  : "₹" + n.toLocaleString("en-IN");

const fmtNum = (n, digits = 2) => n >= 0 ? "+" + n.toFixed(digits) : n.toFixed(digits);

let currentPage = "dashboard";
let currentPeriod = "1y";
let searchTimeout = null;
let apiOnline = false;

// ── TOAST ─────────────────────────────────────────────────────────────────────
function toast(msg, type = "success") {
  const container = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${type === "success" ? "✓" : "!"}</span> ${msg}`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── NAV ───────────────────────────────────────────────────────────────────────
function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  document.getElementById(`page-${page}`)?.classList.add("active");
  document.querySelector(`[data-page="${page}"]`)?.classList.add("active");
  renderPage(page);
}

// ── RENDER SUMMARY METRICS ────────────────────────────────────────────────────
function renderMetrics() {
  const s = computeSummary();
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.innerHTML = val; };

  set("m-invested", s.totalInvested > 0 ? fmt(s.totalInvested) : "—");
  set("m-current", s.totalCurrent > 0 ? fmt(s.totalCurrent) : "—");
  set("m-pl", s.totalInvested > 0
    ? `<span class="${s.totalPL >= 0 ? "metric-up" : "metric-dn"}">${fmt(s.totalPL)} (${fmtNum(s.totalPLPct)}%)</span>`
    : "—");
  set("m-day", s.count > 0
    ? `<span class="${s.dayPct >= 0 ? "metric-up" : "metric-dn"}">${fmtNum(s.dayPct)}% (${fmt(s.dayChange)})</span>`
    : "—");
  set("m-count", s.count ? `${s.count} holdings` : "No holdings");
}

// ── RENDER HOLDINGS TABLE ─────────────────────────────────────────────────────
function renderHoldingsTable() {
  const tbody = document.getElementById("holdingsBody");
  if (!tbody) return;

  if (!state.holdings.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--text3);">
      No holdings yet — click "Add Holding" to get started
    </td></tr>`;
    return;
  }

  tbody.innerHTML = state.holdings.map(h => {
    const p = state.prices[h.ticker];
    const ltp = p ? p.ltp : h.avg_price;
    const invested = h.qty * h.avg_price;
    const current = h.qty * ltp;
    const pl = current - invested;
    const plPct = invested > 0 ? (pl / invested) * 100 : 0;
    const dayChg = p ? p.day_change : 0;
    const isUp = pl >= 0;
    const dayUp = dayChg >= 0;
    const shortTicker = h.ticker.replace(".NS", "").replace(".BO", "");

    return `<tr>
      <td>
        <div style="display:flex;flex-direction:column;gap:2px;">
          <span class="ticker-pill">${shortTicker}</span>
          <span class="stock-name">${h.name}</span>
        </div>
      </td>
      <td>${h.qty}</td>
      <td>₹${h.avg_price.toLocaleString("en-IN")}</td>
      <td style="font-weight:500;">${p ? "₹" + ltp.toLocaleString("en-IN") : "—"}</td>
      <td style="color:var(--text2);">${fmt(Math.round(invested))}</td>
      <td style="font-weight:500;">${p ? fmt(Math.round(current)) : "—"}</td>
      <td><span class="${isUp ? "badge-up" : "badge-dn"}">${isUp ? "+" : ""}${plPct.toFixed(1)}% (${fmt(Math.round(pl))})</span></td>
      <td class="${dayUp ? "metric-up" : "metric-dn"}" style="font-size:13px;">${dayUp ? "+" : ""}${dayChg.toFixed(2)}%</td>
      <td>
        <div class="td-actions">
          <button class="btn-icon del" onclick="window._deleteHolding('${h.id}')" title="Remove">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
          </button>
        </div>
      </td>
    </tr>`;
  }).join("");
}

// ── RENDER RISK PAGE ──────────────────────────────────────────────────────────
function renderRisk() {
  const r = state.risk;
  if (!r) {
    document.getElementById("riskContent").innerHTML = `<div class="loading"><div class="spinner"></div>Loading risk analysis...</div>`;
    refreshRisk().then(renderRisk);
    return;
  }
  const cls = r.overall < 4 ? "low" : r.overall < 7 ? "moderate" : "high";

  document.getElementById("riskScore").className = `risk-big ${cls}`;
  document.getElementById("riskScore").textContent = r.overall.toFixed(1);
  document.getElementById("riskLabel").className = `risk-badge ${cls}`;
  document.getElementById("riskLabel").textContent = r.label;

  const setBar = (id, valId, val, max = 10) => {
    const el = document.getElementById(id);
    const ve = document.getElementById(valId);
    if (el) el.style.width = Math.round((val / max) * 100) + "%";
    if (ve) ve.textContent = val.toFixed(1);
    const color = val < 4 ? "#22c55e" : val < 7 ? "#f59e0b" : "#ef4444";
    if (el) el.style.background = color;
  };

  setBar("barConcentration", "valConcentration", r.concentration);
  setBar("barDiversity", "valDiversity", r.diversity);
  setBar("barVolatility", "valVolatility", r.volatility);

  renderDonutChart(r.sector_allocation);

  // Insights
  const insights = [];
  if (r.concentration > 7) insights.push({ type: "warn", title: "High concentration", text: "Your portfolio is heavily concentrated in a few stocks. Consider diversifying to reduce single-stock risk." });
  else insights.push({ type: "good", title: "Good diversification", text: "Your holdings are spread reasonably well. Keep adding different stocks to further reduce concentration risk." });
  if (r.diversity < 4) insights.push({ type: "warn", title: "Low sector diversity", text: "You're invested in very few sectors. Adding stocks from different industries can improve risk-adjusted returns." });
  else insights.push({ type: "good", title: "Multi-sector exposure", text: "You have exposure across multiple sectors, which helps cushion sector-specific downturns." });
  if (r.volatility > 6) insights.push({ type: "warn", title: "Above-average volatility", text: "Your portfolio is more volatile than the market average. If you have a shorter time horizon, consider adding defensive stocks." });

  document.getElementById("insightsList").innerHTML = insights.map(i =>
    `<div class="insight-card ${i.type}"><div class="insight-title">${i.title}</div>${i.text}</div>`
  ).join("");
}

// ── RENDER PAGE ───────────────────────────────────────────────────────────────
async function renderPage(page) {
  if (page === "dashboard") {
    renderMetrics();
    renderHoldingsTable();
    renderTreemap(state.holdings, state.prices);
    await loadAndRenderChart();
  } else if (page === "holdings") {
    renderHoldingsTable();
  } else if (page === "analysis") {
    renderRisk();
  }
}

// ── CHART LOADING ─────────────────────────────────────────────────────────────
async function loadAndRenderChart() {
  const canvas = document.getElementById("lineChart");
  if (!canvas) return;

  if (!state.holdings.length) {
    renderLineChart([], null, currentPeriod);
    return;
  }

  try {
    const [portfolioHist, benchmarkHist] = await Promise.all([
      getPortfolioHistory(state.holdings, currentPeriod),
      getHistory("^NSEI", currentPeriod).catch(() => getHistory("SPY", currentPeriod).catch(() => []))
    ]);
    renderLineChart(portfolioHist, benchmarkHist, currentPeriod);
  } catch (e) {
    console.error("Chart load failed:", e);
    renderLineChart([], null, currentPeriod);
  }
}

// ── MODAL ─────────────────────────────────────────────────────────────────────
function openAddModal() {
  document.getElementById("addModal").classList.add("open");
  document.getElementById("tickerInput").focus();
}

function closeModal() {
  document.getElementById("addModal").classList.remove("open");
  document.getElementById("addForm").reset();
  document.getElementById("autocompleteList").innerHTML = "";
  document.getElementById("autocompleteList").style.display = "none";
}

async function handleAddHolding() {
  const ticker = document.getElementById("tickerInput").value.trim().toUpperCase();
  const qty = parseFloat(document.getElementById("qtyInput").value);
  const avgPrice = parseFloat(document.getElementById("priceInput").value);
  const buyDate = document.getElementById("dateInput").value;
  const name = document.getElementById("nameInput").value.trim() || ticker;

  if (!ticker || !qty || !avgPrice) { toast("Please fill all required fields", "error"); return; }
  if (qty <= 0 || avgPrice <= 0) { toast("Qty and price must be positive", "error"); return; }

  const btn = document.getElementById("addBtn");
  btn.disabled = true;
  btn.textContent = "Adding...";

  try {
    addHolding({ ticker, name, qty, avg_price: avgPrice, buy_date: buyDate });
    closeModal();
    toast(`${ticker} added to portfolio`);
    renderMetrics();
    renderHoldingsTable();
    renderTreemap(state.holdings, state.prices);
    if (apiOnline) {
      await refreshPrices();
      renderMetrics();
      renderHoldingsTable();
      renderTreemap(state.holdings, state.prices);
    }
  } catch (e) {
    toast("Failed to add holding: " + e.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Add Holding";
  }
}

// ── TICKER SEARCH ─────────────────────────────────────────────────────────────
function handleTickerInput(e) {
  const q = e.target.value.trim();
  clearTimeout(searchTimeout);
  if (q.length < 2) {
    document.getElementById("autocompleteList").style.display = "none";
    return;
  }
  searchTimeout = setTimeout(async () => {
    try {
      const results = await searchTicker(q);
      const list = document.getElementById("autocompleteList");
      if (!results.length) { list.style.display = "none"; return; }
      list.innerHTML = results.map(r => `
        <div class="autocomplete-item" onclick="window._selectTicker('${r.ticker}', '${r.name.replace(/'/g, "\\'")}')">
          <span class="autocomplete-ticker">${r.ticker}</span>
          <span class="autocomplete-name">${r.name}</span>
        </div>
      `).join("");
      list.style.display = "block";
    } catch {}
  }, 300);
}

window._selectTicker = (ticker, name) => {
  document.getElementById("tickerInput").value = ticker;
  document.getElementById("nameInput").value = name;
  document.getElementById("autocompleteList").style.display = "none";
};

// ── DELETE HOLDING ────────────────────────────────────────────────────────────
window._deleteHolding = (id) => {
  const h = state.holdings.find(h => h.id === id);
  if (!h) return;
  if (!confirm(`Remove ${h.ticker} from portfolio?`)) return;
  removeHolding(id);
  toast(`${h.ticker} removed`);
  renderMetrics();
  renderHoldingsTable();
  renderTreemap(state.holdings, state.prices);
};

// ── STATUS CHECK ──────────────────────────────────────────────────────────────
async function checkAPIStatus() {
  apiOnline = await checkHealth();
  const el = document.getElementById("apiStatus");
  if (el) {
    el.textContent = apiOnline ? "API online" : "Demo mode (API offline)";
    el.style.color = apiOnline ? "var(--green)" : "var(--amber)";
  }
  return apiOnline;
}

// ── REFRESH ───────────────────────────────────────────────────────────────────
async function handleRefresh() {
  const btn = document.getElementById("refreshBtn");
  if (btn) { btn.disabled = true; btn.textContent = "Refreshing..."; }
  try {
    await checkAPIStatus();
    if (apiOnline) {
      await refreshPrices();
      toast("Prices updated");
    } else {
      toast("Backend offline — using cached data", "error");
    }
    renderPage(currentPage);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Refresh Prices"; }
  }
}

// ── INIT ──────────────────────────────────────────────────────────────────────
async function init() {
  // State subscriptions
  subscribe((event) => {
    if (["prices", "holdings", "init"].includes(event)) {
      renderMetrics();
      if (currentPage === "dashboard") {
        renderHoldingsTable();
        renderTreemap(state.holdings, state.prices);
      } else if (currentPage === "holdings") {
        renderHoldingsTable();
      }
    }
    if (event === "risk" && currentPage === "analysis") renderRisk();
  });

  // Check API
  apiOnline = await checkAPIStatus();

  // Init with demo if no saved holdings
  const { loadHoldings } = await import("./storage.js");
  const saved = loadHoldings();

  if (saved.length > 0) {
    await initPortfolio(false);
    if (apiOnline) await refreshPrices();
  } else {
    await initPortfolio(!apiOnline);
  }

  // Wire up nav
  document.querySelectorAll(".nav-item[data-page]").forEach(btn => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.page));
  });

  // Wire up period tabs
  document.querySelectorAll(".period-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".period-tab").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentPeriod = btn.dataset.period;
      loadAndRenderChart();
    });
  });

  // Wire up buttons
  document.getElementById("addHoldingBtn")?.addEventListener("click", openAddModal);
  document.getElementById("addHoldingBtn2")?.addEventListener("click", openAddModal);
  document.getElementById("closeModal")?.addEventListener("click", closeModal);
  document.getElementById("cancelBtn")?.addEventListener("click", closeModal);
  document.getElementById("addBtn")?.addEventListener("click", handleAddHolding);
  document.getElementById("refreshBtn")?.addEventListener("click", handleRefresh);
  document.getElementById("exportBtn")?.addEventListener("click", () => { exportCSV(); toast("CSV exported"); });
  document.getElementById("tickerInput")?.addEventListener("input", handleTickerInput);

  // Close modal on overlay click
  document.getElementById("addModal")?.addEventListener("click", e => {
    if (e.target.id === "addModal") closeModal();
  });

  // ESC key closes modal
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeModal();
  });

  // Go to dashboard
  navigateTo("dashboard");
}

init().catch(console.error);
