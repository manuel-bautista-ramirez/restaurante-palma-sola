@echo off
echo ========================================
echo SOLUCION COMPLETA
echo ========================================
echo.

echo [1/3] Reactivando firewall...
netsh advfirewall set allprofiles state on

echo.
echo [2/3] Configurando reglas para puertos 3000 y 3001...
netsh advfirewall firewall delete rule name="Next.js Cliente 3000" >nul 2>&1
netsh advfirewall firewall delete rule name="Backend API 3001" >nul 2>&1
netsh advfirewall firewall add rule name="Next.js Cliente 3000" dir=in action=allow protocol=TCP localport=3000 profile=private,public
netsh advfirewall firewall add rule name="Backend API 3001" dir=in action=allow protocol=TCP localport=3001 profile=private,public

echo.
echo [3/3] Verificando estado...
netsh advfirewall show allprofiles state

echo.
echo ========================================
echo IMPORTANTE: Desactiva Radmin VPN
echo ========================================
echo.
echo Radmin VPN esta interfiriendo con la conexion de red.
echo Por favor:
echo 1. Busca el icono de Radmin VPN en la barra de tareas
echo 2. Haz clic derecho y selecciona "Salir" o "Desconectar"
echo 3. Luego recarga la pagina de login
echo.
pause
