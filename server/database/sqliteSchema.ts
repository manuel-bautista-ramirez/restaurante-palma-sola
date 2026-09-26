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
            controla_inventario INTEGER DEFAULT 0,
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
            estado_item TEXT CHECK(estado_item IN ('pendiente', 'en_preparacion', 'listo', 'en_entrega', 'servido', 'entregado')) DEFAULT 'pendiente',
            fecha_inicio_preparacion DATETIME,
            fecha_servido DATETIME,
            fecha_listo DATETIME,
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
            pedido_id INTEGER UNIQUE,
            pedido_ids TEXT,
            subtotal REAL NOT NULL,
            descuento REAL DEFAULT 0,
            total REAL NOT NULL,
            estado TEXT CHECK(estado IN ('abierta', 'pre_cuenta', 'pendiente_confirmacion', 'pagada')) DEFAULT 'abierta',
            fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
            fecha_cierre DATETIME,
            mesero_id INTEGER,
            cajero_id INTEGER,
            FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
            FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
            FOREIGN KEY (mesero_id) REFERENCES usuarios(id) ON DELETE SET NULL,
            FOREIGN KEY (cajero_id) REFERENCES usuarios(id) ON DELETE SET NULL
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

    // Migración automática para detalle_pedido si no contiene 'en_entrega' en su CHECK constraint
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='detalle_pedido'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql && (!tableInfo.sql.includes("'en_entrega'") || !tableInfo.sql.includes("'entregado'"))) {
            console.log('🔄 Migrando tabla detalle_pedido en SQLite para incluir estado_item "en_entrega" y "entregado"...');
            db.exec(`
                PRAGMA foreign_keys = OFF;
                CREATE TABLE detalle_pedido_migrated (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    pedido_id INTEGER NOT NULL,
                    producto_id INTEGER NOT NULL,
                    cantidad INTEGER NOT NULL,
                    precio_unitario REAL NOT NULL,
                    observaciones TEXT,
                    estado_item TEXT CHECK(estado_item IN ('pendiente', 'en_preparacion', 'listo', 'en_entrega', 'servido', 'entregado')) DEFAULT 'pendiente',
                    fecha_inicio_preparacion DATETIME,
                    fecha_servido DATETIME,
                    fecha_listo DATETIME,
                    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
                    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT
                );
                INSERT INTO detalle_pedido_migrated (id, pedido_id, producto_id, cantidad, precio_unitario, observaciones, estado_item)
                    SELECT id, pedido_id, producto_id, cantidad, precio_unitario, observaciones, estado_item FROM detalle_pedido;
                DROP TABLE detalle_pedido;
                ALTER TABLE detalle_pedido_migrated RENAME TO detalle_pedido;
                CREATE INDEX IF NOT EXISTS idx_detalle_pedido_pedido ON detalle_pedido(pedido_id);
                CREATE INDEX IF NOT EXISTS idx_detalle_pedido_producto ON detalle_pedido(producto_id);
                CREATE INDEX IF NOT EXISTS idx_detalle_pedido_estado ON detalle_pedido(estado_item);
                PRAGMA foreign_keys = ON;
            `);
            console.log('✅ Migración de detalle_pedido completada exitosamente.');
        }
    } catch (migErr: any) {
        console.error('Error durante migración de detalle_pedido:', migErr.message);
    }

    // Migración: agregar columnas de timestamps si no existen
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='detalle_pedido'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql && !tableInfo.sql.includes('fecha_inicio_preparacion')) {
            console.log('🔄 Agregando columnas de timestamps a detalle_pedido...');
            db.exec(`
                ALTER TABLE detalle_pedido ADD COLUMN fecha_inicio_preparacion DATETIME;
                ALTER TABLE detalle_pedido ADD COLUMN fecha_servido DATETIME;
                ALTER TABLE detalle_pedido ADD COLUMN fecha_listo DATETIME;
            `);
            console.log('✅ Columnas de timestamps agregadas exitosamente.');
        }
    } catch (tsErr: any) {
        // Las columnas ya existen, ignorar
        if (!tsErr.message.includes('duplicate column')) {
            console.error('Error al agregar timestamps:', tsErr.message);
        }
    }

    // Migración: agregar estado 'pendiente_confirmacion' y columnas mesero_id, cajero_id a cuentas
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='cuentas'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql) {
            // Migrar CHECK constraint para incluir 'pendiente_confirmacion'
            if (!tableInfo.sql.includes('pendiente_confirmacion')) {
                console.log('🔄 Migrando tabla cuentas para incluir estado pendiente_confirmacion...');
                db.exec(`
                    PRAGMA foreign_keys = OFF;
                    CREATE TABLE cuentas_migrated (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        mesa_id INTEGER NOT NULL,
                        pedido_id INTEGER NOT NULL UNIQUE,
                        subtotal REAL NOT NULL,
                        descuento REAL DEFAULT 0,
                        total REAL NOT NULL,
                        estado TEXT CHECK(estado IN ('abierta', 'pre_cuenta', 'pendiente_confirmacion', 'pagada')) DEFAULT 'abierta',
                        fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
                        fecha_cierre DATETIME,
                        mesero_id INTEGER,
                        cajero_id INTEGER,
                        pedido_ids TEXT,
                        FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
                        FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
                        FOREIGN KEY (mesero_id) REFERENCES usuarios(id) ON DELETE SET NULL,
                        FOREIGN KEY (cajero_id) REFERENCES usuarios(id) ON DELETE SET NULL
                    );
                    INSERT INTO cuentas_migrated (id, mesa_id, pedido_id, subtotal, descuento, total, estado, fecha_apertura, fecha_cierre)
                        SELECT id, mesa_id, pedido_id, subtotal, descuento, total, estado, fecha_apertura, fecha_cierre FROM cuentas;
                    DROP TABLE cuentas;
                    ALTER TABLE cuentas_migrated RENAME TO cuentas;
                    CREATE INDEX IF NOT EXISTS idx_cuentas_mesa ON cuentas(mesa_id);
                    CREATE INDEX IF NOT EXISTS idx_cuentas_pedido ON cuentas(pedido_id);
                    CREATE INDEX IF NOT EXISTS idx_cuentas_estado ON cuentas(estado);
                    PRAGMA foreign_keys = ON;
                `);
                console.log('✅ Migración de cuentas completada exitosamente.');
            } else {
                // Solo agregar columnas si no existen
                try {
                    db.exec("ALTER TABLE cuentas ADD COLUMN mesero_id INTEGER");
                } catch (e: any) {
                    if (!e.message.includes('duplicate column')) {
                        console.error('Error al agregar mesero_id:', e.message);
                    }
                }
                try {
                    db.exec("ALTER TABLE cuentas ADD COLUMN cajero_id INTEGER");
                } catch (e: any) {
                    if (!e.message.includes('duplicate column')) {
                        console.error('Error al agregar cajero_id:', e.message);
                    }
                }
                try {
                    db.exec("ALTER TABLE cuentas ADD COLUMN pedido_ids TEXT");
                } catch (e: any) {
                    if (!e.message.includes('duplicate column')) {
                        console.error('Error al agregar pedido_ids:', e.message);
                    }
                }
            }
        }
    } catch (cuentasErr: any) {
        console.error('Error durante migración de cuentas:', cuentasErr.message);
    }

    // Migración: hacer pedido_id nullable en cuentas (para soportar múltiples pedidos)
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='cuentas'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql && tableInfo.sql.includes('pedido_id INTEGER NOT NULL')) {
            console.log('🔄 Haciendo pedido_id nullable en cuentas para soportar múltiples pedidos...');
            // SQLite no soporta ALTER COLUMN directamente, necesitamos recrear la tabla
            db.exec(`
                DROP TABLE IF EXISTS cuentas_new;
                CREATE TABLE cuentas_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    mesa_id INTEGER NOT NULL,
                    pedido_id INTEGER UNIQUE,
                    pedido_ids TEXT,
                    subtotal REAL NOT NULL,
                    descuento REAL DEFAULT 0,
                    total REAL NOT NULL,
                    estado TEXT CHECK(estado IN ('abierta', 'pre_cuenta', 'pendiente_confirmacion', 'pagada')) DEFAULT 'abierta',
                    fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
                    fecha_cierre DATETIME,
                    mesero_id INTEGER,
                    cajero_id INTEGER,
                    FOREIGN KEY (mesa_id) REFERENCES mesas(id) ON DELETE RESTRICT,
                    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
                    FOREIGN KEY (mesero_id) REFERENCES usuarios(id) ON DELETE SET NULL,
                    FOREIGN KEY (cajero_id) REFERENCES usuarios(id) ON DELETE SET NULL
                );
                INSERT INTO cuentas_new SELECT * FROM cuentas;
                DROP TABLE cuentas;
                ALTER TABLE cuentas_new RENAME TO cuentas;
                CREATE INDEX IF NOT EXISTS idx_cuentas_mesa ON cuentas(mesa_id);
                CREATE INDEX IF NOT EXISTS idx_cuentas_pedido ON cuentas(pedido_id);
                CREATE INDEX IF NOT EXISTS idx_cuentas_estado ON cuentas(estado);
            `);
            console.log('✅ Columna pedido_id ahora es nullable.');
        }
    } catch (cuentasNullableErr: any) {
        console.error('Error al hacer pedido_id nullable:', cuentasNullableErr.message);
    }

    // Migración: corregir mesas con estado NULL
    try {
        const nullCount = db.prepare("SELECT COUNT(*) as count FROM mesas WHERE estado IS NULL").get() as { count: number };
        console.log(`🔍 Verificando mesas con estado NULL: ${nullCount.count} encontradas`);
        if (nullCount.count > 0) {
            console.log(`🔄 Corrigiendo ${nullCount.count} mesas con estado NULL...`);
            db.exec("UPDATE mesas SET estado = 'disponible' WHERE estado IS NULL");
            console.log('✅ Mesas con estado NULL corregidas exitosamente.');
        } else {
            console.log('✅ No hay mesas con estado NULL (todas tienen estado válido)');
        }
    } catch (mesasErr: any) {
        console.error('Error al corregir estados de mesas:', mesasErr.message);
    }

    // Migración: agregar columna controla_inventario a productos
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='productos'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql && !tableInfo.sql.includes('controla_inventario')) {
            console.log('🔄 Agregando columna controla_inventario a productos...');
            db.exec("ALTER TABLE productos ADD COLUMN controla_inventario INTEGER DEFAULT 0");
            console.log('✅ Columna controla_inventario agregada exitosamente.');
        }
    } catch (prodErr: any) {
        if (!prodErr.message.includes('duplicate column')) {
            console.error('Error al agregar controla_inventario:', prodErr.message);
        }
    }
};
