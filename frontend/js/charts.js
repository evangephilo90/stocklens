let lineChartInstance = null;
let donutChartInstance = null;

const SECTOR_COLORS = [
  "#3b82f6","#22c55e","#f59e0b","#ef4444","#14b8a6",
  "#8b5cf6","#f97316","#06b6d4","#84cc16","#ec4899",
];

export function renderTreemap(holdings, prices) {
  const container = document.getElementById("treemap");
  if (!container) return;
  container.innerHTML = "";

  if (!holdings.length) {
    container.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text3);font-size:13px;">No holdings yet</div>`;
    return;
  }

  const items = holdings.map(h => {
    const p = prices[h.ticker];
    const ltp = p ? p.ltp : h.avg_price;
    const value = h.qty * ltp;
    const plPct = ((ltp - h.avg_price) / h.avg_price) * 100;
    return { ...h, value, plPct, ltp };
  }).sort((a, b) => b.value - a.value);

  const total = items.reduce((s, i) => s + i.value, 0);
  const W = container.offsetWidth || 500;
  const H = container.offsetHeight || 200;

  // Squarified treemap
  function squarify(items, x, y, w, h) {
    if (!items.length) return [];
    const totalVal = items.reduce((s, i) => s + i.value, 0);
    const cells = [];
    let remaining = [...items];
    let cx = x, cy = y, cw = w, ch = h;

    while (remaining.length) {
      const isRow = cw >= ch;
      const available = isRow ? cw : ch;
      const band = isRow ? ch : cw;
      let row = [];
      let rowVal = 0;
      let bestRatio = Infinity;

      for (let i = 0; i < remaining.length; i++) {
        row.push(remaining[i]);
        rowVal += remaining[i].value;
        const ratio = worstRatio(row, rowVal, totalVal, available, band);
        if (ratio <= bestRatio) {
          bestRatio = ratio;
        } else {
          row.pop();
          rowVal -= remaining[i].value;
          break;
        }
      }

      const rowFrac = rowVal / totalVal;
      const bandUsed = isRow ? cw * rowFrac : ch * rowFrac;
      let pos = isRow ? cy : cx;

      row.forEach(item => {
        const frac = item.value / rowVal;
        const size = band * frac;
        cells.push(isRow
          ? { item, x: cx, y: pos, w: bandUsed, h: size }
          : { item, x: pos, y: cy, w: size, h: bandUsed }
        );
        pos += size;
      });

      if (isRow) { cx += bandUsed; cw -= bandUsed; }
      else { cy += bandUsed; ch -= bandUsed; }

      totalVal - rowVal;
      remaining = remaining.slice(row.length);
    }
    return cells;
  }

  function worstRatio(row, rowVal, total, avail, band) {
    const w = avail * (rowVal / total);
    return Math.max(...row.map(i => {
      const h = band * (i.value / rowVal);
      return Math.max(w / h, h / w);
    }));
  }

  const cells = squarify(items, 0, 0, W, H);

  cells.forEach(({ item, x, y, w, h }) => {
    if (w < 4 || h < 4) return;
    const isUp = item.plPct >= 0;
    const intensity = Math.min(Math.abs(item.plPct) / 20, 1);
    const bg = isUp
      ? `rgba(34,197,94,${0.15 + intensity * 0.45})`
      : `rgba(239,68,68,${0.15 + intensity * 0.45})`;
    const textColor = isUp ? "#86efac" : "#fca5a5";

    const cell = document.createElement("div");
    cell.className = "tm-cell";
    cell.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${bg};`;
    cell.title = `${item.name}\nLTP: ₹${item.ltp.toLocaleString()}\nP&L: ${item.plPct >= 0 ? "+" : ""}${item.plPct.toFixed(1)}%\nValue: ₹${Math.round(item.value).toLocaleString()}`;

    if (w > 50 && h > 35) {
      const shortName = item.ticker.replace(".NS", "").replace(".BO", "");
      cell.innerHTML = `
        <div class="tm-name" style="color:${textColor};">${shortName}</div>
        ${h > 50 ? `<div class="tm-pct" style="color:${textColor};opacity:0.8;">${item.plPct >= 0 ? "+" : ""}${item.plPct.toFixed(1)}%</div>` : ""}
      `;
    }
    container.appendChild(cell);
  });
}

export function renderLineChart(portfolioHistory, benchmarkHistory, period) {
  const canvas = document.getElementById("lineChart");
  if (!canvas) return;
  if (lineChartInstance) { lineChartInstance.destroy(); lineChartInstance = null; }

  if (!portfolioHistory || portfolioHistory.length === 0) {
    canvas.parentElement.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text3);font-size:13px;">Add holdings and refresh to see chart</div>`;
    return;
  }

  const firstVal = portfolioHistory[0].value;
  const portfolioNorm = portfolioHistory.map(d => ({
    x: d.date,
    y: parseFloat(((d.value / firstVal - 1) * 100).toFixed(2))
  }));

  const datasets = [{
    label: "Your Portfolio",
    data: portfolioNorm,
    parsing: { xAxisKey: "x", yAxisKey: "y" },
    borderColor: "#22c55e",
    backgroundColor: "rgba(34,197,94,0.06)",
    borderWidth: 2,
    pointRadius: 0,
    fill: true,
    tension: 0.4,
  }];

  if (benchmarkHistory && benchmarkHistory.length > 0) {
    const bFirst = benchmarkHistory[0].close;
    const benchNorm = benchmarkHistory.map(d => ({
      x: d.date,
      y: parseFloat(((d.close / bFirst - 1) * 100).toFixed(2))
    }));
    datasets.push({
      label: "Nifty50 / Benchmark",
      data: benchNorm,
      parsing: { xAxisKey: "x", yAxisKey: "y" },
      borderColor: "#3b82f6",
      borderWidth: 1.5,
      pointRadius: 0,
      fill: false,
      tension: 0.4,
      borderDash: [5, 4],
    });
  }

  lineChartInstance = new Chart(canvas, {
    type: "line",
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1a1e25",
          borderColor: "rgba(255,255,255,0.1)",
          borderWidth: 1,
          titleColor: "#8b90a0",
          bodyColor: "#eef0f4",
          callbacks: {
            label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y >= 0 ? "+" : ""}${ctx.parsed.y.toFixed(2)}%`
          }
        }
      },
      scales: {
        x: {
          type: "time",
          time: { unit: period === "1mo" ? "day" : period === "3mo" ? "week" : "month" },
          grid: { display: false, drawBorder: false },
          ticks: { color: "#545968", font: { size: 11 }, maxTicksLimit: 8 },
          border: { display: false },
        },
        y: {
          grid: { color: "rgba(255,255,255,0.04)", drawBorder: false },
          ticks: {
            color: "#545968", font: { size: 11 },
            callback: v => (v >= 0 ? "+" : "") + v.toFixed(1) + "%"
          },
          border: { display: false },
        }
      }
    }
  });
}

export function renderDonutChart(sectorAllocation) {
  const canvas = document.getElementById("donutChart");
  if (!canvas) return;
  if (donutChartInstance) { donutChartInstance.destroy(); donutChartInstance = null; }

  if (!sectorAllocation || !Object.keys(sectorAllocation).length) return;

  const labels = Object.keys(sectorAllocation);
  const data = Object.values(sectorAllocation);

  donutChartInstance = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: SECTOR_COLORS.slice(0, labels.length),
        borderColor: "#13161b",
        borderWidth: 3,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "68%",
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1a1e25",
          borderColor: "rgba(255,255,255,0.1)",
          borderWidth: 1,
          titleColor: "#8b90a0",
          bodyColor: "#eef0f4",
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.parsed.toFixed(1)}%`
          }
        }
      }
    }
  });

  // Render custom legend
  const legend = document.getElementById("sectorLegend");
  if (!legend) return;
  legend.innerHTML = labels.map((l, i) =>
    `<div class="sector-item">
      <div class="sector-dot" style="background:${SECTOR_COLORS[i]};"></div>
      <span>${l} <span style="color:var(--text3);">${data[i].toFixed(1)}%</span></span>
    </div>`
  ).join("");
}

export function destroyCharts() {
  if (lineChartInstance) { lineChartInstance.destroy(); lineChartInstance = null; }
  if (donutChartInstance) { donutChartInstance.destroy(); donutChartInstance = null; }
}
