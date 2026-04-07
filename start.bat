@echo off
echo Starting StockLens...
echo.
cd backend
pip install -r requirements.txt --quiet
start "StockLens Backend" python app.py
timeout /t 2 /nobreak >nul
cd ..\frontend
start "" "index.html"
echo.
echo StockLens is running!
echo Backend: http://localhost:5000
echo Open frontend/index.html in your browser
pause
