import db from '@/config/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { IMesasRepository, MesaEntity } from '../interfaces/IMesasRepository';

export class MySqlMesasRepository implements IMesasRepository {
    async findAll(): Promise<MesaEntity[]> {
        const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM mesas ORDER BY numero ASC');
        return rows as MesaEntity[];
    }

    async findById(id: number): Promise<MesaEntity | null> {
        const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM mesas WHERE id = ?', [id]);
        return rows.length > 0 ? (rows[0] as MesaEntity) : null;
    }

    async findByNumero(numero: number): Promise<MesaEntity | null> {
        const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM mesas WHERE numero = ?', [numero]);
        return rows.length > 0 ? (rows[0] as MesaEntity) : null;
    }

    async create(numero: number, capacidad: number): Promise<number> {
        const [result] = await db.query<ResultSetHeader>(
            'INSERT INTO mesas (numero, capacidad, estado) VALUES (?, ?, ?)',
            [numero, capacidad, 'disponible']
        );
        return result.insertId;
    }

    async updateEstado(id: number, estado: string): Promise<boolean> {
        const [result] = await db.query<ResultSetHeader>(
            'UPDATE mesas SET estado = ? WHERE id = ?',
            [estado, id]
        );
        return result.affectedRows > 0;
    }

    async delete(id: number): Promise<boolean> {
        const [result] = await db.query<ResultSetHeader>('DELETE FROM mesas WHERE id = ?', [id]);
        return result.affectedRows > 0;
    }
}
