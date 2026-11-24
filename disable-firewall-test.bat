@echo off
echo ========================================
echo DESACTIVANDO FIREWALL TEMPORALMENTE
echo ========================================
echo.
echo ADVERTENCIA: Esto desactivara el firewall de Windows temporalmente.
echo Solo para pruebas. Recuerda reactivarlo despues.
echo.
pause

echo Desactivando firewall...
netsh advfirewall set allprofiles state off

echo.
echo ========================================
echo FIREWALL DESACTIVADO
echo ========================================
echo.
echo Ahora prueba acceder desde tu movil a: http://192.168.1.4:3000
echo.
echo Cuando termines, ejecuta el script enable-firewall.bat para reactivarlo
echo.
pause
