# Base de Datos — Restaurante La Palma Sola

El sistema soporta dos motores, seleccionados por la variable `DB_CLIENT` en `.env`:

| Motor | Cuándo se usa | Archivo de datos |
|---|---|---|
| **SQLite** (default en desarrollo) | `DB_CLIENT=sqlite` o sin definir fuera de producción | `server/database/dev_palma_sola.sqlite` |
| **MySQL/MariaDB** | `DB_CLIENT=mysql` o `NODE_ENV=production` | Servidor MySQL externo |

Ambos motores comparten el mismo contrato (`SqliteAdapter` / `MysqlAdapter`), así que
modelos, servicios, controladores y respaldos funcionan igual en los dos.

---

## SQLite (desarrollo)

No requiere instalación. El esquema se crea solo al arrancar
(`initSqliteSchema` en `sqliteSchema.ts`) y el seeder corre únicamente si la
base está vacía.

Para usar un archivo distinto: `SQLITE_FILE=/ruta/al/archivo.sqlite`

---

## Migrar a MySQL

### 1. Instalar y arrancar MySQL/MariaDB

```bash
# Windows (servicio)
net start MySQL80        # o el nombre de tu servicio

# Verificar puerto (el .env usa 3307; ajústalo si tu MySQL usa otro)
mysql -u root -p -P 3307
```

### 2. Crear la base de datos y tablas

```bash
mysql -u root -p -P 3307 < database/init.sql
```

`database/init.sql` crea la BD `restaurante_palma_sola` y las 14 tablas
con el esquema actual (incluye `foto_url`, `insumos_almacen`,
`configuracion_restaurante`, estados `en_entrega`/`pendiente_confirmacion`, etc.).

### 3. Sembrar datos iniciales (opcional)

```bash
cd server
npm run seed
```

Crea 6 usuarios (password: `palmasola123`), 10 mesas, 6 categorías y 18 productos.
**Ojo:** el seeder borra el contenido de las tablas antes de insertar —
úsalo solo en una base vacía o cuando quieras resetear.

### 4. Activar MySQL en `.env`

```env
DB_CLIENT=mysql
DB_HOST=localhost
DB_PORT=3307
DB_USER=root
DB_PASSWORD=tu_password
DB_NAME=restaurante_palma_sola
```

### 5. Reiniciar el servidor

```bash
npm run dev
```

Deberías ver: `✅ Conexión a MySQL establecida correctamente`

---

## Respaldos

Los respaldos JSON (Admin → Respaldos) funcionan en ambos motores.
El campo `engine` del respaldo indica con qué motor fue creado;
al restaurar, las tablas se filtran por las columnas existentes en el motor actual.

## Migrar datos existentes de SQLite → MySQL

1. Con SQLite activo, crea un respaldo desde Admin → Respaldos (o `POST /api/admin/backups`).
2. Activa `DB_CLIENT=mysql` y crea el esquema (`init.sql`).
3. Restaura el respaldo desde Admin → Respaldos.
   - Nota: el respaldo guarda los `id` originales, así que las relaciones se conservan.

## Estructura de tablas

`usuarios`, `mesas`, `categorias`, `productos`, `inventario`,
`movimientos_inventario`, `insumos_almacen`, `movimientos_almacen`,
`pedidos`, `detalle_pedido`, `cuentas`, `pagos`, `configuracion_restaurante`.

## Troubleshooting

- **Error de conexión**: verifica que MySQL esté corriendo, las credenciales
  del `.env` y que `DB_CLIENT=mysql` esté definido.
- **Permisos**: `GRANT ALL PRIVILEGES ON restaurante_palma_sola.* TO 'usuario'@'localhost'; FLUSH PRIVILEGES;`
