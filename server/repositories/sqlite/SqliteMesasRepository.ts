import db from '@/config/db';
import { IMesasRepository, MesaEntity } from '../interfaces/IMesasRepository';

export class SqliteMesasRepository implements IMesasRepository {
    async findAll(): Promise<MesaEntity[]> {
        const rows = await db.query('SELECT * FROM mesas ORDER BY numero ASC');
        return rows as MesaEntity[];
    }

    async findById(id: number): Promise<MesaEntity | null> {
        const rows = await db.query('SELECT * FROM mesas WHERE id = ?', [id]);
        return rows.length > 0 ? (rows[0] as MesaEntity) : null;
    }

    async findByNumero(numero: number): Promise<MesaEntity | null> {
        const rows = await db.query('SELECT * FROM mesas WHERE numero = ?', [numero]);
        return rows.length > 0 ? (rows[0] as MesaEntity) : null;
    }

    async create(numero: number, capacidad: number, zona?: string): Promise<number> {
        const result = await db.query(
            'INSERT INTO mesas (numero, capacidad, zona, estado) VALUES (?, ?, ?, ?)',
            [numero, capacidad, zona || null, 'disponible']
        );
        return result.insertId;
    }

    async update(id: number, numero?: number, capacidad?: number, zona?: string): Promise<boolean> {
        const updates: string[] = [];
        const values: any[] = [];

        if (numero !== undefined) {
            updates.push('numero = ?');
            values.push(numero);
        }
        if (capacidad !== undefined) {
            updates.push('capacidad = ?');
            values.push(capacidad);
        }
        if (zona !== undefined) {
            updates.push('zona = ?');
            values.push(zona || null);
        }

        if (updates.length === 0) return false;

        values.push(id);
        const result = await db.query(
            `UPDATE mesas SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        return (result.affectedRows ?? result.changes ?? 0) > 0;
    }

    async updateEstado(id: number, estado: string, clienteReserva?: string): Promise<boolean> {
        const updates: string[] = ['estado = ?'];
        const values: any[] = [estado];
        
        if (clienteReserva !== undefined) {
            updates.push('cliente_reserva = ?');
            values.push(clienteReserva || null);
        }
        
        values.push(id);
        const result = await db.query(
            `UPDATE mesas SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        return (result.affectedRows ?? result.changes ?? 0) > 0;
    }

    async delete(id: number): Promise<boolean> {
        const result = await db.query('DELETE FROM mesas WHERE id = ?', [id]);
        return (result.affectedRows ?? result.changes ?? 0) > 0;
    }
}
