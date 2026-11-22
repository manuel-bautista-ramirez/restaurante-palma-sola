import type {
    IReportesRepository,
    PeriodoReporte,
    VentasDiaResult,
    VentasPeriodoResult,
    VentasMetodoRow,
    TopProductoRow,
    CancelacionRow,
} from '../repositories/interfaces/IReportesRepository';

/**
 * Servicio de reportes — capa de aplicación entre controller y repositorio.
 * Los reportes son consultas de solo lectura: el servicio valida la entrada
 * y delega la agregación al repositorio (que aplica el SqlDialect activo).
 */
export class ReportesService {
    constructor(private readonly reportesRepo: IReportesRepository) {}

    ventasDelDia(): Promise<VentasDiaResult> {
        return this.reportesRepo.ventasDelDia();
    }

    ventasPorPeriodo(periodo: PeriodoReporte): Promise<VentasPeriodoResult> {
        return this.reportesRepo.ventasPorPeriodo(periodo);
    }

    ventasPorMetodo(periodo?: PeriodoReporte): Promise<VentasMetodoRow[]> {
        return this.reportesRepo.ventasPorMetodo(periodo);
    }

    topProductos(limit: number): Promise<TopProductoRow[]> {
        return this.reportesRepo.topProductos(limit);
    }

    cancelaciones(): Promise<CancelacionRow[]> {
        return this.reportesRepo.cancelaciones();
    }
}
