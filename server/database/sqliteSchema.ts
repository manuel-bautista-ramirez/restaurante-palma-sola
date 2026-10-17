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
            foto_url TEXT,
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
            zona TEXT,
            estado TEXT CHECK(estado IN ('disponible', 'ocupada', 'en_proceso', 'servido', 'esperando_pago', 'pagada', 'reservada')) DEFAULT 'disponible',
            cliente_reserva TEXT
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
            ingredientes TEXT DEFAULT '[]',
            guarniciones TEXT DEFAULT '[]',
            modificadores TEXT DEFAULT '{}',
            eliminado INTEGER DEFAULT 0,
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
        -- TABLA: insumos_almacen (Materia prima, fríos y al tiempo)
        -- ============================================
        CREATE TABLE IF NOT EXISTS insumos_almacen (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            categoria TEXT CHECK(categoria IN ('frio', 'tiempo')) NOT NULL DEFAULT 'frio',
            unidad_medida TEXT NOT NULL DEFAULT 'unidades',
            stock_actual REAL NOT NULL DEFAULT 0,
            stock_minimo REAL NOT NULL DEFAULT 1,
            costo_unitario REAL DEFAULT 0,
            ubicacion TEXT,
            notas TEXT,
            fecha_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP,
            fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_insumos_almacen_categoria ON insumos_almacen(categoria);

        -- ============================================
        -- TABLA: movimientos_almacen (Historial de entradas, salidas a cocina, mermas)
        -- ============================================
        CREATE TABLE IF NOT EXISTS movimientos_almacen (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            insumo_id INTEGER NOT NULL,
            tipo_movimiento TEXT CHECK(tipo_movimiento IN ('entrada', 'salida', 'merma', 'ajuste')) NOT NULL,
            cantidad REAL NOT NULL,
            motivo TEXT,
            fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (insumo_id) REFERENCES insumos_almacen(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_movimientos_almacen_insumo ON movimientos_almacen(insumo_id);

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
                DROP TABLE IF EXISTS detalle_pedido_migrated;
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
                    DROP TABLE IF EXISTS cuentas_migrated;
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

    // Migración: agregar columna 'eliminado' a productos para soft delete
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='productos'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql && !tableInfo.sql.includes('eliminado')) {
            console.log('🔄 Agregando columna eliminado a productos para soft delete...');
            db.exec("ALTER TABLE productos ADD COLUMN eliminado INTEGER DEFAULT 0");
            console.log('✅ Columna eliminado agregada exitosamente.');
        }
        db.exec("CREATE INDEX IF NOT EXISTS idx_productos_eliminado ON productos(eliminado)");
    } catch (prodErr: any) {
        if (!prodErr.message.includes('duplicate column')) {
            console.error('Error al agregar columna eliminado:', prodErr.message);
        }
    }

    // Migración: agregar columna foto_url a usuarios
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='usuarios'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql && !tableInfo.sql.includes('foto_url')) {
            console.log('🔄 Agregando columna foto_url a usuarios...');
            db.exec("ALTER TABLE usuarios ADD COLUMN foto_url TEXT");
            console.log('✅ Columna foto_url agregada exitosamente.');
        }
    } catch (fotoErr: any) {
        if (!fotoErr.message.includes('duplicate column')) {
            console.error('Error al agregar columna foto_url:', fotoErr.message);
        }
    }

    // Migración: asegurar que mesas tenga zona y cliente_reserva
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='mesas'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql) {
            if (!tableInfo.sql.includes('zona')) {
                console.log('🔄 Agregando columna zona a mesas...');
                db.exec("ALTER TABLE mesas ADD COLUMN zona TEXT");
                console.log('✅ Columna zona agregada exitosamente.');
            }
            if (!tableInfo.sql.includes('cliente_reserva')) {
                console.log('🔄 Agregando columna cliente_reserva a mesas...');
                db.exec("ALTER TABLE mesas ADD COLUMN cliente_reserva TEXT");
                console.log('✅ Columna cliente_reserva agregada exitosamente.');
            }
        }
    } catch (mesasColsErr: any) {
        if (!mesasColsErr.message.includes('duplicate column')) {
            console.error('Error al agregar columnas zona/cliente_reserva a mesas:', mesasColsErr.message);
        }
    }

    // Migración: agregar estado 'fuera_de_servicio' a mesas
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='mesas'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql && !tableInfo.sql.includes('fuera_de_servicio')) {
            console.log('🔄 Migrando tabla mesas para incluir estado fuera_de_servicio...');
            db.exec(`
                PRAGMA foreign_keys = OFF;
                DROP TABLE IF EXISTS mesas_migrated;
                CREATE TABLE mesas_migrated (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    numero INTEGER NOT NULL UNIQUE,
                    capacidad INTEGER DEFAULT 4,
                    zona TEXT,
                    estado TEXT CHECK(estado IN ('disponible', 'ocupada', 'en_proceso', 'servido', 'esperando_pago', 'pagada', 'reservada', 'fuera_de_servicio')) DEFAULT 'disponible',
                    cliente_reserva TEXT
                );
                INSERT INTO mesas_migrated (id, numero, capacidad, zona, estado, cliente_reserva)
                    SELECT id, numero, capacidad, zona, estado, cliente_reserva FROM mesas;
                DROP TABLE mesas;
                ALTER TABLE mesas_migrated RENAME TO mesas;
                CREATE INDEX IF NOT EXISTS idx_mesas_numero ON mesas(numero);
                CREATE INDEX IF NOT EXISTS idx_mesas_estado ON mesas(estado);
                PRAGMA foreign_keys = ON;
            `);
            console.log('✅ Migración de mesas completada exitosamente (estado fuera_de_servicio agregado).');
        }
    } catch (mesasEstadoErr: any) {
        console.error('Error durante migración de estados de mesas:', mesasEstadoErr.message);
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

    // Migración: agregar columnas ingredientes, guarniciones y modificadores a productos
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='productos'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql) {
            if (!tableInfo.sql.includes('ingredientes')) {
                console.log('🔄 Agregando columna ingredientes a productos...');
                db.exec("ALTER TABLE productos ADD COLUMN ingredientes TEXT DEFAULT '[]'");
                console.log('✅ Columna ingredientes agregada exitosamente.');
            }
            if (!tableInfo.sql.includes('guarniciones')) {
                console.log('🔄 Agregando columna guarniciones a productos...');
                db.exec("ALTER TABLE productos ADD COLUMN guarniciones TEXT DEFAULT '[]'");
                console.log('✅ Columna guarniciones agregada exitosamente.');
            }
            if (!tableInfo.sql.includes('modificadores')) {
                console.log('🔄 Agregando columna modificadores a productos...');
                db.exec("ALTER TABLE productos ADD COLUMN modificadores TEXT DEFAULT '{}'");
                console.log('✅ Columna modificadores agregada exitosamente.');
            }
        }
    } catch (colsErr: any) {
        if (!colsErr.message.includes('duplicate column')) {
            console.error('Error al agregar columnas de personalización a productos:', colsErr.message);
        }
    }

    // Migración: agregar columna zona a mesas
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='mesas'").get() as { sql?: string } | undefined;
        if (tableInfo?.sql && !tableInfo.sql.includes('zona')) {
            console.log('🔄 Agregando columna zona a mesas...');
            db.exec("ALTER TABLE mesas ADD COLUMN zona TEXT");
            console.log('✅ Columna zona agregada exitosamente.');
        }
    } catch (mesasErr: any) {
        if (!mesasErr.message.includes('duplicate column')) {
            console.error('Error al agregar columna zona a mesas:', mesasErr.message);
        }
    }

    // Inicializar insumos_almacen con productos fríos y al tiempo si está vacía
    try {
        const countRow = db.prepare("SELECT COUNT(*) as count FROM insumos_almacen").get() as { count: number } | undefined;
        if (countRow && countRow.count === 0) {
            console.log('📦 Inicializando insumos base de almacén (fríos y al tiempo)...');
            const insertStmt = db.prepare(`
                INSERT INTO insumos_almacen (nombre, categoria, unidad_medida, stock_actual, stock_minimo, costo_unitario, ubicacion, notas)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `);
            const insumosIniciales: [string, string, string, number, number, number, string, string][] = [
                // Fríos / Congelados
                ['Cajas de Camarones 16/20 (5kg)', 'frio', 'cajas', 12, 3, 850, 'Congelador Principal - Charola 1', 'Camarón azul grande para platillos premium y ceviches'],
                ['Kilos de Pescado Sierra / Robalo', 'frio', 'kilos', 24.5, 5, 140, 'Refrigerador Pescadería', 'Filete fresco para ceviches y zarandeados'],
                ['Carne para Ceviches / Mariscos mixtos', 'frio', 'kilos', 15.0, 4, 180, 'Cámara Fría 2', 'Picado y limpio para ceviche tradicional'],
                ['Pulpo Congelado (Caja 10kg)', 'frio', 'cajas', 6, 2, 1200, 'Congelador 2', 'Precocido para tacos y cócteles'],
                // Al tiempo / Secos / Abarrotes
                ['Cajas de Leche Evaporada Carnation (24 pzas)', 'tiempo', 'cajas', 8, 2, 420, 'Almacén Secos - Estante A', 'Para salsas cremosas y postres'],
                ['Cajas de Mayonesa McCormick (4 galones)', 'tiempo', 'cajas', 5, 1, 550, 'Almacén Secos - Estante B', 'Base para aderezos y mariscos'],
                ['Clamato Original 1 Litro', 'tiempo', 'piezas', 36, 12, 45, 'Anaquel Barra / Bodega', 'Para micheladas y cócteles'],
                ['Salsa Huichol / Habanero (Caja 24 pzas)', 'tiempo', 'cajas', 10, 2, 360, 'Almacén Secos - Estante C', 'Salsa de mesa']
            ];
            for (const item of insumosIniciales) {
                insertStmt.run(...item);
            }
            console.log('✅ Insumos base de almacén registrados.');
        }
    } catch (insErr: any) {
        console.error('Error al inicializar insumos de almacén:', insErr.message);
    }

    // Crear tabla configuracion_restaurante si no existe
    try {
        const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='configuracion_restaurante'").get() as { sql?: string } | undefined;
        if (!tableInfo) {
            console.log('🔄 Creando tabla configuracion_restaurante...');
            db.exec(`
                CREATE TABLE configuracion_restaurante (
                    id INTEGER PRIMARY KEY DEFAULT 1,
                    nombre_comercial TEXT NOT NULL DEFAULT 'Restaurante La Palma Sola',
                    telefono TEXT,
                    direccion TEXT,
                    horario_atencion TEXT DEFAULT '10:00 - 22:00',
                    actualizado_en TEXT DEFAULT CURRENT_TIMESTAMP
                )
            `);
            db.exec(`
                INSERT INTO configuracion_restaurante (id, nombre_comercial, telefono, direccion, horario_atencion)
                VALUES (1, 'Restaurante La Palma Sola', '', '', '10:00 - 22:00')
            `);
            console.log('✅ Tabla configuracion_restaurante creada exitosamente.');
        }
    } catch (confErr: any) {
        console.error('Error al inicializar configuracion_restaurante:', confErr.message);
    }

    // Crear tabla movimientos_almacen si no existe
    try {
        db.exec(`
            CREATE TABLE IF NOT EXISTS movimientos_almacen (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                insumo_id INTEGER NOT NULL,
                tipo_movimiento TEXT CHECK(tipo_movimiento IN ('entrada', 'salida', 'merma', 'ajuste')) NOT NULL,
                cantidad REAL NOT NULL,
                motivo TEXT,
                fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (insumo_id) REFERENCES insumos_almacen(id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_movimientos_almacen_insumo ON movimientos_almacen(insumo_id);
        `);
    } catch (movErr: any) {
        console.error('Error al inicializar tabla movimientos_almacen:', movErr.message);
    }
};
