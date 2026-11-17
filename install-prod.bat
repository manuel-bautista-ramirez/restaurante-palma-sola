@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ============================================================
echo   Instalador PRODUCCIÓN - Restaurante La Palma Sola
echo ============================================================
echo.

REM ============================================================
REM 1. Verificar Node.js
REM ============================================================
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js no esta instalado.
    echo         Descargalo de https://nodejs.org ^(version LTS^) e instalalo.
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node -v') do echo Node.js %%v detectado.
echo.

REM ============================================================
REM 2. Instalar dependencias
REM ============================================================
echo [1/5] Instalando dependencias ^(puede tardar varios minutos^)...
call npm run install:all
if errorlevel 1 (
    echo [ERROR] Fallo la instalacion de dependencias.
    pause
    exit /b 1
)
echo.

REM ============================================================
REM 3. Configuracion de MySQL
REM ============================================================
echo [2/5] Configuracion de base de datos MySQL
echo.
set /p "DB_PORT=Puerto de MySQL [3306]: "
if "%DB_PORT%"=="" set "DB_PORT=3306"
set /p "DB_PASS=Contrasena del usuario root ^(requerida para produccion^): "
if "%DB_PASS%"=="" (
    echo [ERROR] Contraseña requerida para produccion.
    pause
    exit /b 1
)
set /p "DB_USER=Usuario de MySQL [root]: "
if "%DB_USER%"=="" set "DB_USER=root"

REM Buscar el cliente mysql.exe en ubicaciones comunes
set "MYSQL_EXE="
for %%p in (
    "C:\wamp64\bin\mysql\mysql8.4.7\bin\mysql.exe"
    "C:\wamp64\bin\mysql\mysql8.4.6\bin\mysql.exe"
    "C:\wamp64\bin\mysql\mysql8.0.40\bin\mysql.exe"
    "C:\wamp64\bin\mariadb\mariadb11.4.9\bin\mysql.exe"
    "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"
    "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
    "C:\xampp\mysql\bin\mysql.exe"
) do (
    if not defined MYSQL_EXE if exist %%~p set "MYSQL_EXE=%%~p"
)
if not defined MYSQL_EXE (
    set /p "MYSQL_EXE=No encontre mysql.exe. Escribe la ruta completa: "
)
set "MYSQL_EXE=!MYSQL_EXE:"=!"

REM Probar conexion
echo.
echo Probando conexion a MySQL ^(puerto %DB_PORT%, usuario %DB_USER%^)...
"!MYSQL_EXE!" -u %DB_USER% -P %DB_PORT% -p%DB_PASS% -e "SELECT 1" >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se pudo conectar a MySQL.
    echo         Revisa que el servicio este encendido, el puerto y la contrasena.
    pause
    exit /b 1
)
echo Conexion establecida.
echo.

REM ============================================================
REM 4. Crear base de datos y tablas
REM ============================================================
echo [3/5] Creando base de datos y tablas...
"!MYSQL_EXE!" -u %DB_USER% -P %DB_PORT% -p%DB_PASS% < database\init.sql
if errorlevel 1 (
    echo [ERROR] Fallo al crear el esquema ^(init.sql^).
    pause
    exit /b 1
)
echo Esquema creado.
echo.

REM ============================================================
REM 5. Generar .env.production
REM ============================================================
echo [4/5] Generando archivo .env.production...
for /f %%s in ('powershell -NoProfile -Command "[guid]::NewGuid().ToString(''N'')+[guid]::NewGuid().ToString(''N'')"') do set "JWT_SECRET=%%s"
(
    echo PORT=3001
    echo NODE_ENV=production
    echo DB_CLIENT=mysql
    echo DB_HOST=localhost
    echo DB_PORT=%DB_PORT%
    echo DB_USER=%DB_USER%
    echo DB_PASSWORD=%DB_PASS%
    echo DB_NAME=restaurante_palma_sola
    echo JWT_SECRET=%JWT_SECRET%
    echo JWT_EXPIRES_IN=8h
    echo ALLOWED_ORIGINS=
    echo CLIENT_URL=http://localhost:3000
) > .env.production
echo .env.production creado.
echo.

REM ============================================================
REM 6. Datos iniciales ^(opcional^)
REM ============================================================
set /p "SEED=Quieres cargar datos iniciales ^(usuarios, mesas, productos base^)? [s/N]: "
if /i "!SEED!"=="s" (
    echo Cargando datos iniciales...
    pushd server
    set "DB_PASSWORD=%DB_PASS%"
    set "DB_CLIENT=mysql"
    call npm run seed
    popd
)
echo.

REM ============================================================
REM 7. Build de produccion
REM ============================================================
echo [5/5] Compilando para produccion...
echo.
echo Compilando servidor...
pushd server
call npm run build
if errorlevel 1 (
    echo [ERROR] Fallo la compilacion del servidor.
    pause
    exit /b 1
)
popd
echo Servidor compilado exitosamente.
echo.

echo Compilando cliente...
pushd client
call npm run build
if errorlevel 1 (
    echo [ERROR] Fallo la compilacion del cliente.
    pause
    exit /b 1
)
popd
echo Cliente compilado exitosamente.
echo.

REM ============================================================
REM 8. Respaldo automatico cada 3 horas
REM ============================================================
echo Configurando respaldo automatico de la base de datos...
set "MYSQLDUMP_EXE=!MYSQL_EXE:mysql.exe=mysqldump.exe!"
(
    echo MYSQLDUMP=!MYSQLDUMP_EXE!
    echo DB_PORT=%DB_PORT%
    echo DB_USER=%DB_USER%
    echo DB_PASS=%DB_PASS%
    echo DB_NAME=restaurante_palma_sola
    echo BACKUP_DIR=%~dp0server\database\backups
) > server\scripts\backup-config.txt

schtasks /create /tn "RestaurantePalmaSola-BackupDB" /sc hourly /mo 3 /tr "\"%~dp0server\scripts\backup-db.bat\"" /f >nul 2>&1
if errorlevel 1 (
    echo [AVISO] No se pudo crear la tarea programada. Puedes crearla manualmente.
) else (
    echo Tarea programada creada: respaldo automatico cada 3 horas.
)
echo.

echo ============================================================
echo   INSTALACION DE PRODUCCION COMPLETADA
echo ============================================================
echo.
echo Para iniciar el sistema en produccion:
echo     1. Copia .env.production a .env
echo     2. Ejecuta: npm run start:prod
echo.
echo Frontend: http://localhost:3000
echo Backend:  http://localhost:3001
echo.
echo Los respaldos se guardan en: server\database\backups\
echo.
echo IMPORTANTE:
echo - El JWT_SECRET generado es unico para esta instalacion
echo - La contrasena de MySQL esta configurada
echo - Los archivos compilados estan en:
echo   - server/dist/ ^(servidor^)
echo   - client/.next/ ^(cliente^)
echo ============================================================
pause
