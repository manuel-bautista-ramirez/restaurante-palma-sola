@echo off
echo ========================================
echo DESINSTALANDO RADMIN VPN
echo ========================================
echo.

echo Buscando Radmin VPN en el sistema...
wmic product where "name like '%Radmin%VPN%'" get name,version

echo.
echo Si Radmin VPN aparece arriba, vamos a desinstalarlo...
wmic product where "name like '%Radmin%VPN%'" call uninstall /nointeractive

echo.
echo Si la desinstalacion no funciono, haz lo siguiente manualmente:
echo 1. Ve a Configuracion de Windows -^> Aplicaciones
echo 2. Busca "Radmin VPN"
echo 3. Haz clic en Desinstalar
echo 4. Reinicia la computadora
echo.
echo ========================================
echo IMPORTANTE: REINICIA LA COMPUTADORA
echo ========================================
echo.
echo Despues de reiniciar:
echo 1. Ejecuta: npm run dev
echo 2. Accede desde tu movil a: http://192.168.1.4:3000
echo.
pause
