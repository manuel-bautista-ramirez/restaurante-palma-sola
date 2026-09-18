# Configuración de Base de Datos MySQL

## Instrucciones de Instalación

### 1. Instalar MySQL
Asegúrate de tener MySQL instalado en tu sistema:
- Windows: Descargar desde https://dev.mysql.com/downloads/mysql/
- macOS: `brew install mysql`
- Linux: `sudo apt-get install mysql-server`

### 2. Iniciar el servicio MySQL
```bash
# Windows
net start MySQL

# macOS
brew services start mysql

# Linux
sudo systemctl start mysql
```

### 3. Crear la base de datos
```bash
# Iniciar sesión en MySQL
mysql -u root -p

# Ejecutar el script de creación
source ruta/a/server/database/schema.sql
```

O desde la línea de comandos:
```bash
mysql -u root -p < server/database/schema.sql
```

### 4. Configurar el usuario administrador
El esquema incluye un usuario admin por defecto con la contraseña hash generada.

Para cambiar la contraseña:
```bash
cd server/database
node setup_admin.js tu_nueva_contraseña
```

Luego ejecuta el SQL generado en tu base de datos MySQL.

### 5. Verificar la conexión
El servidor debería conectarse automáticamente si el archivo `.env` tiene las credenciales correctas:
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_contraseña
DB_NAME=restaurante_palma_sola
```

## Estructura de la Base de Datos

### Tablas Principales:
- **usuarios**: Usuarios del sistema (admin, meseros, cajeros, etc.)
- **mesas**: Mesas del restaurante
- **categorias**: Categorías de productos
- **productos**: Productos del menú
- **inventario**: Control de stock
- **movimientos_inventario**: Historial de movimientos de inventario
- **pedidos**: Pedidos de clientes
- **detalle_pedido**: Items de cada pedido
- **cuentas**: Cuentas por mesa
- **pagos**: Registro de pagos

## Datos Iniciales
El esquema incluye:
- 5 categorías de productos
- 10 mesas con diferentes capacidades
- 1 usuario administrador (usuario: admin)

## Troubleshooting

### Error de conexión
Verifica que:
1. MySQL esté corriendo
2. Las credenciales en `.env` sean correctas
3. La base de datos `restaurante_palma_sola` exista

### Permisos de usuario
Si usas un usuario diferente de root, asegúrate de que tenga permisos:
```sql
GRANT ALL PRIVILEGES ON restaurante_palma_sola.* TO 'tu_usuario'@'localhost';
FLUSH PRIVILEGES;
```