import { IPagosRepository, PagoEntity, CuentaEntity, PagoListItemEntity } from '@/repositories/interfaces/IPagosRepository';
import { AppError, NotFoundError, BadRequestError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';
import { ItemPagoDTO } from '@/schemas/pagos.schema';
import { Result, ok, err } from '@/core/result/Result';
import { CUENTA_STATES, MESA_STATES, PAYMENT_TOLERANCE, PAGO_MESSAGES } from '@/constants/index.js';

export class PagosService {
    constructor(private readonly pagosRepo: IPagosRepository) {}

    async getAll(): Promise<Result<PagoListItemEntity[], AppError>> {
        const pagos = await this.pagosRepo.findAll();
        return ok(pagos);
    }

    /**
     * Validación compartida de un pago contra su cuenta:
     * la cuenta debe existir, no estar liquidada, y la suma de pagos
     * debe cubrir el total dentro de las tolerancias definidas.
     */
    private async obtenerCuentaParaPago(cuenta_id: number): Promise<Result<CuentaEntity, AppError>> {
        const cuenta = await this.pagosRepo.findCuentaById(cuenta_id);
        if (!cuenta) {
            return err(new NotFoundError(PAGO_MESSAGES.CUENTA_NOT_FOUND(cuenta_id)));
        }
        return ok(cuenta);
    }

    private validarSumaPagos(cuenta: CuentaEntity, pagos: ItemPagoDTO[]): BadRequestError | null {
        const totalCuenta = Number(cuenta.total);
        const sumaPagos = pagos.reduce((sum, p) => sum + Number(p.monto), 0);

        if (sumaPagos < totalCuenta - PAYMENT_TOLERANCE.UNDERPAY) {
            return new BadRequestError(PAGO_MESSAGES.UNDERPAY(sumaPagos, totalCuenta));
        }

        if (sumaPagos > totalCuenta + PAYMENT_TOLERANCE.OVERPAY) {
            return new BadRequestError(PAGO_MESSAGES.OVERPAY(sumaPagos, totalCuenta));
        }

        return null;
    }

    private validarPagosNoVacios(pagos: ItemPagoDTO[] | undefined): BadRequestError | null {
        if (!pagos || pagos.length === 0) {
            return new BadRequestError(PAGO_MESSAGES.AT_LEAST_ONE_METHOD);
        }
        return null;
    }

    async procesarPagoPendiente(cuenta_id: number, mesero_id: number, pagos: ItemPagoDTO[]): Promise<Result<{
        cuenta: CuentaEntity;
        pagos: PagoEntity[];
    }, AppError>> {
        const errorPagos = this.validarPagosNoVacios(pagos);
        if (errorPagos) return err(errorPagos);

        const cuentaResult = await this.obtenerCuentaParaPago(cuenta_id);
        if (cuentaResult.isErr()) return err(cuentaResult.error);
        const cuenta = cuentaResult.value;

        if (cuenta.estado === CUENTA_STATES.PAID || cuenta.estado === CUENTA_STATES.PENDING_CONFIRMATION) {
            return err(new BadRequestError(PAGO_MESSAGES.ACCOUNT_IN_PROCESS));
        }

        const errorSuma = this.validarSumaPagos(cuenta, pagos);
        if (errorSuma) return err(errorSuma);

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
                estado: MESA_STATES.WAITING_PAYMENT
            });

            return ok({
                cuenta: { ...cuenta, estado: CUENTA_STATES.PENDING_CONFIRMATION },
                pagos: pagosRegistrados
            });
        } catch (dbErr) {
            return err(dbErr as AppError);
        }
    }

    async confirmarPago(cuenta_id: number, cajero_id: number): Promise<Result<{
        cuenta: CuentaEntity;
    }, AppError>> {
        const cuentaResult = await this.obtenerCuentaParaPago(cuenta_id);
        if (cuentaResult.isErr()) return err(cuentaResult.error);
        const cuenta = cuentaResult.value;

        if (cuenta.estado !== CUENTA_STATES.PENDING_CONFIRMATION) {
            return err(new BadRequestError(PAGO_MESSAGES.NOT_PENDING_CONFIRMATION));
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
                estado: MESA_STATES.AVAILABLE
            });

            return ok({
                cuenta: cuentaActualizada
            });
        } catch (dbErr) {
            return err(dbErr as AppError);
        }
    }

    async procesarPago(cuenta_id: number, cajero_id: number, pagos: ItemPagoDTO[]): Promise<Result<{
        cuenta: CuentaEntity;
        pagos: PagoEntity[];
    }, AppError>> {
        const errorPagos = this.validarPagosNoVacios(pagos);
        if (errorPagos) return err(errorPagos);

        const cuentaResult = await this.obtenerCuentaParaPago(cuenta_id);
        if (cuentaResult.isErr()) return err(cuentaResult.error);
        const cuenta = cuentaResult.value;

        if (cuenta.estado === CUENTA_STATES.PAID) {
            return err(new BadRequestError(PAGO_MESSAGES.ALREADY_SETTLED));
        }

        const errorSuma = this.validarSumaPagos(cuenta, pagos);
        if (errorSuma) return err(errorSuma);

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
                estado: MESA_STATES.AVAILABLE
            });

            return ok({
                cuenta,
                pagos: pagosRegistrados
            });
        } catch (dbErr) {
            return err(dbErr as AppError);
        }
    }
}
