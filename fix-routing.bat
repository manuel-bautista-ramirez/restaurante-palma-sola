@echo off
echo ========================================
echo ELIMINANDO RUTA PERSISTENTE DE RADMIN VPN
echo ========================================
echo.

echo Eliminando ruta persistente que fuerza trafico por Radmin VPN...
route delete 0.0.0.0 mask 0.0.0.0 26.0.0.1

echo.
echo Verificando rutas actuales...
route print -4 | findstr "0.0.0.0"

echo.
echo ========================================
echo RUTA ELIMINADA
echo ========================================
echo.
echo Ahora prueba acceder desde tu navegador a:
echo   http://192.168.1.4:3000
echo.
pause
