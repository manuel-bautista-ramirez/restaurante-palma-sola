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

    async procesarPagoPendiente(cuenta_id: number, mesero_id: number, pagos: ItemPagoDTO[]): Promise<Result<{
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

        if (cuenta.estado === 'pagada' || cuenta.estado === 'pendiente_confirmacion') {
            return err(new BadRequestError('Esta cuenta ya está siendo procesada o ha sido liquidada.'));
        }

        const totalCuenta = parseFloat(cuenta.total as any);
        const sumaPagos = pagos.reduce((sum, p) => sum + Number(p.monto), 0);

        if (sumaPagos < totalCuenta - 0.01) {
            return err(new BadRequestError(
                `El monto total abonado ($${sumaPagos.toFixed(2)}) no cubre el saldo de la cuenta ($${totalCuenta.toFixed(2)}).`
            ));
        }

        if (sumaPagos > totalCuenta + 0.05) {
            return err(new BadRequestError(
                `El monto total abonado ($${sumaPagos.toFixed(2)}) excede el total de la cuenta ($${totalCuenta.toFixed(2)}). Ajuste los montos divididos.`
            ));
        }

        try {
            const pagosRegistrados = await this.pagosRepo.procesarPagoPendiente(
                cuenta,
                mesero_id,
                pagos
            );

            eventBus.emitEvent('pago:pendiente', {
                cuentaId: cuenta_id,
                mesaId: cuenta.mesa_id,
                total: cuenta.total,
                pagos: pagosRegistrados,
                meseroId: mesero_id
            });

            eventBus.emitEvent('mesa:estado_cambiado', {
                mesaId: cuenta.mesa_id,
                estado: 'esperando_pago'
            });

            return ok({
                cuenta: { ...cuenta, estado: 'pendiente_confirmacion' },
                pagos: pagosRegistrados
            });
        } catch (dbErr: any) {
            return err(dbErr);
        }
    }

    async confirmarPago(cuenta_id: number, cajero_id: number): Promise<Result<{
        cuenta: any;
    }, AppError>> {
        const cuenta = await this.pagosRepo.findCuentaById(cuenta_id);
        if (!cuenta) {
            return err(new NotFoundError(`La cuenta #${cuenta_id} no existe.`));
        }

        if (cuenta.estado !== 'pendiente_confirmacion') {
            return err(new BadRequestError('La cuenta no está pendiente de confirmación.'));
        }

        try {
            const cuentaActualizada = await this.pagosRepo.confirmarPago(cuenta_id, cajero_id);

            eventBus.emitEvent('pago:confirmado', {
                cuentaId: cuenta_id,
                mesaId: cuenta.mesa_id,
                total: cuenta.total,
                cajeroId: cajero_id
            });

            eventBus.emitEvent('mesa:estado_cambiado', {
                mesaId: cuenta.mesa_id,
                estado: 'disponible'
            });

            return ok({
                cuenta: cuentaActualizada
            });
        } catch (dbErr: any) {
            return err(dbErr);
        }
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

        // Obtener el total de la cuenta
        const totalCuenta = parseFloat(cuenta.total as any);
        const sumaPagos = pagos.reduce((sum, p) => sum + Number(p.monto), 0);

        // REQUERIR que el pago cubra exactamente el total de la cuenta
        if (sumaPagos < totalCuenta - 0.01) {
            return err(new BadRequestError(
                `El monto total abonado ($${sumaPagos.toFixed(2)}) no cubre el saldo total de la mesa ($${totalCuenta.toFixed(2)}).`
            ));
        }

        if (sumaPagos > totalCuenta + 0.05) {
            return err(new BadRequestError(
                `El monto total abonado ($${sumaPagos.toFixed(2)}) excede el saldo total de la mesa ($${totalCuenta.toFixed(2)}). Ajuste los montos divididos.`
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
