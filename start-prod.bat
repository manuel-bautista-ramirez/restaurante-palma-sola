@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ============================================================
echo   Iniciando Restaurante La Palma Sola (PRODUCCIÓN)
echo ============================================================
echo.

REM Verificar que .env existe
if not exist ".env" (
    echo [ERROR] No existe archivo .env
    echo.
    echo Para produccion, ejecuta:
    echo     copy .env.production .env
    echo.
    pause
    exit /b 1
)

REM Verificar que el build existe
if not exist "server\dist\server.js" (
    echo [ERROR] No existe build del servidor
    echo.
    echo Ejecuta primero:
    echo     npm run build
    echo.
    pause
    exit /b 1
)

if not exist "client\.next" (
    echo [ERROR] No existe build del cliente
    echo.
    echo Ejecuta primero:
    echo     npm run build
    echo.
    pause
    exit /b 1
)

echo Iniciando servidor backend...
start "Servidor Backend" cmd /k "cd server && npm run start:prod"

timeout /t 3 /nobreak >nul

echo Iniciando frontend...
start "Frontend" cmd /k "cd client && npm run start"

echo.
echo ============================================================
echo   SERVICIOS INICIADOS
echo ============================================================
echo.
echo Frontend: http://localhost:3000
echo Backend:  http://localhost:3001
echo.
echo Presiona cualquier tecla para cerrar esta ventana
echo (los servicios continuaran corriendo en las otras ventanas)
echo ============================================================
pause
