# 🚀 Guía de Instalación en Producción

## Restaurante La Palma Sola - Sistema POS & KDS

Esta guía detalla los pasos para instalar y configurar el sistema en un entorno de producción.

---

## 📋 Requisitos Previos

### Software
- **Node.js** 18+ (LTS recomendado)
- **MySQL** 8.0+ o **MariaDB** 10.5+
- **Windows** 10/11 (para los scripts .bat)

### Hardware Mínimo
- CPU: 2 núcleos
- RAM: 4 GB
- Disco: 20 GB libres

---

## 🔧 Instalación

### Opción 1: Instalación Automática (Recomendada)

El instalador automático configura todo por ti:

```batch
install-prod.bat
```

Este script:
1. ✅ Verifica Node.js
2. ✅ Instala todas las dependencias
3. ✅ Configura MySQL (pide puerto y contraseña)
4. ✅ Crea la base de datos y tablas
5. ✅ Genera `.env.production` con:
   - JWT único para esta instalación
   - Configuración de MySQL
   - Variables de entorno de producción
6. ✅ (Opcional) Carga datos iniciales
7. ✅ Compila servidor y cliente
8. ✅ Configura respaldos automáticos cada 3 horas

### Opción 2: Instalación Manual

Si prefieres instalar manualmente:

#### 1. Instalar dependencias
```bash
npm run install:all
```

#### 2. Configurar MySQL
- Asegúrate de que MySQL esté corriendo
- Crea un usuario con contraseña fuerte
- Ejecuta el schema:
```bash
mysql -u root -p < database/init.sql
```

#### 3. Configurar variables de entorno
Copia y edita `.env.production`:
```bash
copy .env.production .env
```

Edita `.env` y cambia:
- `DB_PASSWORD` → tu contraseña de MySQL
- `ALLOWED_ORIGINS` → IPs de dispositivos que accederán (opcional)
- `CLIENT_URL` → URL donde se servirá el frontend

#### 4. Generar JWT_SECRET (si no usaste el instalador)
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Copia el resultado y pégalo en `JWT_SECRET` en `.env`.

#### 5. Compilar para producción
```bash
npm run build
```

Esto compila:
- Servidor: TypeScript → JavaScript (`server/dist/`)
- Cliente: Next.js → build optimizado (`client/.next/`)

---

## 🚀 Iniciar en Producción

### Usando el script automático
```batch
start-prod.bat
```

Este script:
- Verifica que `.env` existe
- Verifica que los builds existen
- Inicia el servidor backend en una ventana
- Inicia el frontend en otra ventana

### Manualmente

#### Terminal 1 - Servidor Backend
```bash
cd server
npm run start:prod
```

#### Terminal 2 - Frontend
```bash
cd client
npm run start
```

---

## 🌐 Acceso al Sistema

### Local
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:3001/api`
- WebSocket: `ws://localhost:3001`

### En Red
El sistema detecta automáticamente tu IP de red:
- Frontend: `http://[TU-IP]:3000` (ej: `http://192.168.1.3:3000`)
- Backend API: `http://[TU-IP]:3001/api`
- WebSocket: `ws://[TU-IP]:3001`

Para cambiar de red, simplemente reinicia el servidor.

---

## 🔒 Seguridad

### Variables de Entorno Críticas

**⚠️ Nunca compartas estos valores:**
- `JWT_SECRET` - Secreto para tokens de autenticación
- `DB_PASSWORD` - Contraseña de MySQL

### Cambiar después de la instalación

#### Rotar JWT_SECRET
```bash
# Generar nuevo secreto
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Actualizar en .env
# Reiniciar el servidor
# (Todos los usuarios deberán iniciar sesión nuevamente)
```

#### Cambiar contraseña de MySQL
```bash
# En MySQL:
ALTER USER 'root'@'localhost' IDENTIFIED BY 'nueva_contraseña';
FLUSH PRIVILEGES;

# Actualizar DB_PASSWORD en .env
# Reiniciar el servidor
```

### CORS en Producción

Por defecto, el sistema:
- ✅ Solo permite acceso desde `CLIENT_URL` en producción
- ✅ Rechaza requests sin origen en producción
- ✅ Puedes agregar orígenes adicionales en `ALLOWED_ORIGINS`

Ejemplo:
```env
ALLOWED_ORIGINS=http://tablet1.restaurante.com:3000,http://tablet2.restaurante.com:3000
```

---

## 💾 Backups Automáticos

El instalador configura una tarea programada de Windows que hace respaldos cada 3 horas.

### Ubicación de respaldos
```
server/database/backups/
├── mysql_full_20261117_120000.sql
├── mysql_full_20261117_150000.sql
└── backup_log.txt
```

### Configuración manual
Edita `server/scripts/backup-config.txt`:
```
MYSQLDUMP=C:\ruta\a\mysqldump.exe
DB_PORT=3306
DB_USER=root
DB_PASS=tu_contraseña
DB_NAME=restaurante_palma_sola
BACKUP_DIR=C:\ruta\backups
```

### Backup manual
```batch
server\scripts\backup-db.bat
```

### Restaurar backup
```bash
mysql -u root -p restaurante_palma_sola < server/database/backups/mysql_full_YYYYMMDD_HHMMSS.sql
```

---

## 📊 Monitoreo

### Verificar que el sistema está corriendo
```bash
# Ver si puerto 3001 está en uso (backend)
netstat -ano | findstr :3001

# Ver si puerto 3000 está en uso (frontend)
netstat -ano | findstr :3000
```

### Logs
- **Backend**: Se muestran en la terminal donde corre el servidor
- **Frontend**: Se muestran en la terminal donde corre el cliente
- **Backup**: `server/database/backups/backup_log.txt`

---

## 🛠️ Solución de Problemas

### El servidor no inicia

**Error: "No existe archivo .env"**
```bash
copy .env.production .env
# Edita .env con tus configuraciones
```

**Error: "No existe build del servidor"**
```bash
npm run build:server
```

**Error: "No existe build del cliente"**
```bash
npm run build:client
```

### Error de conexión a MySQL

**Verifica que MySQL esté corriendo:**
```bash
# Windows
net start MySQL80

# O desde Services.msc busca "MySQL"
```

**Verifica puerto y contraseña en .env:**
```env
DB_PORT=3306
DB_PASSWORD=tu_contraseña_real
```

### WebSocket no funciona en red

Esto es normal con Turbopack en modo de red. Los errores de WebSocket en consola son esperados, pero la aplicación funciona correctamente.

### Puerto en uso

```bash
# Encontrar proceso
netstat -ano | findstr :3000

# Matar proceso
taskkill /F /PID <PID>
```

---

## 🔄 Actualizar el Sistema

### 1. Hacer backup antes de actualizar
```batch
server\scripts\backup-db.bat
```

### 2. Actualizar código
```bash
git pull origin main
# o
# Descarga nueva versión
```

### 3. Actualizar dependencias
```bash
npm run install:all
```

### 4. Recompilar
```bash
npm run build
```

### 5. Reiniciar servicios
Cierra las ventanas del servidor y frontend, luego ejecuta:
```batch
start-prod.bat
```

---

## 📝 Notas Importantes

### Dependencias del Servidor

Hay **39 vulnerabilidades** en las dependencias del servidor (todas asociadas a Jest/ts-jest):

- 34 vulnerabilidades de alta severidad
- 5 vulnerabilidades de moderada severidad

**Estado actual:** No se recomienda corregir estas vulnerabilidades.

**Por qué no es crítico para producción:**
- Jest es solo para testing
- No se usa en tiempo de ejecución
- Las vulnerabilidades no afectan la operación del sistema
- Intentar corregir con `npm audit fix --force` crea conflictos de dependencias

**Nota:** Si planeas ejecutar tests extensivamente en el futuro, considera actualizar Jest manualmente con cuidado, revisando la compatibilidad con ts-jest.

### Base de Datos

- **Desarrollo**: SQLite (archivo local)
- **Producción**: MySQL/MariaDB (recomendado)

### Variables de Entorno

- `.env` → Usado en desarrollo
- `.env.production` → Plantilla para producción
- **Nunca** commits `.env` al repositorio

---

## 🆘 Soporte

Para problemas técnicos:
1. Revisa esta guía
2. Revisa `SEGURIDAD.md` para temas de seguridad
3. Revisa `README.md` para información general
4. Revisa los logs del servidor

---

## ✅ Checklist Pre-Producción

Antes de ir a producción, verifica:

- [ ] Node.js 18+ instalado
- [ ] MySQL/MariaDB corriendo
- [ ] Contraseña fuerte de MySQL configurada
- [ ] JWT_SECRET único generado
- [ ] `.env` configurado correctamente
- [ ] Base de datos creada (`database/init.sql`)
- [ ] Datos iniciales cargados (opcional)
- [ ] Servidor compilado (`npm run build:server`)
- [ ] Cliente compilado (`npm run build:client`)
- [ ] Backup automático configurado
- [ ] Firewall permite puertos 3000 y 3001
- [ ] HTTPS configurado (si es acceso externo)

---

**Última actualización**: 2026-11-17
**Versión**: 1.0.0
