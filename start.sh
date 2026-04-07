#!/bin/bash
echo "Starting StockLens..."
echo ""

# Install dependencies
cd backend
pip install -r requirements.txt --quiet

# Start backend in background
python app.py &
BACKEND_PID=$!
echo "Backend started (PID: $BACKEND_PID) at http://localhost:5000"

# Wait for backend
sleep 1

# Open frontend
cd ../frontend
echo "Opening frontend..."
if [[ "$OSTYPE" == "darwin"* ]]; then
  open index.html
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
  xdg-open index.html 2>/dev/null || echo "Open frontend/index.html in your browser"
fi

echo ""
echo "StockLens running. Press Ctrl+C to stop."
wait $BACKEND_PID
