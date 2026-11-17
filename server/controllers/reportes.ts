import { Request, Response, NextFunction } from 'express';
import type { IReportesRepository, PeriodoReporte } from '../repositories/interfaces/IReportesRepository';

/**
 * Controlador de reportes.
 * Depende de la abstracción IReportesRepository (DIP):
 * la implementación concreta la decide el DIContainer según el motor activo.
 */
export class ReportesController {
    constructor(private readonly reportesRepo: IReportesRepository) {}

    ventasDelDia = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const reporte = await this.reportesRepo.ventasDelDia();
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };

    ventasPorPeriodo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const periodo = req.query.periodo as PeriodoReporte;
            const reporte = await this.reportesRepo.ventasPorPeriodo(periodo);
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };

    ventasPorMetodo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const periodo = req.query.periodo as PeriodoReporte | undefined;
            const reporte = await this.reportesRepo.ventasPorMetodo(periodo);
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };

    topProductos = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
            const reporte = await this.reportesRepo.topProductos(limit);
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };

    cancelaciones = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const reporte = await this.reportesRepo.cancelaciones();
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };
}
