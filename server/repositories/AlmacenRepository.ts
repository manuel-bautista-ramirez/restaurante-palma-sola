import db, { type QueryWriteResult } from '../config/db.js';
import type {
    IAlmacenRepository,
    InsumoAlmacenEntity,
    InsumoAlmacenInput,
    TipoMovimientoAlmacen
} from './interfaces/IAlmacenRepository.js';
import { STOCK_STATES, ALMACEN_CATEGORIAS, ALMACEN_MOVIMIENTOS, ALMACEN_DEFAULT_UNIDAD } from '../constants/index.js';

const SELECT_INSUMO = `
    SELECT id, nombre, categoria, unidad_medida, stock_actual, stock_minimo,
           costo_unitario, ubicacion, notas, fecha_actualizacion, fecha_creacion,
           CASE
               WHEN stock_actual <= 0 THEN '${STOCK_STATES.OUT}'
               WHEN stock_actual <= stock_minimo THEN '${STOCK_STATES.LOW}'
               ELSE '${STOCK_STATES.AVAILABLE}'
           END AS estado_stock
    FROM insumos_almacen
`;

const MOTIVOS_MOVIMIENTO: Record<TipoMovimientoAlmacen, string> = {
    [ALMACEN_MOVIMIENTOS.ENTRY]: 'Entrada (Compra)',
    [ALMACEN_MOVIMIENTOS.EXIT]: 'Salida a cocina',
    [ALMACEN_MOVIMIENTOS.WASTE]: 'Merma / Daño',
    [ALMACEN_MOVIMIENTOS.ADJUSTMENT]: 'Fijar conteo físico'
};

/**
 * Repositorio portable de almacén (insumos y movimientos).
 * SQL compatible con ambos motores: `?`, CURRENT_TIMESTAMP y
 * GREATEST (registrada en SqliteAdapter, nativa en MySQL).
 * El esquema de ambas tablas lo crea la capa de schema, no este repo.
 */
export class AlmacenRepository implements IAlmacenRepository {
    async findAll(categoria?: string): Promise<InsumoAlmacenEntity[]> {
        let query = SELECT_INSUMO;
        const params: unknown[] = [];
        if (categoria === ALMACEN_CATEGORIAS.COLD || categoria === ALMACEN_CATEGORIAS.ROOM_TEMP) {
            query += ' WHERE categoria = ?';
            params.push(categoria);
        }
        query += ' ORDER BY categoria ASC, nombre ASC';
        return db.query<InsumoAlmacenEntity[]>(query, params);
    }

    async findById(id: number): Promise<InsumoAlmacenEntity | null> {
        const rows = await db.query<InsumoAlmacenEntity[]>(`${SELECT_INSUMO} WHERE id = ?`, [id]);
        return rows.length > 0 ? rows[0] : null;
    }

    async create(data: InsumoAlmacenInput): Promise<number> {
        const result = await db.query<QueryWriteResult>(
            `INSERT INTO insumos_almacen (nombre, categoria, unidad_medida, stock_actual, stock_minimo, costo_unitario, ubicacion, notas, fecha_actualizacion)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [
                data.nombre.trim(),
                data.categoria,
                data.unidad_medida || ALMACEN_DEFAULT_UNIDAD,
                data.stock_actual ?? 0,
                data.stock_minimo ?? 1,
                data.costo_unitario ?? 0,
                data.ubicacion?.trim() || null,
                data.notas?.trim() || null
            ]
        );
        return result?.insertId || 0;
    }

    async update(id: number, data: InsumoAlmacenInput): Promise<boolean> {
        const result = await db.query<QueryWriteResult>(
            `UPDATE insumos_almacen
             SET nombre = ?, categoria = ?, unidad_medida = ?, stock_actual = ?,
                 stock_minimo = ?, costo_unitario = ?, ubicacion = ?, notas = ?,
                 fecha_actualizacion = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
                data.nombre.trim(),
                data.categoria,
                data.unidad_medida || ALMACEN_DEFAULT_UNIDAD,
                data.stock_actual ?? 0,
                data.stock_minimo ?? 1,
                data.costo_unitario ?? 0,
                data.ubicacion?.trim() || null,
                data.notas?.trim() || null,
                id
            ]
        );
        return (result?.affectedRows ?? 0) > 0;
    }

    async delete(id: number): Promise<boolean> {
        const result = await db.query<QueryWriteResult>('DELETE FROM insumos_almacen WHERE id = ?', [id]);
        return (result?.affectedRows ?? 0) > 0;
    }

    async registrarMovimiento(id: number, tipo: TipoMovimientoAlmacen, cantidad: number, motivo?: string): Promise<boolean> {
        const sql =
            tipo === ALMACEN_MOVIMIENTOS.ENTRY
                ? 'UPDATE insumos_almacen SET stock_actual = stock_actual + ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?'
                : tipo === ALMACEN_MOVIMIENTOS.EXIT || tipo === ALMACEN_MOVIMIENTOS.WASTE
                    ? 'UPDATE insumos_almacen SET stock_actual = GREATEST(0, stock_actual - ?), fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?'
                    : 'UPDATE insumos_almacen SET stock_actual = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?';

        const result = await db.query<QueryWriteResult>(sql, [cantidad, id]);
        const changed = (result?.affectedRows ?? 0) > 0 || (result?.changes ?? 0) > 0;
        if (!changed) return false;

        await db.query<QueryWriteResult>(
            `INSERT INTO movimientos_almacen (insumo_id, tipo_movimiento, cantidad, motivo, fecha)
             VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [id, tipo, cantidad, motivo || MOTIVOS_MOVIMIENTO[tipo]]
        );

        return true;
    }
}
