@echo off
echo ========================================
echo ACTIVANDO FIREWALL
echo ========================================
echo.

netsh advfirewall set allprofiles state on

echo Configurando reglas...
netsh advfirewall firewall delete rule name="Next.js Cliente 3000" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001" >nul 2>&1
netsh advfirewall firewall add rule name="Next.js Cliente 3000" dir=in action=allow protocol=TCP localport=3000 profile=private,public
netsh advfirewall firewall add rule name="Backend API 3001" dir=in action=allow protocol=TCP localport=3001 profile=private,public

echo.
echo ========================================
echo PRUEBA MANUAL EN NAVEGADOR
echo ========================================
echo.
echo En tu navegador, abre esta URL directamente:
echo   http://192.168.1.4:3001/api/health
echo.
echo Deberias ver un JSON con el estado del servidor.
echo Si eso funciona, el problema es en el codigo del cliente.
echo.
pause
