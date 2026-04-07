from flask import Flask, request, jsonify
from flask_cors import CORS
import price_service as ps
import risk_engine as re
import traceback

app = Flask(__name__)
CORS(app)

@app.route("/api/health")
def health():
    return jsonify({"status": "ok", "message": "StockLens API running"})

@app.route("/api/price/<ticker>")
def get_price(ticker):
    try:
        data = ps.get_price(ticker.upper())
        if not data:
            return jsonify({"error": f"Ticker '{ticker}' not found"}), 404
        return jsonify(data)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route("/api/prices", methods=["POST"])
def get_prices_batch():
    try:
        body = request.get_json()
        tickers = body.get("tickers", [])
        if not tickers:
            return jsonify({}), 200
        data = ps.get_prices_batch([t.upper() for t in tickers])
        return jsonify(data)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route("/api/history/<ticker>")
def get_history(ticker):
    try:
        period = request.args.get("period", "1y")
        if period not in ["1mo", "3mo", "6mo", "1y", "2y", "5y"]:
            period = "1y"
        data = ps.get_history(ticker.upper(), period)
        return jsonify(data)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route("/api/portfolio/history", methods=["POST"])
def portfolio_history():
    try:
        body = request.get_json()
        holdings = body.get("holdings", [])
        period = body.get("period", "1y")
        data = ps.compute_portfolio_history(holdings, period)
        return jsonify(data)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route("/api/risk", methods=["POST"])
def compute_risk():
    try:
        body = request.get_json()
        holdings = body.get("holdings", [])
        if not holdings:
            return jsonify({"error": "No holdings provided"}), 400
        tickers = [h["ticker"].upper() for h in holdings]
        prices = ps.get_prices_batch(tickers)
        sectors = ps.get_sector_info(tickers)
        for h in holdings:
            h["ticker"] = h["ticker"].upper()
        result = re.compute_risk(holdings, prices, sectors)
        return jsonify(result)
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route("/api/search/<query>")
def search(query):
    try:
        results = ps.search_ticker(query)
        return jsonify(results)
    except Exception as e:
        return jsonify([]), 200

@app.route("/api/sectors", methods=["POST"])
def get_sectors():
    try:
        body = request.get_json()
        tickers = [t.upper() for t in body.get("tickers", [])]
        sectors = ps.get_sector_info(tickers)
        return jsonify(sectors)
    except Exception as e:
        traceback.print_exc()
        return jsonify({}), 500

if __name__ == "__main__":
    print("Starting StockLens API on http://localhost:5000")
    app.run(debug=True, port=5000)
