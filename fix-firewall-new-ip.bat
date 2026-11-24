@echo off
echo ========================================
echo CONFIGURACION DE FIREWALL PARA NUEVA IP
echo ========================================
echo.

netsh advfirewall set allprofiles state on

echo Eliminando reglas antiguas...
netsh advfirewall firewall delete rule name="Next.js Cliente 3000" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001" >nul 2>&1

echo Creando reglas para puertos 3000 y 3001...
netsh advfirewall firewall add rule name="Next.js Cliente 3000" dir=in action=allow protocol=TCP localport=3000 profile=private,public
netsh advfirewall firewall add rule name="Backend API 3001" dir=in action=allow protocol=TCP localport=3001 profile=private,public

echo.
echo ========================================
echo FIREWALL CONFIGURADO
echo ========================================
echo.
pause
