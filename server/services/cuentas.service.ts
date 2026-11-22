import {
    ICuentaRepository,
    CuentaEntity,
    PrecuentaInput,
    PrecuentaResult
} from '../repositories/interfaces/ICuentaRepository';
import { AppError, BadRequestError } from '../core/errors/AppError';
import { Result, ok, err } from '../core/result/Result';
import { CUENTA_MESSAGES } from '@/constants/index.js';

export class CuentasService {
    constructor(private readonly cuentasRepo: ICuentaRepository) {}

    async getAll(meseroId?: number): Promise<Result<CuentaEntity[], AppError>> {
        const cuentas = await this.cuentasRepo.findAll();
        // Filtrado por rol lo decide el controller; aquí solo filtro opcional por mesero
        if (meseroId !== undefined) {
            return ok(cuentas.filter(c => c.mesero_id === meseroId));
        }
        return ok(cuentas);
    }

    async getById(id: number): Promise<Result<CuentaEntity | null, AppError>> {
        return ok(await this.cuentasRepo.findById(id));
    }

    async getByMesaId(mesaId: number): Promise<Result<CuentaEntity | null, AppError>> {
        return ok(await this.cuentasRepo.findByMesaId(mesaId));
    }

    async generarPrecuenta(input: PrecuentaInput): Promise<Result<PrecuentaResult, AppError>> {
        if (!input.mesa_id || !input.pedido_id) {
            return err(new BadRequestError(CUENTA_MESSAGES.REQUIRED_FIELDS));
        }
        return ok(await this.cuentasRepo.generarPrecuenta({
            ...input,
            descuento: input.descuento ?? 0
        }));
    }
}
