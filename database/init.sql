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
    zona VARCHAR(50),
    estado ENUM('disponible', 'ocupada', 'en_proceso', 'servido', 'esperando_pago', 'pagada', 'reservada', 'fuera_de_servicio') DEFAULT 'disponible',
    cliente_reserva VARCHAR(100)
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

-- Tabla Movimientos de Almacén General (Insumos, Fríos y al Tiempo)
CREATE TABLE IF NOT EXISTS movimientos_almacen (
    id INT AUTO_INCREMENT PRIMARY KEY,
    insumo_id INT NOT NULL,
    tipo_movimiento ENUM('entrada', 'salida', 'merma', 'ajuste') NOT NULL,
    cantidad DECIMAL(10,2) NOT NULL,
    motivo TEXT,
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (insumo_id) REFERENCES insumos_almacen(id) ON DELETE CASCADE
);

-- Tabla Configuración del Restaurante
CREATE TABLE configuracion_restaurante (
    id INT PRIMARY KEY DEFAULT 1,
    nombre_comercial VARCHAR(100) NOT NULL DEFAULT 'Restaurante La Palma Sola',
    telefono VARCHAR(20),
    direccion TEXT,
    horario_atencion VARCHAR(50) DEFAULT '10:00 - 22:00',
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Inserción de configuración por defecto
INSERT INTO configuracion_restaurante (id, nombre_comercial, telefono, direccion, horario_atencion) VALUES
(1, 'Restaurante La Palma Sola', '', '', '10:00 - 22:00');

-- Inserción de un usuario administrador por defecto (password = admin123)
-- El hash de admin123 generado usando bcrypt para testing
INSERT INTO usuarios (nombre, usuario, password_hash, rol, activo) VALUES
('Administrador del Sistema', 'admin', '$2b$10$EpI3iV/sM9.b5H5h.CqC6OuGZt8d5sD6v/PzH9W6S5lOq.3r6/S', 'administrador', 1);
