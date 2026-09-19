import Database from 'better-sqlite3';

export const initSqliteSchema = (db: Database.Database): void => {
    // Habilitar claves foráneas y WAL mode para concurrencia y velocidad
    db.pragma('foreign_keys = ON');
    db.pragma('journal_mode = WAL');

    db.exec(`
        -- ============================================
        -- TABLA: usuarios
        -- ============================================
        CREATE TABLE IF NOT EXISTS usuarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            usuario TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            rol TEXT CHECK(rol IN ('administrador', 'mesero', 'cajero', 'cocinero', 'barman')) NOT NULL,
            activo INTEGER DEFAULT 1,
            fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_usuarios_usuario ON usuarios(usuario);
        CREATE INDEX IF NOT EXISTS idx_usuarios_rol ON usuarios(rol);

        -- ============================================
        -- TABLA: mesas
        -- ============================================
        CREATE TABLE IF NOT EXISTS mesas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            numero INTEGER NOT NULL UNIQUE,
            capacidad INTEGER DEFAULT 4,
            estado TEXT CHECK(estado IN ('disponible', 'ocupada', 'en_proceso', 'servido', 'esperando_pago', 'pagada', 'reservada')) DEFAULT 'disponible'
        );
        CREATE INDEX IF NOT EXISTS idx_mesas_numero ON mesas(numero);
        CREATE INDEX IF NOT EXISTS idx_mesas_estado ON mesas(estado);

        -- ============================================
        -- TABLA: categorias
        -- ============================================
        CREATE TABLE IF NOT EXISTS categorias (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL UNIQUE,
            descripcion TEXT,
            activa INTEGER DEFAULT 1
        );
        CREATE INDEX IF NOT EXISTS idx_categorias_nombre ON categorias(nombre);

        -- ============================================
        -- TABLA: productos
        -- ============================================
        CREATE TABLE IF NOT EXISTS productos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            categoria_id INTEGER NOT NULL,
            codigo TEXT UNIQUE,
            nombre TEXT NOT NULL,
            descripcion TEXT,
            precio REAL NOT NULL,
            area TEXT CHECK(area IN ('cocina', 'bar', 'barra', 'general')) DEFAULT 'cocina',
            disponible INTEGER DEFAULT 1,
            fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE RESTRICT
        );
        CREATE INDEX IF NOT EXISTS idx_productos_categoria ON productos(categoria_id);
        CREATE INDEX IF NOT EXISTS idx_productos_area ON productos(area);
        CREATE INDEX IF NOT EXISTS idx_productos_disponible ON productos(disponible);
        CREATE INDEX IF NOT EXISTS idx_productos_codigo ON productos(codigo);

        -- ============================================
        -- TABLA: inventario
        -- ============================================
        CREATE TABLE IF NOT EXISTS inventario (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            producto_id INTEGER NOT NULL UNIQUE,
            existencia_actual INTEGER DEFAULT 0,
            existencia_minima INTEGER DEFAULT 5,
            ultima_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_inventario_producto ON inventario(producto_id);

        -- ============================================
        -- TABLA: movimientos_inventario
        -- ============================================
        CREATE TABLE IF NOT EXISTS movimientos_inventario (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            inventario_id INTEGER NOT NULL,
            tipo_movimiento TEXT CHECK(tipo_movimiento IN ('entrada', 'salida_venta', 'salida_merma', 'ajuste')) NOT NULL,
            cantidad INTEGER NOT NULL,
            motivo TEXT,
            fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (inventario_id) REFERENCES inventario(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_movimientos_inventario ON movimientos_inventario(inventario_id);

        -- ============================================
        -- TABLA: pedidos
        -- ============================================
        CREATE TABLE IF NOT EXISTS pedidos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            mesa_id INTEGER NOT NULL,
            mesero_id INTEGER NOT NULL,
            estado TEXT CHECK(estado IN ('pendiente', 'en_preparacion', 'listo', 'servido', 'cancelado')) DEFAULT 'pendiente',
            fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
            FOREIGN KEY (mesero_id) REFERENCES usuarios(id) ON DELETE RESTRICT
        );
        CREATE INDEX IF NOT EXISTS idx_pedidos_mesa ON pedidos(mesa_id);
        CREATE INDEX IF NOT EXISTS idx_pedidos_mesero ON pedidos(mesero_id);
        CREATE INDEX IF NOT EXISTS idx_pedidos_estado ON pedidos(estado);
        CREATE INDEX IF NOT EXISTS idx_pedidos_fecha ON pedidos(fecha_creacion);

        -- ============================================
        -- TABLA: detalle_pedido
        -- ============================================
        CREATE TABLE IF NOT EXISTS detalle_pedido (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pedido_id INTEGER NOT NULL,
            producto_id INTEGER NOT NULL,
            cantidad INTEGER NOT NULL,
            precio_unitario REAL NOT NULL,
            observaciones TEXT,
            estado_item TEXT CHECK(estado_item IN ('pendiente', 'en_preparacion', 'listo', 'servido')) DEFAULT 'pendiente',
            FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
            FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
        );
        CREATE INDEX IF NOT EXISTS idx_detalle_pedido_pedido ON detalle_pedido(pedido_id);
        CREATE INDEX IF NOT EXISTS idx_detalle_pedido_producto ON detalle_pedido(producto_id);
        CREATE INDEX IF NOT EXISTS idx_detalle_pedido_estado ON detalle_pedido(estado_item);

        -- ============================================
        -- TABLA: cuentas
        -- ============================================
        CREATE TABLE IF NOT EXISTS cuentas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            mesa_id INTEGER NOT NULL,
            pedido_id INTEGER NOT NULL UNIQUE,
            subtotal REAL NOT NULL,
            descuento REAL DEFAULT 0,
            total REAL NOT NULL,
            estado TEXT CHECK(estado IN ('abierta', 'pre_cuenta', 'pagada')) DEFAULT 'abierta',
            fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
            fecha_cierre DATETIME,
            FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
            FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_cuentas_mesa ON cuentas(mesa_id);
        CREATE INDEX IF NOT EXISTS idx_cuentas_pedido ON cuentas(pedido_id);
        CREATE INDEX IF NOT EXISTS idx_cuentas_estado ON cuentas(estado);

        -- ============================================
        -- TABLA: pagos
        -- ============================================
        CREATE TABLE IF NOT EXISTS pagos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cuenta_id INTEGER NOT NULL,
            cajero_id INTEGER NOT NULL,
            metodo_pago TEXT CHECK(metodo_pago IN ('efectivo', 'tarjeta', 'tarjeta_credito', 'tarjeta_debito', 'transferencia')) NOT NULL,
            monto REAL NOT NULL,
            efectivo_recibido REAL DEFAULT 0,
            cambio REAL DEFAULT 0,
            referencia TEXT,
            fecha_pago DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cuenta_id) REFERENCES cuentas(id) ON DELETE RESTRICT,
            FOREIGN KEY (cajero_id) REFERENCES usuarios(id) ON DELETE RESTRICT
        );
        CREATE INDEX IF NOT EXISTS idx_pagos_cuenta ON pagos(cuenta_id);
        CREATE INDEX IF NOT EXISTS idx_pagos_cajero ON pagos(cajero_id);
        CREATE INDEX IF NOT EXISTS idx_pagos_metodo ON pagos(metodo_pago);
    `);
};
