import { Request, Response, NextFunction } from 'express';
import { ReportesService } from '../services/reportes.service';
import { REPORTE_PERIODOS, type ReportePeriodo } from '../constants/index.js';

const PERIODOS_VALIDOS: ReadonlySet<string> = new Set(REPORTE_PERIODOS);

/** Convierte el query param a PeriodoReporte válido o undefined si no es reconocido. */
function toPeriodo(value: unknown): ReportePeriodo | undefined {
    return typeof value === 'string' && PERIODOS_VALIDOS.has(value)
        ? value as ReportePeriodo
        : undefined;
}

/**
 * Controlador de reportes.
 * Depende del servicio de aplicación (que a su vez usa IReportesRepository vía DI).
 */
export class ReportesController {
    constructor(private readonly reportesService: ReportesService) {}

    ventasDelDia = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const reporte = await this.reportesService.ventasDelDia();
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };

    ventasPorPeriodo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const periodo = toPeriodo(req.query.periodo) ?? 'dia';
            const reporte = await this.reportesService.ventasPorPeriodo(periodo);
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };

    ventasPorMetodo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const reporte = await this.reportesService.ventasPorMetodo(toPeriodo(req.query.periodo));
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };

    topProductos = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 10;
            const reporte = await this.reportesService.topProductos(limit);
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };

    cancelaciones = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const reporte = await this.reportesService.cancelaciones();
            res.json(reporte);
        } catch (err) {
            next(err);
        }
    };
}
