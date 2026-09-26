import { IVentasRepository, VentaEntity, FiltrosVentas, ResumenVentas } from '@/repositories/interfaces/IVentasRepository';
import { AppError, NotFoundError } from '@/core/errors/AppError';
import { Result, ok, err } from '@/core/result/Result';

export class VentasService {
    constructor(private readonly ventasRepo: IVentasRepository) {}

    async getVentas(filtros: FiltrosVentas): Promise<Result<{ ventas: VentaEntity[]; resumen: ResumenVentas }, AppError>> {
        try {
            const data = await this.ventasRepo.findVentas(filtros);
            return ok(data);
        } catch (dbErr: any) {
            return err(dbErr);
        }
    }

    async getVentaById(id: number): Promise<Result<VentaEntity, AppError>> {
        try {
            const venta = await this.ventasRepo.findVentaById(id);
            if (!venta) {
                return err(new NotFoundError(`No se encontró el ticket de venta con folio/ID #${id}`));
            }
            return ok(venta);
        } catch (dbErr: any) {
            return err(dbErr);
        }
    }
}
