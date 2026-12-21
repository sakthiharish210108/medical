@echo off
title AuraCare AI Launcher (Laravel + React)

echo Checking AuraCare AI Backend (Laravel 12 on 127.0.0.1:8000)...
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo Backend is already running on http://127.0.0.1:8000
) else (
    echo Starting AuraCare AI Backend (Laravel 12 on 127.0.0.1:8000)...
    start "AuraCare Laravel API" cmd /k "cd /d ""%~dp0backend"" && C:\xampp\php\php.exe artisan serve --host=127.0.0.1 --port=8000"
)

echo Checking AuraCare AI Frontend (React Vite on localhost:5173)...
netstat -ano | findstr ":5173 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo Frontend is already running on http://localhost:5173
) else (
    echo Starting AuraCare AI Frontend (React Vite on localhost:5173)...
    start "AuraCare React UI" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"
)

echo.
echo Both servers ready!
echo Open: http://localhost:5173
echo API : http://127.0.0.1:8000/api/health
pause
