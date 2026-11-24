import db, { type QueryWriteResult } from '@/config/db';
import { IMesasRepository, MesaEntity } from './interfaces/IMesasRepository';
import { MESA_STATES } from '@/constants/index';

export class MesasRepository implements IMesasRepository {
    async findAll(): Promise<MesaEntity[]> {
        return db.query<MesaEntity[]>('SELECT * FROM mesas ORDER BY numero ASC');
    }

    async findById(id: number): Promise<MesaEntity | null> {
        const rows = await db.query<MesaEntity[]>('SELECT * FROM mesas WHERE id = ?', [id]);
        return rows.length > 0 ? rows[0] : null;
    }

    async findByNumero(numero: number): Promise<MesaEntity | null> {
        const rows = await db.query<MesaEntity[]>('SELECT * FROM mesas WHERE numero = ?', [numero]);
        return rows.length > 0 ? rows[0] : null;
    }

    async create(numero: number, capacidad: number, zona?: string): Promise<number> {
        const result = await db.query<QueryWriteResult>(
            'INSERT INTO mesas (numero, capacidad, zona, estado) VALUES (?, ?, ?, ?)',
            [numero, capacidad, zona || null, MESA_STATES.AVAILABLE]
        );
        return result.insertId;
    }

    async update(id: number, numero?: number, capacidad?: number, zona?: string): Promise<boolean> {
        // Pares columna/valor; `undefined` marca "no actualizar" (zona vacía → null)
        const pares: Array<[string, unknown]> = [
            ['numero', numero],
            ['capacidad', capacidad],
            ['zona', zona === undefined ? undefined : zona || null],
        ];

        const updates: string[] = [];
        const values: unknown[] = [];
        for (const [campo, valor] of pares) {
            if (valor === undefined) continue;
            updates.push(`${campo} = ?`);
            values.push(valor);
        }

        if (updates.length === 0) return false;

        values.push(id);
        const result = await db.query<QueryWriteResult>(
            `UPDATE mesas SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        return result.affectedRows > 0;
    }

    async updateEstado(id: number, estado: string, clienteReserva?: string | null): Promise<boolean> {
        const updates: string[] = ['estado = ?'];
        const values: unknown[] = [estado];

        if (clienteReserva !== undefined) {
            updates.push('cliente_reserva = ?');
            values.push(clienteReserva || null);
        }

        values.push(id);
        const result = await db.query<QueryWriteResult>(
            `UPDATE mesas SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        return result.affectedRows > 0;
    }

    async delete(id: number): Promise<boolean> {
        const result = await db.query<QueryWriteResult>('DELETE FROM mesas WHERE id = ?', [id]);
        return result.affectedRows > 0;
    }
}
