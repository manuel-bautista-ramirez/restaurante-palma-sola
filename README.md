# Restaurante La Palma Sola - Sistema POS & KDS

Sistema de gestión de restaurante con punto de venta (POS) y Kitchen Display System (KDS) en tiempo real.

## 🚀 Configuración Rápida

### Requisitos Previos
- Node.js 18+ 
- npm o yarn
- MongoDB (base de datos)

### Instalación

1. **Clonar el repositorio**
```bash
git clone <repository-url>
cd restaurante-palma-sola
```

2. **Instalar dependencias**
```bash
# Servidor (Backend)
cd server
npm install

# Cliente (Frontend)  
cd ../client
npm install
```

3. **Configurar base de datos**
```bash
cd ../database
# Configurar conexión MongoDB en server/.env
```

4. **Iniciar servidores**

**En una terminal - Servidor Backend:**
```bash
cd server
npm run dev
```

**En otra terminal - Cliente Frontend:**
```bash
cd client
npm run dev
```

## 📡 Configuración de Red

El sistema detecta automáticamente tu IP de red y configura el acceso tanto local como en red.

### Acceso Local
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:3001/api`

### Acceso en Red
El script `client/scripts/auto-update-config.js` detecta automáticamente tu IP de red:

- Frontend: `http://[TU-IP]:3000` (ej: `http://192.168.1.3:3000`)
- Backend API: `http://[TU-IP]:3001/api`

**Para cambiar de red:** Simplemente reinicia el servidor con `npm run dev` y el sistema detectará automáticamente la nueva IP.

## 🔧 Configuración de Variables de Entorno

### Servidor (server/.env)
```env
PORT=3001
MONGODB_URI=mongodb://localhost:27017/restaurante-palma-sola
JWT_SECRET=tu-secret-key-aqui
```

### Cliente (client/.env)
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

## 🌐 Verificación de WebSocket

El WebSocket funciona automáticamente cuando el servidor está corriendo. No se requiere verificación adicional manual.

**URL del WebSocket:**
- Local: `ws://localhost:3001`
- Red: `ws://[TU-IP]:3001` (ej: `ws://192.168.1.3:3001`)

El sistema detecta automáticamente la IP de red y configura la conexión WebSocket dinámicamente.

## 🏗️ Estructura del Proyecto

```
restaurante-palma-sola/
├── client/                 # Frontend Next.js
│   ├── src/
│   │   ├── components/    # Componentes React
│   │   ├── services/      # API y Socket.io
│   │   ├── stores/        # Zustand stores
│   │   └── views/         # Páginas
│   ├── scripts/           # Scripts de configuración
│   └── next.config.ts     # Configuración Next.js
├── server/                # Backend Node.js
│   ├── src/
│   │   ├── controllers/   # Controladores
│   │   ├── models/        # Modelos MongoDB
│   │   ├── routes/        # Rutas Express
│   │   └── socket/        # Socket.io
│   └── .env              # Variables de entorno
└── database/              # Scripts de base de datos
```

## 🎯 Características Principales

- 🍽️ **Gestión de Mesas**: Control en tiempo real de mesas
- 📋 **Comandero Digital**: Sistema de toma de pedidos
- 👨‍🍳 **Kitchen Display System**: Pantalla de cocina en tiempo real
- 💰 **Caja**: Gestión de pagos y cierre de cuentas
- 📊 **Reportes**: Análisis de ventas por período
- 🔔 **Notificaciones**: Alertas en tiempo real vía WebSocket
- 📱 **Responsive**: Funciona en desktop y móvil

## 🔍 Solución de Problemas

### WebSocket no funciona en red
El sistema usa Turbopack que tiene limitaciones con WebSocket en modo de red. Los errores de WebSocket son normales cuando accedes desde la IP de red, pero la aplicación funciona correctamente.

### Puerto en uso
```bash
# Windows
netstat -ano | findstr :3000
taskkill /F /PID <PID>

# Linux/Mac  
lsof -ti:3000 | xargs kill -9
```

### Base de datos no conecta
Verifica que MongoDB esté corriendo:
```bash
# Windows
net start MongoDB

# Linux/Mac
sudo systemctl start mongodb
# o
mongod
```

## 📞 Soporte

Para soporte técnico, contacta al equipo de desarrollo o revisa la documentación en el directorio `docs/`.

---

**Desarrollado con ❤️ para Restaurante La Palma Sola**

**onfiguración del Restaurante
Información del negocio, horarios, configuración general**
