-- ============================================
-- ESQUEMA DE BASE DE DATOS RESTAURANTE PALMA SOLA
-- ============================================

-- Crear base de datos
CREATE DATABASE IF NOT EXISTS restaurante_palma_sola 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

USE restaurante_palma_sola;

-- ============================================
-- TABLA: usuarios
-- ============================================
CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    usuario VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('administrador', 'mesero', 'cajero', 'cocinero', 'barman') NOT NULL,
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_usuario (usuario),
    INDEX idx_rol (rol)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: mesas
-- ============================================
CREATE TABLE IF NOT EXISTS mesas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    numero INT NOT NULL UNIQUE,
    capacidad INT DEFAULT 4,
    estado ENUM('disponible', 'en_proceso', 'esperando_pago', 'reservada') DEFAULT 'disponible',
    INDEX idx_estado (estado),
    INDEX idx_numero (numero)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: categorias
-- ============================================
CREATE TABLE IF NOT EXISTS categorias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion TEXT,
    activa BOOLEAN DEFAULT TRUE,
    INDEX idx_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: productos
-- ============================================
CREATE TABLE IF NOT EXISTS productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    categoria_id INT NOT NULL,
    codigo VARCHAR(20) UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL,
    area ENUM('barra', 'cocina', 'general') DEFAULT 'general',
    disponible BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE RESTRICT,
    INDEX idx_categoria (categoria_id),
    INDEX idx_area (area),
    INDEX idx_disponible (disponible),
    INDEX idx_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: inventario
-- ============================================
CREATE TABLE IF NOT EXISTS inventario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    producto_id INT NOT NULL UNIQUE,
    existencia_actual INT DEFAULT 0,
    existencia_minima INT DEFAULT 5,
    ultima_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
    INDEX idx_producto (producto_id),
    INDEX idx_stock (existencia_actual)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: movimientos_inventario
-- ============================================
CREATE TABLE IF NOT EXISTS movimientos_inventario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    inventario_id INT NOT NULL,
    tipo_movimiento ENUM('entrada', 'salida_venta', 'salida_merma', 'ajuste') NOT NULL,
    cantidad INT NOT NULL,
    motivo TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inventario_id) REFERENCES inventario(id) ON DELETE CASCADE,
    INDEX idx_inventario (inventario_id),
    INDEX idx_tipo (tipo_movimiento),
    INDEX idx_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: pedidos
-- ============================================
CREATE TABLE IF NOT EXISTS pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    mesa_id INT NOT NULL,
    mesero_id INT NOT NULL,
    estado ENUM('pendiente', 'en_preparacion', 'listo', 'servido', 'cancelado') DEFAULT 'pendiente',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
    FOREIGN KEY (mesero_id) REFERENCES usuarios(id) ON DELETE RESTRICT,
    INDEX idx_mesa (mesa_id),
    INDEX idx_mesero (mesero_id),
    INDEX idx_estado (estado),
    INDEX idx_fecha (fecha_creacion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: detalle_pedido
-- ============================================
CREATE TABLE IF NOT EXISTS detalle_pedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    observaciones TEXT,
    estado_item ENUM('pendiente', 'en_preparacion', 'listo', 'en_entrega', 'servido', 'entregado') DEFAULT 'pendiente',
    fecha_inicio_preparacion TIMESTAMP NULL,
    fecha_servido TIMESTAMP NULL,
    fecha_listo TIMESTAMP NULL,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT,
    INDEX idx_pedido (pedido_id),
    INDEX idx_producto (producto_id),
    INDEX idx_estado_item (estado_item)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: cuentas
-- ============================================
CREATE TABLE IF NOT EXISTS cuentas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    mesa_id INT NOT NULL,
    pedido_id INT NOT NULL UNIQUE,
    pedido_ids TEXT DEFAULT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    descuento DECIMAL(10,2) DEFAULT 0,
    total DECIMAL(10,2) NOT NULL,
    estado ENUM('abierta', 'pre_cuenta', 'pendiente_confirmacion', 'pagada') DEFAULT 'abierta',
    fecha_apertura TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_cierre TIMESTAMP NULL,
    mesero_id INT NULL,
    cajero_id INT NULL,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (mesero_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    FOREIGN KEY (cajero_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_mesa (mesa_id),
    INDEX idx_pedido (pedido_id),
    INDEX idx_estado (estado),
    INDEX idx_fecha (fecha_apertura)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TABLA: pagos
-- ============================================
CREATE TABLE IF NOT EXISTS pagos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cuenta_id INT NOT NULL,
    cajero_id INT NOT NULL,
    metodo_pago ENUM('efectivo', 'tarjeta', 'transferencia') NOT NULL,
    monto DECIMAL(10,2) NOT NULL,
    efectivo_recibido DECIMAL(10,2) DEFAULT 0,
    cambio DECIMAL(10,2) DEFAULT 0,
    referencia VARCHAR(100),
    fecha_pago TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cuenta_id) REFERENCES cuentas(id) ON DELETE RESTRICT,
    FOREIGN KEY (cajero_id) REFERENCES usuarios(id) ON DELETE RESTRICT,
    INDEX idx_cuenta (cuenta_id),
    INDEX idx_cajero (cajero_id),
    INDEX idx_metodo (metodo_pago),
    INDEX idx_fecha (fecha_pago)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- DATOS INICIALES
-- ============================================

-- Insertar categorías iniciales
INSERT INTO categorias (nombre, descripcion) VALUES
('Bebidas', 'Bebidas alcohólicas y no alcohólicas'),
('Entradas', 'Aperitivos y entradas'),
('Platos Fuertes', 'Platos principales'),
('Postres', 'Postres y dulces'),
('Snacks', 'Botanas y snacks');

-- Insertar mesas iniciales
INSERT INTO mesas (numero, capacidad) VALUES
(1, 2), (2, 2), (3, 4), (4, 4), (5, 6), (6, 6), (7, 8), (8, 8), (9, 10), (10, 10);

-- ============================================
-- USUARIO ADMINISTRADOR POR DEFECTO
-- Contraseña: tu_nueva_contraseña (hash bcrypt)
-- ============================================
INSERT INTO usuarios (nombre, usuario, password_hash, rol) VALUES
('Administrador', 'admin', '$2b$10$b4.qZdE3XTCgugULygfDVe7fNDArU11WgcTd3ODRJAYdKpO1rp6aC', 'administrador');

-- ============================================
-- COMENTARIOS DE USO
-- ============================================
-- Para crear el usuario admin con contraseña personalizada, ejecuta:
-- UPDATE usuarios SET password_hash = '$2b$10$TU_HASH_BCRYPT_REAL' WHERE usuario = 'admin';
-- Puedes generar el hash con: bcrypt.hash('tu_contraseña', 10)