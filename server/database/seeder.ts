import bcrypt from 'bcrypt';

export async function runSeeder(dbClient: any) {
    console.log('🌱 Ejecutando seeders de datos para Restaurante La Palma Sola...');

    const passwordHash = await bcrypt.hash('palmasola123', 10);

    // 1. Limpiar datos existentes respetando orden de relaciones
    try {
        await dbClient.query('DELETE FROM pagos');
        await dbClient.query('DELETE FROM cuentas');
        await dbClient.query('DELETE FROM detalle_pedido');
        await dbClient.query('DELETE FROM pedidos');
        await dbClient.query('DELETE FROM movimientos_inventario');
        await dbClient.query('DELETE FROM inventario');
        await dbClient.query('DELETE FROM productos');
        await dbClient.query('DELETE FROM categorias');
        await dbClient.query('DELETE FROM mesas');
        await dbClient.query('DELETE FROM usuarios');
        try {
            await dbClient.query("DELETE FROM sqlite_sequence WHERE name IN ('usuarios', 'mesas', 'categorias', 'productos', 'pedidos', 'detalle_pedido', 'cuentas', 'pagos', 'inventario')");
        } catch (seqErr) {
            console.warn('No se pudo limpiar sqlite_sequence (puede ser normal en ciertas condiciones):', seqErr);
        }
    } catch (e: any) {
        console.warn('Nota en limpieza previa de tablas:', e.message);
    }

    // 2. Usuarios del sistema con IDs deterministas
    const usuarios = [
        { id: 1, nombre: 'Administrador General', usuario: 'admin', rol: 'administrador' },
        { id: 2, nombre: 'Carlos Méndez (Mesero)', usuario: 'mesero1', rol: 'mesero' },
        { id: 3, nombre: 'Lucía Morales (Mesera)', usuario: 'mesero2', rol: 'mesero' },
        { id: 4, nombre: 'Ana Gutiérrez (Cajera)', usuario: 'cajero1', rol: 'cajero' },
        { id: 5, nombre: 'Chef Roberto Gómez', usuario: 'cocinero1', rol: 'cocinero' },
        { id: 6, nombre: 'Diego Silva (Barman)', usuario: 'barman1', rol: 'barman' }
    ];

    for (const u of usuarios) {
        await dbClient.query(
            'INSERT INTO usuarios (id, nombre, usuario, password_hash, rol, activo) VALUES (?, ?, ?, ?, ?, 1)',
            [u.id, u.nombre, u.usuario, passwordHash, u.rol]
        );
    }
    console.log('  ✅ 6 Usuarios creados (contraseña para todos: palmasola123)');

    // 3. Mesas con IDs deterministas (id = numero)
    const mesas = [
        { id: 1, numero: 1, capacidad: 2, estado: 'disponible' },
        { id: 2, numero: 2, capacidad: 4, estado: 'disponible' },
        { id: 3, numero: 3, capacidad: 4, estado: 'disponible' },
        { id: 4, numero: 4, capacidad: 6, estado: 'disponible' },
        { id: 5, numero: 5, capacidad: 4, estado: 'disponible' },
        { id: 6, numero: 6, capacidad: 6, estado: 'disponible' },
        { id: 7, numero: 7, capacidad: 8, estado: 'disponible' },
        { id: 8, numero: 8, capacidad: 2, estado: 'disponible' },
        { id: 9, numero: 9, capacidad: 4, estado: 'disponible' },
        { id: 10, numero: 10, capacidad: 8, estado: 'disponible' }
    ];

    for (const m of mesas) {
        await dbClient.query(
            'INSERT INTO mesas (id, numero, capacidad, estado) VALUES (?, ?, ?, ?)',
            [m.id, m.numero, m.capacidad, m.estado]
        );
    }
    console.log('  ✅ 10 Mesas creadas (todas en estado disponible)');

    // 4. Categorías
    const categorias = [
        { id: 1, nombre: 'Entradas', descripcion: 'Aperitivos, ceviches y botanas' },
        { id: 2, nombre: 'Platos Fuertes', descripcion: 'Especialidades caribeñas y carnes' },
        { id: 3, nombre: 'Pescados y Mariscos', descripcion: 'Frescos del día a las brasas' },
        { id: 4, nombre: 'Bebidas y Refrescos', descripcion: 'Aguas frescas, jugos y refrescos' },
        { id: 5, nombre: 'Coctelería y Bar', descripcion: 'Cocteles de la casa, mezcales y cervezas' },
        { id: 6, nombre: 'Postres', descripcion: 'Dulces tradicionales y postres fríos' }
    ];

    for (const c of categorias) {
        await dbClient.query(
            'INSERT INTO categorias (id, nombre, descripcion, activa) VALUES (?, ?, ?, 1)',
            [c.id, c.nombre, c.descripcion]
        );
    }
    console.log('  ✅ 6 Categorías creadas');

    // 5. Productos con asignación de área (cocina / bar)
    // controla_inventario: 1 = productos embotellados/stock físico, 0 = platillos preparados
    const productos = [
        // Entradas (Cocina) - NO controlan inventario (platillos preparados)
        { id: 1, cat: 1, cod: 'ENT-01', nom: 'Guacamole Tradicional Palma Sola', desc: 'Con totopos de maíz azul y pico de gallo', precio: 95.0, area: 'cocina', stock: 0, controla: 0 },
        { id: 2, cat: 1, cod: 'ENT-02', nom: 'Ceviche Mixto de Pescado y Pulpo', desc: 'Marinado al limón con pepino, cebolla morada y aguacate', precio: 185.0, area: 'cocina', stock: 0, controla: 0 },
        { id: 3, cat: 1, cod: 'ENT-03', nom: 'Aguachile Verde de Camarón', desc: 'Camarones frescos en salsa de cilantro y serrano', precio: 210.0, area: 'cocina', stock: 0, controla: 0 },
        { id: 4, cat: 1, cod: 'ENT-04', nom: 'Nachos del Puerto con Queso', desc: 'Bañados en queso fundido, frijoles y chiles toreados', precio: 130.0, area: 'cocina', stock: 0, controla: 0 },

        // Platos Fuertes y Mariscos (Cocina) - NO controlan inventario (platillos preparados)
        { id: 5, cat: 3, cod: 'MAR-01', nom: 'Pescado Zarandeado 1kg', desc: 'Asado a la leña con adobo artesanal de achiote', precio: 360.0, area: 'cocina', stock: 0, controla: 0 },
        { id: 6, cat: 3, cod: 'MAR-02', nom: 'Filete de Pescado al Ajillo', desc: 'Acompañado de arroz blanco y ensalada fresca', precio: 195.0, area: 'cocina', stock: 0, controla: 0 },
        { id: 7, cat: 3, cod: 'MAR-03', nom: 'Tacos Gobernador (3 pzas)', desc: 'Tortilla de maíz con camarón, queso fundido y pimientos', precio: 165.0, area: 'cocina', stock: 0, controla: 0 },
        { id: 8, cat: 3, cod: 'MAR-04', nom: 'Pulpo a las Brasas con Papas', desc: 'Tentáculo marinado con aceite de oliva y pimentón', precio: 280.0, area: 'cocina', stock: 0, controla: 0 },
        { id: 9, cat: 2, cod: 'ESP-01', nom: 'Hamburguesa Palma Sola con Papas', desc: '200g de res angus, queso gouda y tocino crujiente', precio: 150.0, area: 'cocina', stock: 0, controla: 0 },

        // Bebidas (Bar) - Aguas y refrescos SI controlan inventario (botellas)
        { id: 10, cat: 4, cod: 'BEB-01', nom: 'Limonada Natural con Chía (1L)', desc: 'Preparada al momento con hierbabuena fresca', precio: 65.0, area: 'bar', stock: 50, controla: 0 },
        { id: 11, cat: 4, cod: 'BEB-02', nom: 'Agua de Horchata Artesanal (1L)', desc: 'Receta de la casa con canela de Ceilán', precio: 60.0, area: 'bar', stock: 40, controla: 0 },
        { id: 12, cat: 4, cod: 'BEB-03', nom: 'Refresco Coca-Cola 355ml', desc: 'Lata fría servida con limón', precio: 40.0, area: 'bar', stock: 100, controla: 1 },

        // Coctelería y Cerveza (Bar) - Cervezas SI controlan inventario, cocteles NO
        { id: 13, cat: 5, cod: 'BAR-01', nom: 'Margarita Tradicional de la Casa', desc: 'Tequila reposado, licor de naranja y limón fresco', precio: 115.0, area: 'bar', stock: 0, controla: 0 },
        { id: 14, cat: 5, cod: 'BAR-02', nom: 'Piña Colada Frappé', desc: 'Ron blanco, crema de coco y piña colada', precio: 125.0, area: 'bar', stock: 0, controla: 0 },
        { id: 15, cat: 5, cod: 'BAR-03', nom: 'Mojito Cubano con Menta', desc: 'Ron añejo, hierbabuena macerada y agua mineral', precio: 115.0, area: 'bar', stock: 0, controla: 0 },
        { id: 16, cat: 5, cod: 'BAR-04', nom: 'Cerveza Corona Extra 355ml', desc: 'Cerveza clara mexicana bien fría', precio: 50.0, area: 'bar', stock: 120, controla: 1 },

        // Postres (Cocina) - NO controlan inventario (platillos preparados)
        { id: 17, cat: 6, cod: 'POS-01', nom: 'Flan Casero de Coco Caribeño', desc: 'Con caramelo suave y coco tostado', precio: 80.0, area: 'cocina', stock: 0, controla: 0 },
        { id: 18, cat: 6, cod: 'POS-02', nom: 'Pay Helado de Limón Palma Sola', desc: 'Base de galleta crujiente y crema ácida dulce', precio: 75.0, area: 'cocina', stock: 0, controla: 0 }
    ];

    for (const p of productos) {
        let ingr: string[] = [];
        let guar: string[] = [];
        let mods: any = { permite_quitar_ingredientes: true, permite_cambios: true };

        if (p.id === 1) { // Guacamole
            ingr = ['Cebolla morada', 'Cilantro', 'Jitomate', 'Chile serrano', 'Limón'];
            guar = ['Totopos de maíz azul'];
        } else if (p.id === 2) { // Ceviche
            ingr = ['Cebolla morada', 'Pepino', 'Cilantro', 'Aguacate', 'Chile serrano'];
            guar = ['Galletas saladas', 'Tostadas de maíz'];
        } else if (p.id === 5) { // Pescado Zarandeado
            ingr = ['Adobo de achiote', 'Cebolla morada', 'Cilantro', 'Limón'];
            guar = ['Arroz blanco', 'Frijoles refritos', 'Ensalada fresca', 'Tortillas'];
            mods.permite_doble_guarnicion = true;
            mods.precio_doble_guarnicion = 35;
        } else if (p.id === 6) { // Filete al ajillo
            ingr = ['Ajo dorado', 'Chile guajillo', 'Mantequilla', 'Perejil'];
            guar = ['Arroz blanco', 'Ensalada fresca', 'Papas cambray', 'Frijoles'];
            mods.permite_doble_guarnicion = true;
            mods.precio_doble_guarnicion = 30;
        } else if (p.id === 7) { // Tacos Gobernador
            ingr = ['Cebolla', 'Pimiento morrón', 'Queso fundido', 'Cilantro'];
            guar = ['Guacamole', 'Frijoles refritos', 'Pico de gallo'];
            mods.permite_doble_guarnicion = true;
            mods.precio_doble_guarnicion = 25;
        } else if (p.id === 8) { // Pulpo a las brasas
            ingr = ['Aceite de oliva', 'Pimentón dulce', 'Ajo', 'Sal en grano'];
            guar = ['Papas cambray', 'Ensalada fresca', 'Arroz salvaje'];
            mods.permite_doble_guarnicion = true;
            mods.precio_doble_guarnicion = 40;
        } else if (p.id === 9) { // Hamburguesa
            ingr = ['Cebolla caramelizada', 'Jitomate', 'Lechuga', 'Queso gouda', 'Tocino crujiente', 'Mayonesa', 'Pepinillos'];
            guar = ['Papas a la francesa', 'Aros de cebolla', 'Ensalada verde'];
            mods.permite_doble_guarnicion = true;
            mods.precio_doble_guarnicion = 35;
        } else if (p.id === 10) { // Limonada
            ingr = ['Hielo', 'Azúcar', 'Hierbabuena', 'Semillas de chía', 'Limón'];
        } else if (p.id === 13) { // Margarita
            ingr = ['Escarchado de sal', 'Hielo', 'Limón fresco', 'Licor de naranja'];
        } else if (p.id === 15) { // Mojito
            ingr = ['Hielo', 'Hierbabuena fresca', 'Azúcar de caña', 'Limón', 'Agua mineral'];
        }

        await dbClient.query(
            `INSERT INTO productos (id, categoria_id, codigo, nombre, descripcion, precio, area, disponible, controla_inventario, ingredientes, guarniciones, modificadores)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
            [p.id, p.cat, p.cod, p.nom, p.desc, p.precio, p.area, p.controla, JSON.stringify(ingr), JSON.stringify(guar), JSON.stringify(mods)]
        );

        // Solo crear registro de inventario si controla_inventario = 1
        if (p.controla === 1) {
            await dbClient.query(
                'INSERT INTO inventario (producto_id, existencia_actual, existencia_minima) VALUES (?, ?, 5)',
                [p.id, p.stock]
            );
        }
    }
    console.log('  ✅ 18 Productos configurados con ingredientes y guarniciones');

    // 6. Crear datos de prueba de ventas para reportes
    const now = new Date().toISOString();

    // Crear un pedido de prueba
    await dbClient.query(
        `INSERT INTO pedidos (id, mesa_id, mesero_id, estado, fecha_creacion)
         VALUES (?, ?, ?, ?, ?)`,
        [1, 1, 2, 'servido', now]
    );

    // Crear detalle del pedido
    await dbClient.query(
        `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario, estado_item)
         VALUES (?, ?, ?, ?, ?)`,
        [1, 3, 2, 210.0, 'entregado']
    );

    await dbClient.query(
        `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario, estado_item)
         VALUES (?, ?, ?, ?, ?)`,
        [1, 1, 1, 95.0, 'entregado']
    );

    await dbClient.query(
        `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario, estado_item)
         VALUES (?, ?, ?, ?, ?)`,
        [1, 15, 1, 115.0, 'entregado']
    );

    // Crear cuenta
    await dbClient.query(
        `INSERT INTO cuentas (id, mesa_id, pedido_id, pedido_ids, subtotal, descuento, total, estado, mesero_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [1, 1, 1, '1', 630.0, 0, 630.0, 'pagada', 2]
    );

    // Crear pago
    await dbClient.query(
        `INSERT INTO pagos (cuenta_id, cajero_id, metodo_pago, monto, efectivo_recibido, fecha_pago)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [1, 3, 'efectivo', 630.0, 700.0, now]
    );

    console.log('  ✅ Datos de prueba de ventas creados (Pedido, Cuenta y Pago)');
    console.log('  ✨ Base de datos limpia con datos de prueba para reportes');
    console.log('🎉 Seeding completado exitosamente!');
}

// Ejecución directa si se corre mediante node / ts-node
if (process.argv[1]?.endsWith('seeder.ts') || process.argv[1]?.endsWith('seeder.js')) {
    import('../config/db.js').then(async ({ default: db }) => {
        await runSeeder(db);
        process.exit(0);
    }).catch(err => {
        console.error('❌ Error ejecutando seeder:', err);
        process.exit(1);
    });
}
