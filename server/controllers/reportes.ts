import { Request, Response } from 'express';
import { SqliteReportesRepository } from '../repositories/sqlite/SqliteReportesRepository';
import { MySqlReportesRepository } from '../repositories/mysql/MySqlReportesRepository';
import { isSqlite } from '../config/db';

const reportesRepo = isSqlite() ? new SqliteReportesRepository() : new MySqlReportesRepository();

export const ventasDelDia = async (req: Request, res: Response) => {
    try {
        const reporte = await reportesRepo.ventasDelDia();
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte ventas del día:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};

export const ventasPorPeriodo = async (req: Request, res: Response) => {
    try {
        const periodo = req.query.periodo as 'dia' | 'semana' | 'quincena' | 'mes';
        const reporte = await reportesRepo.ventasPorPeriodo(periodo);
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte ventas por período:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};

export const ventasPorMetodo = async (req: Request, res: Response) => {
    try {
        const periodo = req.query.periodo as 'dia' | 'semana' | 'quincena' | 'mes';
        const reporte = await reportesRepo.ventasPorMetodo(periodo);
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte por método:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};

export const topProductos = async (req: Request, res: Response) => {
    try {
        const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
        const reporte = await reportesRepo.topProductos(limit);
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte top productos:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};

export const cancelaciones = async (req: Request, res: Response) => {
    try {
        const reporte = await reportesRepo.cancelaciones();
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte cancelaciones:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};
