@echo off
echo ========================================
echo ELIMINANDO TODAS LAS RUTAS DE RADMIN VPN
echo ========================================
echo.

echo [1/3] Eliminando ruta persistente...
route delete 0.0.0.0 mask 0.0.0.0 26.0.0.1 metric 9256

echo.
echo [2/3] Eliminando ruta activa...
route delete 0.0.0.0 mask 0.0.0.0 26.0.0.1

echo.
echo [3/3] Verificando rutas restantes...
route print -4 | findstr "0.0.0.0"

echo.
echo ========================================
echo VERIFICANDO RUTAS PERSISTENTES
echo ========================================
route print -4 | findstr /A /C:"Rutas persistentes" -A 5

echo.
echo Si la ruta de Radmin sigue apareciendo, necesitas:
echo 1. Desinstalar Radmin VPN completamente
echo 2. O reiniciar la computadora
echo.
pause
