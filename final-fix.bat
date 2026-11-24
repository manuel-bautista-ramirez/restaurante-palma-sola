@echo off
echo ========================================
echo CONFIGURACION FINAL
echo ========================================
echo.

echo [1/2] Reactivando firewall...
netsh advfirewall set allprofiles state on

echo.
echo [2/2] Configurando reglas para puertos 3000 y 3001...
netsh advfirewall firewall delete rule name="Next.js Cliente 3000" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001" >nul 2>&1
netsh advfirewall firewall add rule name="Next.js Cliente 3000" dir=in action=allow protocol=TCP localport=3000 profile=private,public
netsh advfirewall firewall add rule name="Backend API 3001" dir=in action=allow protocol=TCP localport=3001 profile=private,public

echo.
echo Verificando configuracion...
netsh advfirewall show allprofiles state

echo.
echo ========================================
echo CONFIGURACION COMPLETADA
echo ========================================
echo.
echo IMPORTANTE: Ignora los errores de WebSocket HMR
echo Son solo para recarga en caliente en desarrollo
echo No afectan el funcionamiento del login
echo.
echo Prueba acceder:
echo   Desde tu PC: http://192.168.1.4:3000
echo   Desde tu movil: http://192.168.1.4:3000
echo.
pause
