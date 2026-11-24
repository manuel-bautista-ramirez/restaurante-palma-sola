@echo off
echo ========================================
echo Configurando Firewall para el Restaurante
echo ========================================
echo.

echo Eliminando reglas antiguas...
netsh advfirewall firewall delete rule name="Next.js Cliente 3000" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001" >nul 2>&1
netsh advfirewall firewall delete rule name="Next.js Cliente 3000 Allow" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001 Allow" >nul 2>&1

echo Creando regla para puerto 3000 (Next.js Cliente)...
netsh advfirewall firewall add rule name="Next.js Cliente 3000" dir=in action=allow protocol=TCP localport=3000 profile=any

echo Creando regla para puerto 3001 (Backend API)...
netsh advfirewall firewall add rule name="Backend API 3001" dir=in action=allow protocol=TCP localport=3001 profile=any

echo.
echo ========================================
echo Reglas de firewall configuradas
echo ========================================
echo.
echo Mostrando reglas:
netsh advfirewall firewall show rule name="Next.js Cliente 3000"
netsh advfirewall firewall show rule name="Backend API 3001"
echo.
pause
