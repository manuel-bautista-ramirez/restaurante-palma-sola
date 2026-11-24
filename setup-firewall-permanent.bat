@echo off
echo ========================================
echo CONFIGURACION PERMANENTE DE FIREWALL
echo PARA RESTAURANTE LA PALMA SOLA
echo ========================================
echo.

echo Este script configurara el firewall para permitir acceso
echo desde la red local a los puertos 3000 y 3001.
echo.
pause

echo.
echo [1/5] Eliminando reglas antiguas...
netsh advfirewall firewall delete rule name="Next.js Cliente 3000" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001" >nul 2>&1
netsh advfirewall firewall delete rule name="Next.js Cliente 3000 Allow" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001 Allow" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend Puerto 3001" >nul 2>&1
echo     - Reglas antiguas eliminadas

echo.
echo [2/5] Creando regla para puerto 3000 (Next.js Cliente)...
netsh advfirewall firewall add rule name="Next.js Cliente 3000" dir=in action=allow protocol=TCP localport=3000 profile=any enable=yes
if %errorlevel% neq 0 (
    echo     ERROR: No se pudo crear la regla para puerto 3000
    pause
    exit /b 1
)
echo     - Regla para puerto 3000 creada

echo.
echo [3/5] Creando regla para puerto 3001 (Backend API)...
netsh advfirewall firewall add rule name="Backend API 3001" dir=in action=allow protocol=TCP localport=3001 profile=any enable=yes
if %errorlevel% neq 0 (
    echo     ERROR: No se pudo crear la regla para puerto 3001
    pause
    exit /b 1
)
echo     - Regla para puerto 3001 creada

echo.
echo [4/5] Creando regla para WebSockets (puerto 3001)...
netsh advfirewall firewall add rule name="WebSockets 3001" dir=in action=allow protocol=TCP localport=3001 profile=any enable=yes
echo     - Regla para WebSockets creada

echo.
echo [5/5] Verificando configuracion...
netsh advfirewall firewall show rule name="Next.js Cliente 3000" | findstr "Habilitada"
netsh advfirewall firewall show rule name="Backend API 3001" | findstr "Habilitada"

echo.
echo ========================================
echo CONFIGURACION COMPLETADA
echo ========================================
echo.
echo Las reglas de firewall han sido configuradas correctamente.
echo.
echo Ahora deberias poder acceder desde tu movil a:
echo   http://192.168.1.4:3000
echo.
echo Si sigues teniendo problemas, verifica:
echo 1. Que no tengas antivirus de terceros bloqueando conexiones
echo 2. Que el firewall de Windows este activo (netsh advfirewall show allprofiles)
echo 3. Que tu movil este en la misma red Wi-Fi
echo.
pause
