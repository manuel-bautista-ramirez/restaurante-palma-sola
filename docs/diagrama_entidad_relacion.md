# Diagrama Entidad-Relación (DER) y Esquema de Base de Datos
## Restaurante La Palma Sola

---

### Diagrama ER (Mermaid)

```mermaid
erDiagram
    USUARIOS ||--o{ PEDIDOS : "atiende (mesero)"
    USUARIOS ||--o{ PAGOS : "procesa (cajero)"
    MESAS ||--o{ PEDIDOS : "pertenece_a"
    CATEGORIAS ||--o{ PRODUCTOS : "clasifica"
    PRODUCTOS ||--o{ DETALLE_PEDIDO : "incluido_en"
    PRODUCTOS ||--o| INVENTARIO : "posee_existencia"
    PEDIDOS ||--|{ DETALLE_PEDIDO : "contiene"
    PEDIDOS ||--o| CUENTAS : "genera"
    CUENTAS ||--|{ PAGOS : "se_liquida_con"
    INVENTARIO ||--o{ MOVIMIENTOS_INVENTARIO : "registra"

    USUARIOS {
        int id PK
        string nombre
        string usuario
        string password_hash
        enum rol "administrador, mesero, cajero, cocinero, barman"
        boolean activo
    }

    MESAS {
        int id PK
        int numero
        int capacidad
        enum estado "disponible, ocupada, en_proceso, servido, esperando_pago, pagada"
    }

    CATEGORIAS {
        int id PK
        string nombre
        string descripcion
    }

    PRODUCTOS {
        int id PK
        int categoria_id FK
        string codigo
        string nombre
        string descripcion
        decimal precio
        enum area "cocina, bar"
        boolean disponible
        string imagen_url
    }

    PEDIDOS {
        int id PK
        int mesa_id FK
        int mesero_id FK
        enum estado "pendiente, en_preparacion, listo, servido, cancelado"
        datetime fecha_creacion
    }

    DETALLE_PEDIDO {
        int id PK
        int pedido_id FK
        int producto_id FK
        int cantidad
        decimal precio_unitario
        string observaciones
        enum estado_item "pendiente, en_preparacion, listo, servido"
    }

    CUENTAS {
        int id PK
        int mesa_id FK
        int pedido_id FK
        decimal subtotal
        decimal descuento
        decimal total
        enum estado "abierta, pre_cuenta, pagada"
        datetime fecha_cierre
    }

    PAGOS {
        int id PK
        int cuenta_id FK
        int cajero_id FK
        enum metodo_pago "efectivo, tarjeta, transferencia"
        decimal monto
        decimal efectivo_recibido
        decimal cambio
        string referencia
        datetime fecha_pago
    }

    INVENTARIO {
        int id PK
        int producto_id FK
        int existencia_actual
        int existencia_minima
    }

    MOVIMIENTOS_INVENTARIO {
        int id PK
        int inventario_id FK
        enum tipo_movimiento "entrada, salida_venta, salida_merma, ajuste"
        int cantidad
        string motivo
        datetime fecha
    }
```

---

### Script SQL (`database/schema.sql`)

```sql
-- Creación de la base de datos para Restaurante La Palma Sola
CREATE DATABASE IF NOT EXISTS restaurante_palma_sola CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE restaurante_palma_sola;

-- Tabla de Usuarios
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    usuario VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('administrador', 'mesero', 'cajero', 'cocinero', 'barman') NOT NULL,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de Mesas
CREATE TABLE mesas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero INT UNIQUE NOT NULL,
    capacidad INT DEFAULT 4,
    estado ENUM('disponible', 'ocupada', 'en_proceso', 'servido', 'esperando_pago', 'pagada') DEFAULT 'disponible'
);

-- Tabla de Categorías
CREATE TABLE categorias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL,
    descripcion TEXT
);

-- Tabla de Productos
CREATE TABLE productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    categoria_id INT NOT NULL,
    codigo VARCHAR(20) UNIQUE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10, 2) NOT NULL,
    area ENUM('cocina', 'bar') NOT NULL,
    disponible BOOLEAN DEFAULT TRUE,
    imagen_url VARCHAR(255),
    FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE CASCADE
);

-- Tabla de Pedidos
CREATE TABLE pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    mesa_id INT NOT NULL,
    mesero_id INT NOT NULL,
    estado ENUM('pendiente', 'en_preparacion', 'listo', 'servido', 'cancelado') DEFAULT 'pendiente',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id),
    FOREIGN KEY (mesero_id) REFERENCES usuarios(id)
);

-- Tabla Detalle de Pedidos
CREATE TABLE detalle_pedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10, 2) NOT NULL,
    observaciones TEXT,
    estado_item ENUM('pendiente', 'en_preparacion', 'listo', 'servido') DEFAULT 'pendiente',
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- Tabla Cuentas
CREATE TABLE cuentas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    mesa_id INT NOT NULL,
    pedido_id INT NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    descuento DECIMAL(10, 2) DEFAULT 0.00,
    total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    estado ENUM('abierta', 'pre_cuenta', 'pagada') DEFAULT 'abierta',
    fecha_cierre TIMESTAMP NULL,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id),
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id)
);

-- Tabla Pagos (Soporte para Pagos Mixtos)
CREATE TABLE pagos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cuenta_id INT NOT NULL,
    cajero_id INT NOT NULL,
    metodo_pago ENUM('efectivo', 'tarjeta', 'transferencia') NOT NULL,
    monto DECIMAL(10, 2) NOT NULL,
    efectivo_recibido DECIMAL(10, 2) DEFAULT 0.00,
    cambio DECIMAL(10, 2) DEFAULT 0.00,
    referencia VARCHAR(100),
    fecha_pago TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cuenta_id) REFERENCES cuentas(id),
    FOREIGN KEY (cajero_id) REFERENCES usuarios(id)
);

-- Tabla Inventario
CREATE TABLE inventario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    producto_id INT UNIQUE NOT NULL,
    existencia_actual INT NOT NULL DEFAULT 0,
    existencia_minima INT NOT NULL DEFAULT 5,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE
);

-- Tabla Movimientos de Inventario
CREATE TABLE movimientos_inventario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    inventario_id INT NOT NULL,
    tipo_movimiento ENUM('entrada', 'salida_venta', 'salida_merma', 'ajuste') NOT NULL,
    cantidad INT NOT NULL,
    motivo TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inventario_id) REFERENCES inventario(id)
);
```
