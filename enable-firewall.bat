@echo off
echo ========================================
echo REACTIVANDO FIREWALL
echo ========================================
echo.

echo Reactivando firewall...
netsh advfirewall set allprofiles state on

echo Recreando reglas para puertos 3000 y 3001...
netsh advfirewall firewall add rule name="Next.js Cliente 3000" dir=in action=allow protocol=TCP localport=3000 profile=any
netsh advfirewall firewall add rule name="Backend API 3001" dir=in action=allow protocol=TCP localport=3001 profile=any

echo.
echo ========================================
echo FIREWALL REACTIVADO
echo ========================================
echo.
pause
