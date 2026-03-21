@echo off
REM WanderPeak – Run Script (Windows)

echo.
echo   🏔️  WanderPeak – Starting up...
echo.

REM Check Python
where python >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo ❌  Python not found. Please install Python 3.8+ and add it to PATH.
    pause
    exit /b 1
)

REM Create venv
if not exist ".venv" (
    echo 📦  Creating virtual environment...
    python -m venv .venv
)

REM Activate
call .venv\Scripts\activate.bat

REM Install
echo 📦  Installing dependencies...
pip install -q -r requirements.txt

REM Create uploads dir
if not exist "static\uploads" mkdir static\uploads

echo.
echo   ✅  WanderPeak is running at:  http://localhost:5000
echo   Press Ctrl+C to stop.
echo.

python app.py
pause
