@echo off
echo Starting Backend Server...
start "Backend API" /D "backend" npm run dev

echo Starting Frontend Dashboard...
start "Frontend Dashboard" npx serve frontend -p 3000 --listen tcp://0.0.0.0:3000

echo.
echo ===================================================
echo   Servers starting in new windows...
echo   Backend:  http://localhost:3001  /  http://192.168.1.79:3001
echo   Frontend: http://localhost:3000  /  http://192.168.1.79:3000
echo ===================================================
