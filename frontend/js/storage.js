const STORAGE_KEY = "stocklens_holdings_v2";

export function saveHoldings(holdings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings));
  } catch (e) {
    console.error("Storage save failed:", e);
  }
}

export function loadHoldings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

export function clearHoldings() {
  localStorage.removeItem(STORAGE_KEY);
}

export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
