import { IVentasRepository, VentaEntity, FiltrosVentas, ResumenVentas } from '@/repositories/interfaces/IVentasRepository';
import { AppError, NotFoundError } from '@/core/errors/AppError';
import { Result, ok, err } from '@/core/result/Result';
import { VENTA_MESSAGES } from '@/constants/index.js';

export class VentasService {
    constructor(private readonly ventasRepo: IVentasRepository) {}

    async getVentas(filtros: FiltrosVentas): Promise<Result<{ ventas: VentaEntity[]; resumen: ResumenVentas }, AppError>> {
        try {
            const data = await this.ventasRepo.findVentas(filtros);
            return ok(data);
        } catch (dbErr) {
            return err(dbErr as AppError);
        }
    }

    async getVentaById(id: number): Promise<Result<VentaEntity, AppError>> {
        try {
            const venta = await this.ventasRepo.findVentaById(id);
            if (!venta) {
                return err(new NotFoundError(VENTA_MESSAGES.TICKET_NOT_FOUND(id)));
            }
            return ok(venta);
        } catch (dbErr) {
            return err(dbErr as AppError);
        }
    }
}
