import db from '@/config/db';
import {
    IVentasRepository,
    VentaEntity,
    VentaItemEntity,
    VentaPagoEntity,
    FiltrosVentas,
    ResumenVentas
} from '../interfaces/IVentasRepository';

export class SqliteVentasRepository implements IVentasRepository {
    async findVentas(filtros: FiltrosVentas): Promise<{ ventas: VentaEntity[]; resumen: ResumenVentas }> {
        const params: any[] = [];
        const whereClauses: string[] = ["c.estado = 'pagada'"];

        // Filtro por Período / Fechas
        if (filtros.fechaInicio && filtros.fechaFin) {
            whereClauses.push("DATE(COALESCE(c.fecha_cierre, c.fecha_apertura)) BETWEEN DATE(?) AND DATE(?)");
            params.push(filtros.fechaInicio, filtros.fechaFin);
        } else if (filtros.fechaInicio) {
            whereClauses.push("DATE(COALESCE(c.fecha_cierre, c.fecha_apertura)) >= DATE(?)");
            params.push(filtros.fechaInicio);
        } else if (filtros.periodo) {
            switch (filtros.periodo) {
                case 'hoy':
                    whereClauses.push("DATE(COALESCE(c.fecha_cierre, c.fecha_apertura)) = DATE('now')");
                    break;
                case 'ayer':
                    whereClauses.push("DATE(COALESCE(c.fecha_cierre, c.fecha_apertura)) = DATE('now', '-1 day')");
                    break;
                case 'semana':
                    whereClauses.push("DATE(COALESCE(c.fecha_cierre, c.fecha_apertura)) >= DATE('now', '-7 days')");
                    break;
                case 'mes':
                    whereClauses.push("DATE(COALESCE(c.fecha_cierre, c.fecha_apertura)) >= DATE('now', '-30 days')");
                    break;
                case 'todos':
                    // Sin restricción de fecha
                    break;
            }
        } else {
            // Por defecto, mostrar ventas de hoy si no se especifica nada
            whereClauses.push("DATE(COALESCE(c.fecha_cierre, c.fecha_apertura)) = DATE('now')");
        }

        // Filtro por Mesa
        if (filtros.mesaId) {
            whereClauses.push("c.mesa_id = ?");
            params.push(filtros.mesaId);
        }

        // Filtro por Cajero
        if (filtros.cajeroId) {
            whereClauses.push("c.cajero_id = ?");
            params.push(filtros.cajeroId);
        }

        // Filtro por Mesero
        if (filtros.meseroId) {
            whereClauses.push("c.mesero_id = ?");
            params.push(filtros.meseroId);
        }

        // Filtro por Búsqueda general (Folio, Mesa, Mesero, Cajero)
        if (filtros.search && filtros.search.trim().length > 0) {
            const searchTerm = `%${filtros.search.trim()}%`;
            whereClauses.push(`(
                c.id LIKE ? OR
                ('TKT-' || PRINTF('%05d', c.id)) LIKE ? OR
                m.numero LIKE ? OR
                um.nombre LIKE ? OR
                uc.nombre LIKE ?
            )`);
            params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
        }

        const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

        // Consulta de Cuentas Pagadas
        const querySql = `
            SELECT 
                c.id,
                c.mesa_id,
                m.numero AS mesa_numero,
                m.zona AS mesa_zona,
                c.pedido_id,
                c.pedido_ids,
                c.subtotal,
                c.descuento,
                c.total,
                c.estado,
                c.fecha_apertura,
                COALESCE(c.fecha_cierre, c.fecha_apertura) AS fecha_cierre,
                c.mesero_id,
                um.nombre AS mesero_nombre,
                c.cajero_id,
                uc.nombre AS cajero_nombre
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN usuarios um ON c.mesero_id = um.id
            LEFT JOIN usuarios uc ON c.cajero_id = uc.id
            ${whereSql}
            ORDER BY c.id DESC
        `;

        const rows = await db.query(querySql, params);

        if (!rows || rows.length === 0) {
            return {
                ventas: [],
                resumen: {
                    totalVentas: 0,
                    totalMonto: 0,
                    ticketPromedio: 0,
                    totalEfectivo: 0,
                    totalTarjeta: 0,
                    totalTransferencia: 0
                }
            };
        }

        const cuentaIds = rows.map((r: any) => r.id);

        // Obtener todos los pagos correspondientes
        const allPagos = await db.query(`
            SELECT 
                p.id,
                p.cuenta_id,
                p.cajero_id,
                u.nombre AS cajero_nombre,
                p.metodo_pago,
                p.monto,
                p.efectivo_recibido,
                p.cambio,
                p.referencia,
                p.fecha_pago
            FROM pagos p
            LEFT JOIN usuarios u ON p.cajero_id = u.id
            WHERE p.cuenta_id IN (?)
            ORDER BY p.id ASC
        `, [cuentaIds]);

        const pagosPorCuenta = new Map<number, VentaPagoEntity[]>();
        for (const pago of (allPagos || [])) {
            if (!pagosPorCuenta.has(pago.cuenta_id)) {
                pagosPorCuenta.set(pago.cuenta_id, []);
            }
            pagosPorCuenta.get(pago.cuenta_id)!.push({
                id: pago.id,
                cuenta_id: pago.cuenta_id,
                cajero_id: pago.cajero_id,
                cajero_nombre: pago.cajero_nombre || 'Cajero',
                metodo_pago: pago.metodo_pago,
                monto: Number(pago.monto || 0),
                efectivo_recibido: Number(pago.efectivo_recibido || 0),
                cambio: Number(pago.cambio || 0),
                referencia: pago.referencia || null,
                fecha_pago: pago.fecha_pago
            });
        }

        // Obtener todos los items vendidos
        const allPedidoIds: number[] = [];
        for (const row of rows) {
            if (row.pedido_ids) {
                row.pedido_ids.toString().split(',').forEach((s: string) => {
                    const n = parseInt(s.trim(), 10);
                    if (!isNaN(n) && !allPedidoIds.includes(n)) allPedidoIds.push(n);
                });
            }
            if (row.pedido_id && !allPedidoIds.includes(Number(row.pedido_id))) {
                allPedidoIds.push(Number(row.pedido_id));
            }
        }

        const itemsPorPedido = new Map<number, VentaItemEntity[]>();
        if (allPedidoIds.length > 0) {
            const allItems = await db.query(`
                SELECT 
                    dp.id,
                    dp.pedido_id,
                    dp.producto_id,
                    pr.nombre AS producto_nombre,
                    pr.codigo,
                    pr.area,
                    dp.cantidad,
                    dp.precio_unitario,
                    (dp.cantidad * dp.precio_unitario) AS subtotal,
                    dp.observaciones
                FROM detalle_pedido dp
                JOIN productos pr ON dp.producto_id = pr.id
                WHERE dp.pedido_id IN (?)
                ORDER BY dp.id ASC
            `, [allPedidoIds]);

            for (const item of (allItems || [])) {
                if (!itemsPorPedido.has(item.pedido_id)) {
                    itemsPorPedido.set(item.pedido_id, []);
                }
                itemsPorPedido.get(item.pedido_id)!.push({
                    id: item.id,
                    pedido_id: item.pedido_id,
                    producto_id: item.producto_id,
                    producto_nombre: item.producto_nombre,
                    codigo: item.codigo,
                    area: item.area,
                    cantidad: Number(item.cantidad),
                    precio_unitario: Number(item.precio_unitario),
                    subtotal: Number(item.subtotal || item.cantidad * item.precio_unitario),
                    observaciones: item.observaciones
                });
            }
        }

        // Ensamblar ventas completas
        const ventas: VentaEntity[] = [];
        let totalMonto = 0;
        let totalEfectivo = 0;
        let totalTarjeta = 0;
        let totalTransferencia = 0;

        for (const r of rows) {
            const cuentaPagos = pagosPorCuenta.get(r.id) || [];
            
            // Si hay filtro por método de pago, descartar si no coincide
            if (filtros.metodoPago && filtros.metodoPago !== 'todos') {
                const tieneMetodo = cuentaPagos.some(p => p.metodo_pago === filtros.metodoPago);
                if (!tieneMetodo) continue;
            }

            const pIds: number[] = [];
            if (r.pedido_ids) {
                r.pedido_ids.toString().split(',').forEach((s: string) => {
                    const n = parseInt(s.trim(), 10);
                    if (!isNaN(n) && !pIds.includes(n)) pIds.push(n);
                });
            }
            if (r.pedido_id && !pIds.includes(Number(r.pedido_id))) {
                pIds.push(Number(r.pedido_id));
            }

            const cuentaItems: VentaItemEntity[] = [];
            for (const pid of pIds) {
                const pItems = itemsPorPedido.get(pid) || [];
                cuentaItems.push(...pItems);
            }

            // Consolidar items duplicados para presentación de ticket limpio
            const itemsConsolidadosMap = new Map<number, VentaItemEntity>();
            for (const item of cuentaItems) {
                if (itemsConsolidadosMap.has(item.producto_id)) {
                    const existing = itemsConsolidadosMap.get(item.producto_id)!;
                    existing.cantidad += item.cantidad;
                    existing.subtotal += item.subtotal;
                } else {
                    itemsConsolidadosMap.set(item.producto_id, { ...item });
                }
            }

            const itemsFinal = Array.from(itemsConsolidadosMap.values());

            const total = Number(r.total || 0);
            totalMonto += total;

            for (const p of cuentaPagos) {
                if (p.metodo_pago === 'efectivo') totalEfectivo += p.monto;
                else if (p.metodo_pago === 'tarjeta' || p.metodo_pago === 'tarjeta_credito' || p.metodo_pago === 'tarjeta_debito') totalTarjeta += p.monto;
                else if (p.metodo_pago === 'transferencia') totalTransferencia += p.monto;
            }

            ventas.push({
                id: r.id,
                folio: `TKT-${String(r.id).padStart(5, '0')}`,
                mesa_id: r.mesa_id,
                mesa_numero: r.mesa_numero,
                mesa_zona: r.mesa_zona || null,
                pedido_ids: r.pedido_ids || (r.pedido_id ? r.pedido_id.toString() : ''),
                subtotal: Number(r.subtotal || 0),
                descuento: Number(r.descuento || 0),
                total,
                estado: r.estado,
                fecha_apertura: r.fecha_apertura,
                fecha_cierre: r.fecha_cierre,
                mesero_id: r.mesero_id,
                mesero_nombre: r.mesero_nombre || 'Mesero',
                cajero_id: r.cajero_id,
                cajero_nombre: r.cajero_nombre || cuentaPagos[0]?.cajero_nombre || 'Cajero',
                pagos: cuentaPagos,
                items: itemsFinal
            });
        }

        const totalVentas = ventas.length;
        const ticketPromedio = totalVentas > 0 ? Number((totalMonto / totalVentas).toFixed(2)) : 0;

        return {
            ventas,
            resumen: {
                totalVentas,
                totalMonto: Number(totalMonto.toFixed(2)),
                ticketPromedio,
                totalEfectivo: Number(totalEfectivo.toFixed(2)),
                totalTarjeta: Number(totalTarjeta.toFixed(2)),
                totalTransferencia: Number(totalTransferencia.toFixed(2))
            }
        };
    }

    async findVentaById(id: number): Promise<VentaEntity | null> {
        const rows = await db.query(`
            SELECT 
                c.id,
                c.mesa_id,
                m.numero AS mesa_numero,
                m.zona AS mesa_zona,
                c.pedido_id,
                c.pedido_ids,
                c.subtotal,
                c.descuento,
                c.total,
                c.estado,
                c.fecha_apertura,
                COALESCE(c.fecha_cierre, c.fecha_apertura) AS fecha_cierre,
                c.mesero_id,
                um.nombre AS mesero_nombre,
                c.cajero_id,
                uc.nombre AS cajero_nombre
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN usuarios um ON c.mesero_id = um.id
            LEFT JOIN usuarios uc ON c.cajero_id = uc.id
            WHERE c.id = ?
        `, [id]);

        if (!rows || rows.length === 0) return null;
        const r = rows[0];

        const pagos = await db.query(`
            SELECT 
                p.id,
                p.cuenta_id,
                p.cajero_id,
                u.nombre AS cajero_nombre,
                p.metodo_pago,
                p.monto,
                p.efectivo_recibido,
                p.cambio,
                p.referencia,
                p.fecha_pago
            FROM pagos p
            LEFT JOIN usuarios u ON p.cajero_id = u.id
            WHERE p.cuenta_id = ?
            ORDER BY p.id ASC
        `, [id]);

        const pIds: number[] = [];
        if (r.pedido_ids) {
            r.pedido_ids.toString().split(',').forEach((s: string) => {
                const n = parseInt(s.trim(), 10);
                if (!isNaN(n) && !pIds.includes(n)) pIds.push(n);
            });
        }
        if (r.pedido_id && !pIds.includes(Number(r.pedido_id))) {
            pIds.push(Number(r.pedido_id));
        }

        const items: VentaItemEntity[] = [];
        if (pIds.length > 0) {
            const rawItems = await db.query(`
                SELECT 
                    dp.id,
                    dp.pedido_id,
                    dp.producto_id,
                    pr.nombre AS producto_nombre,
                    pr.codigo,
                    pr.area,
                    dp.cantidad,
                    dp.precio_unitario,
                    (dp.cantidad * dp.precio_unitario) AS subtotal,
                    dp.observaciones
                FROM detalle_pedido dp
                JOIN productos pr ON dp.producto_id = pr.id
                WHERE dp.pedido_id IN (?)
                ORDER BY dp.id ASC
            `, [pIds]);

            // Consolidar productos repetidos
            const map = new Map<number, VentaItemEntity>();
            for (const item of (rawItems || [])) {
                if (map.has(item.producto_id)) {
                    const exist = map.get(item.producto_id)!;
                    exist.cantidad += Number(item.cantidad);
                    exist.subtotal += Number(item.subtotal || item.cantidad * item.precio_unitario);
                } else {
                    map.set(item.producto_id, {
                        id: item.id,
                        pedido_id: item.pedido_id,
                        producto_id: item.producto_id,
                        producto_nombre: item.producto_nombre,
                        codigo: item.codigo,
                        area: item.area,
                        cantidad: Number(item.cantidad),
                        precio_unitario: Number(item.precio_unitario),
                        subtotal: Number(item.subtotal || item.cantidad * item.precio_unitario),
                        observaciones: item.observaciones
                    });
                }
            }
            items.push(...Array.from(map.values()));
        }

        return {
            id: r.id,
            folio: `TKT-${String(r.id).padStart(5, '0')}`,
            mesa_id: r.mesa_id,
            mesa_numero: r.mesa_numero,
            mesa_zona: r.mesa_zona || null,
            pedido_ids: r.pedido_ids || (r.pedido_id ? r.pedido_id.toString() : ''),
            subtotal: Number(r.subtotal || 0),
            descuento: Number(r.descuento || 0),
            total: Number(r.total || 0),
            estado: r.estado,
            fecha_apertura: r.fecha_apertura,
            fecha_cierre: r.fecha_cierre,
            mesero_id: r.mesero_id,
            mesero_nombre: r.mesero_nombre || 'Mesero',
            cajero_id: r.cajero_id,
            cajero_nombre: r.cajero_nombre || pagos[0]?.cajero_nombre || 'Cajero',
            pagos: (pagos || []).map((p: any) => ({
                id: p.id,
                cuenta_id: p.cuenta_id,
                cajero_id: p.cajero_id,
                cajero_nombre: p.cajero_nombre || 'Cajero',
                metodo_pago: p.metodo_pago,
                monto: Number(p.monto || 0),
                efectivo_recibido: Number(p.efectivo_recibido || 0),
                cambio: Number(p.cambio || 0),
                referencia: p.referencia || null,
                fecha_pago: p.fecha_pago
            })),
            items
        };
    }
}
