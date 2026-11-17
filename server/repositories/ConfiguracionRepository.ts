import db from '../config/db.js';
import type { ConfiguracionRestaurante, ConfiguracionUpdate, IConfiguracionRepository } from './interfaces/IConfiguracionRepository.js';

const CONFIG_DEFAULT: ConfiguracionRestaurante = {
    id: 1,
    nombre_comercial: 'Restaurante La Palma Sola',
    telefono: null,
    direccion: null,
    horario_atencion: '10:00 - 22:00',
    actualizado_en: ''
};

/**
 * Repositorio portable de configuración del restaurante.
 * El SQL es compatible con ambos motores (placeholders `?` y parámetros
 * normalizados por los adapters), por lo que una sola implementación
 * sirve para SQLite y MySQL.
 */
export class ConfiguracionRepository implements IConfiguracionRepository {
    async get(): Promise<ConfiguracionRestaurante> {
        const rows = await db.query<any[]>('SELECT * FROM configuracion_restaurante WHERE id = 1');
        if (rows.length > 0) {
            return rows[0] as ConfiguracionRestaurante;
        }
        return { ...CONFIG_DEFAULT, actualizado_en: new Date().toISOString() };
    }

    async update(data: ConfiguracionUpdate): Promise<boolean> {
        const updates: string[] = [];
        const values: any[] = [];

        if (data.nombre_comercial !== undefined) {
            updates.push('nombre_comercial = ?');
            values.push(data.nombre_comercial);
        }
        if (data.telefono !== undefined) {
            updates.push('telefono = ?');
            values.push(data.telefono);
        }
        if (data.direccion !== undefined) {
            updates.push('direccion = ?');
            values.push(data.direccion);
        }
        if (data.horario_atencion !== undefined) {
            updates.push('horario_atencion = ?');
            values.push(data.horario_atencion);
        }

        if (updates.length === 0) return false;

        updates.push('actualizado_en = ?');
        values.push(new Date().toISOString());
        values.push(1); // id

        const result = await db.query<any>(
            `UPDATE configuracion_restaurante SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        return result.affectedRows > 0;
    }
}
