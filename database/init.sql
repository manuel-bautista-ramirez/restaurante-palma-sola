-- ============================================================
-- Restaurante La Palma Sola — Esquema MySQL
-- Generado a partir del esquema SQLite actual (sqliteSchema.ts)
-- Ejecutar: mysql -u root -p < database/init.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS restaurante_palma_sola
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE restaurante_palma_sola;

-- ------------------------------------------------------------
-- Usuarios del sistema
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    usuario VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('administrador', 'mesero', 'cajero', 'cocinero', 'barman') NOT NULL,
    activo TINYINT(1) DEFAULT 1,
    foto_url MEDIUMTEXT,
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_usuarios_rol ON usuarios(rol);

-- ------------------------------------------------------------
-- Mesas
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mesas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero INT NOT NULL UNIQUE,
    capacidad INT DEFAULT 4,
    zona VARCHAR(50),
    estado ENUM('disponible', 'ocupada', 'en_proceso', 'servido',
                'esperando_pago', 'pagada', 'reservada', 'fuera_de_servicio')
           DEFAULT 'disponible',
    cliente_reserva VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_mesas_estado ON mesas(estado);

-- ------------------------------------------------------------
-- Categorías del menú
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categorias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion TEXT,
    activa TINYINT(1) DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- Productos
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    categoria_id INT NOT NULL,
    codigo VARCHAR(20) UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10, 2) NOT NULL,
    area ENUM('cocina', 'bar', 'barra', 'general') DEFAULT 'cocina',
    disponible TINYINT(1) DEFAULT 1,
    controla_inventario TINYINT(1) DEFAULT 0,
    ingredientes TEXT,
    guarniciones TEXT,
    modificadores TEXT,
    eliminado TINYINT(1) DEFAULT 0,
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_productos_categoria ON productos(categoria_id);
CREATE INDEX idx_productos_area ON productos(area);
CREATE INDEX idx_productos_disponible ON productos(disponible);
CREATE INDEX idx_productos_codigo ON productos(codigo);
CREATE INDEX idx_productos_eliminado ON productos(eliminado);

-- ------------------------------------------------------------
-- Inventario (existencias por producto)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    producto_id INT NOT NULL UNIQUE,
    existencia_actual INT DEFAULT 0,
    existencia_minima INT DEFAULT 5,
    ultima_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- Movimientos de inventario
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS movimientos_inventario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    inventario_id INT NOT NULL,
    tipo_movimiento ENUM('entrada', 'salida_venta', 'salida_merma', 'ajuste') NOT NULL,
    cantidad INT NOT NULL,
    motivo TEXT,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inventario_id) REFERENCES inventario(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_movimientos_inventario ON movimientos_inventario(inventario_id);

-- ------------------------------------------------------------
-- Insumos de almacén (materia prima: fríos y al tiempo)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS insumos_almacen (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    categoria ENUM('frio', 'tiempo') NOT NULL DEFAULT 'frio',
    unidad_medida VARCHAR(30) NOT NULL DEFAULT 'unidades',
    stock_actual DECIMAL(10, 2) NOT NULL DEFAULT 0,
    stock_minimo DECIMAL(10, 2) NOT NULL DEFAULT 1,
    costo_unitario DECIMAL(10, 2) DEFAULT 0,
    ubicacion VARCHAR(100),
    notas TEXT,
    fecha_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_insumos_almacen_categoria ON insumos_almacen(categoria);

-- ------------------------------------------------------------
-- Movimientos de almacén
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS movimientos_almacen (
    id INT AUTO_INCREMENT PRIMARY KEY,
    insumo_id INT NOT NULL,
    tipo_movimiento ENUM('entrada', 'salida', 'merma', 'ajuste') NOT NULL,
    cantidad DECIMAL(10, 2) NOT NULL,
    motivo TEXT,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (insumo_id) REFERENCES insumos_almacen(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_movimientos_almacen_insumo ON movimientos_almacen(insumo_id);

-- ------------------------------------------------------------
-- Pedidos / comandas
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    mesa_id INT NOT NULL,
    mesero_id INT NOT NULL,
    estado ENUM('pendiente', 'en_preparacion', 'listo', 'servido', 'cancelado')
           DEFAULT 'pendiente',
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
    FOREIGN KEY (mesero_id) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_pedidos_mesa ON pedidos(mesa_id);
CREATE INDEX idx_pedidos_mesero ON pedidos(mesero_id);
CREATE INDEX idx_pedidos_estado ON pedidos(estado);
CREATE INDEX idx_pedidos_fecha ON pedidos(fecha_creacion);

-- ------------------------------------------------------------
-- Detalle de pedidos (items)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS detalle_pedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10, 2) NOT NULL,
    observaciones TEXT,
    estado_item ENUM('pendiente', 'en_preparacion', 'listo',
                     'en_entrega', 'servido', 'entregado')
                DEFAULT 'pendiente',
    fecha_inicio_preparacion DATETIME NULL,
    fecha_servido DATETIME NULL,
    fecha_listo DATETIME NULL,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_detalle_pedido_pedido ON detalle_pedido(pedido_id);
CREATE INDEX idx_detalle_pedido_producto ON detalle_pedido(producto_id);
CREATE INDEX idx_detalle_pedido_estado ON detalle_pedido(estado_item);

-- ------------------------------------------------------------
-- Cuentas (tickets / comandas por cobrar)
-- pedido_id es nullable: una cuenta puede agrupar varios pedidos
-- (pedido_ids guarda la lista "1,2,3")
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cuentas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    mesa_id INT NOT NULL,
    pedido_id INT NULL UNIQUE,
    pedido_ids TEXT,
    subtotal DECIMAL(10, 2) NOT NULL,
    descuento DECIMAL(10, 2) DEFAULT 0,
    total DECIMAL(10, 2) NOT NULL,
    estado ENUM('abierta', 'pre_cuenta', 'pendiente_confirmacion', 'pagada')
           DEFAULT 'abierta',
    fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
    fecha_cierre DATETIME NULL,
    mesero_id INT NULL,
    cajero_id INT NULL,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (mesero_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    FOREIGN KEY (cajero_id) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_cuentas_mesa ON cuentas(mesa_id);
CREATE INDEX idx_cuentas_pedido ON cuentas(pedido_id);
CREATE INDEX idx_cuentas_estado ON cuentas(estado);

-- ------------------------------------------------------------
-- Pagos
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pagos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cuenta_id INT NOT NULL,
    cajero_id INT NOT NULL,
    metodo_pago ENUM('efectivo', 'tarjeta', 'tarjeta_credito',
                     'tarjeta_debito', 'transferencia') NOT NULL,
    monto DECIMAL(10, 2) NOT NULL,
    efectivo_recibido DECIMAL(10, 2) DEFAULT 0,
    cambio DECIMAL(10, 2) DEFAULT 0,
    referencia VARCHAR(100),
    fecha_pago DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cuenta_id) REFERENCES cuentas(id) ON DELETE RESTRICT,
    FOREIGN KEY (cajero_id) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_pagos_cuenta ON pagos(cuenta_id);
CREATE INDEX idx_pagos_cajero ON pagos(cajero_id);
CREATE INDEX idx_pagos_metodo ON pagos(metodo_pago);

-- ------------------------------------------------------------
-- Configuración del restaurante (fila única, id = 1)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS configuracion_restaurante (
    id INT PRIMARY KEY DEFAULT 1,
    nombre_comercial VARCHAR(150) NOT NULL DEFAULT 'Restaurante La Palma Sola',
    telefono VARCHAR(30),
    direccion VARCHAR(255),
    horario_atencion VARCHAR(100) DEFAULT '10:00 - 22:00',
    actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO configuracion_restaurante (id, nombre_comercial)
VALUES (1, 'Restaurante La Palma Sola');
