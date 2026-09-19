import { IPagosRepository, PagoEntity } from '@/repositories/interfaces/IPagosRepository';
import { AppError, NotFoundError, BadRequestError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';
import { ItemPagoDTO } from '@/schemas/pagos.schema';
import { Result, ok, err } from '@/core/result/Result';

export class PagosService {
    constructor(private readonly pagosRepo: IPagosRepository) {}

    async getAll(): Promise<Result<any[], AppError>> {
        const pagos = await this.pagosRepo.findAll();
        return ok(pagos);
    }

    async procesarPago(cuenta_id: number, cajero_id: number, pagos: ItemPagoDTO[]): Promise<Result<{
        cuenta: any;
        pagos: PagoEntity[];
    }, AppError>> {
        if (!pagos || pagos.length === 0) {
            return err(new BadRequestError('Debe registrar al menos un método de pago.'));
        }

        const cuenta = await this.pagosRepo.findCuentaById(cuenta_id);
        if (!cuenta) {
            return err(new NotFoundError(`La cuenta #${cuenta_id} no existe.`));
        }

        if (cuenta.estado === 'pagada') {
            return err(new BadRequestError('Esta cuenta ya ha sido liquidada previamente.'));
        }

        const totalCuenta = parseFloat(cuenta.total as any);
        const sumaPagos = pagos.reduce((sum, p) => sum + Number(p.monto), 0);

        if (sumaPagos < totalCuenta - 0.001) {
            return err(new BadRequestError(
                `El monto total abonado ($${sumaPagos.toFixed(2)}) no cubre el saldo de la cuenta ($${totalCuenta.toFixed(2)}).`
            ));
        }

        try {
            const pagosRegistrados = await this.pagosRepo.procesarPagoTransaccional(
                cuenta,
                cajero_id,
                pagos
            );

            eventBus.emitEvent('pago:procesado', {
                cuentaId: cuenta_id,
                mesaId: cuenta.mesa_id,
                total: cuenta.total,
                pagos: pagosRegistrados
            });

            eventBus.emitEvent('mesa:estado_cambiado', {
                mesaId: cuenta.mesa_id,
                estado: 'disponible'
            });

            return ok({
                cuenta,
                pagos: pagosRegistrados
            });
        } catch (dbErr: any) {
            return err(dbErr);
        }
    }
}
