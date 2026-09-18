import { Request, Response } from 'express';
import { reportesModel } from '../models/reportes.js';

export const ventasDelDia = async (req: Request, res: Response) => {
    try {
        const reporte = await reportesModel.ventasDelDia();
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte ventas del día:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};

export const ventasPorMetodo = async (req: Request, res: Response) => {
    try {
        const reporte = await reportesModel.ventasPorMetodo();
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte por método:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};

export const topProductos = async (req: Request, res: Response) => {
    try {
        const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
        const reporte = await reportesModel.topProductos(limit);
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte top productos:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};

export const cancelaciones = async (req: Request, res: Response) => {
    try {
        const reporte = await reportesModel.cancelaciones();
        res.json(reporte);
    } catch (err) {
        console.error('Error en reporte cancelaciones:', err);
        res.status(500).json({ error: 'Error al generar reporte.' });
    }
};
