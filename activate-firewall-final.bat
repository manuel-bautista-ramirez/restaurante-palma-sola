@echo off
echo ========================================
echo ACTIVANDO FIREWALL Y CONFIGURANDO REGLAS
echo ========================================
echo.

echo Activando firewall...
netsh advfirewall set allprofiles state on

echo.
echo Configurando reglas para puertos 3000 y 3001...
netsh advfirewall firewall delete rule name="Next.js Cliente 3000" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001" >nul 2>&1
netsh advfirewall firewall add rule name="Next.js Cliente 3000" dir=in action=allow protocol=TCP localport=3000 profile=private,public
netsh advfirewall firewall add rule name="Backend API 3001" dir=in action=allow protocol=TCP localport=3001 profile=private,public

echo.
echo Verificando configuracion...
netsh advfirewall show allprofiles state
echo.
netsh advfirewall firewall show rule name="Next.js Cliente 3000" | findstr "Habilitada"
netsh advfirewall firewall show rule name="Backend API 3001" | findstr "Habilitada"

echo.
echo ========================================
echo CONFIGURACION COMPLETADA
echo ========================================
echo.
pause
