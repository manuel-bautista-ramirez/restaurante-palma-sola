import { Request, Response, NextFunction } from 'express';
import { AlmacenService } from '../services/almacen.service';
import type { InsumoAlmacenInput, TipoMovimientoAlmacen } from '../repositories/interfaces/IAlmacenRepository';
import { HTTP_STATUS, ALMACEN_MOVIMIENTOS, ALMACEN_MESSAGES } from '../constants/index.js';

const TIPOS_MOVIMIENTO = new Set<string>(Object.values(ALMACEN_MOVIMIENTOS));

/** Valida que el tipo de movimiento sea uno de los permitidos. */
function toTipoMovimiento(value: unknown): TipoMovimientoAlmacen | undefined {
    return typeof value === 'string' && TIPOS_MOVIMIENTO.has(value)
        ? value as TipoMovimientoAlmacen
        : undefined;
}

export class AlmacenController {
    constructor(private readonly almacenService: AlmacenService) {}

    getInsumos = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const categoria = typeof req.query.categoria === 'string' ? req.query.categoria : undefined;
            const result = await this.almacenService.getAll(categoria);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    createInsumo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.almacenService.create(this.buildInsumoInput(req.body));
            if (result.isErr()) return next(result.error);
            res.status(HTTP_STATUS.CREATED).json(result.value);
        } catch (err) {
            next(err);
        }
    };

    updateInsumo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.almacenService.update(Number(req.params.id), this.buildInsumoInput(req.body));
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    deleteInsumo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.almacenService.delete(Number(req.params.id));
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    registrarMovimiento = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const tipo = toTipoMovimiento(req.body?.tipo);
            if (!tipo) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: ALMACEN_MESSAGES.INVALID_MOVEMENT_TYPE });
            }
            const result = await this.almacenService.registrarMovimiento(
                Number(req.params.id), tipo, req.body?.cantidad, req.body?.motivo
            );
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    /** Construye el DTO de insumo desde el body (compartido por create/update). */
    private buildInsumoInput(body: Record<string, unknown>): InsumoAlmacenInput {
        return {
            nombre: body.nombre as string,
            categoria: body.categoria as InsumoAlmacenInput['categoria'],
            unidad_medida: body.unidad_medida as string,
            stock_actual: Number(body.stock_actual) || 0,
            stock_minimo: Number(body.stock_minimo) || 1,
            costo_unitario: Number(body.costo_unitario) || 0,
            ubicacion: body.ubicacion as string | undefined,
            notas: body.notas as string | undefined,
        };
    }
}
