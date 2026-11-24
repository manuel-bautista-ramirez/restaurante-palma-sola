@echo off
echo ========================================
echo CONFIGURANDO RUTEO PARA RED LOCAL
echo ========================================
echo.

echo [1/3] Agregando ruta para red local 192.168.1.0/24 por Wi-Fi...
route add 192.168.1.0 mask 255.255.255.0 192.168.1.1 metric 1 interface 14

echo.
echo [2/3] Verificando la nueva ruta...
route print | findstr "192.168.1.0"

echo.
echo [3/3] Verificando rutas predeterminadas...
route print -4 | findstr "0.0.0.0"

echo.
echo ========================================
echo CONFIGURACION COMPLETADA
echo ========================================
echo.
echo Ahora prueba acceder desde tu navegador a:
echo   http://192.168.1.4:3000
echo.
echo Y desde tu movil:
echo   http://192.168.1.4:3000
echo.
pause
