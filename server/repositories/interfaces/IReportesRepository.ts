export type PeriodoReporte = 'dia' | 'semana' | 'quincena' | 'mes';

export interface IReportesRepository {
    ventasDelDia(): Promise<any>;
    ventasPorPeriodo(periodo: PeriodoReporte): Promise<any>;
    ventasPorMetodo(periodo?: PeriodoReporte): Promise<any>;
    topProductos(limit: number): Promise<any>;
    cancelaciones(): Promise<any>;
}
