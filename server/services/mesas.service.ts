import { IMesasRepository, MesaEntity } from '@/repositories/interfaces/IMesasRepository';
import { AppError, NotFoundError, BadRequestError, ConflictError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';
import { Result, ok, err } from '@/core/result/Result';
import { MESA_STATES, type MesaState } from '@/constants/index.js';

export class MesasService {
    constructor(private readonly mesasRepo: IMesasRepository) {}

    async getAll(): Promise<Result<MesaEntity[], AppError>> {
        const mesas = await this.mesasRepo.findAll();
        return ok(mesas);
    }

    async getById(id: number): Promise<Result<MesaEntity, NotFoundError>> {
        const mesa = await this.mesasRepo.findById(id);
        if (!mesa) {
            return err(new NotFoundError(`Mesa con ID ${id} no encontrada.`));
        }
        return ok(mesa);
    }

    async create(numero: number, capacidad = 4, zona?: string): Promise<Result<MesaEntity, ConflictError>> {
        const existente = await this.mesasRepo.findByNumero(numero);
        if (existente) {
            return err(new ConflictError(`Ya existe una mesa con el número ${numero}.`));
        }

        const id = await this.mesasRepo.create(numero, capacidad, zona);
        return ok({
            id,
            numero,
            capacidad,
            zona: zona || null,
            estado: MESA_STATES.AVAILABLE,
            cliente_reserva: null
        });
    }

    async update(id: number, numero?: number, capacidad?: number, zona?: string): Promise<Result<boolean, AppError>> {
        const mesaResult = await this.getById(id);
        if (mesaResult.isErr()) {
            return err(mesaResult.error);
        }

        const mesa = mesaResult.value;

        // Validación: solo se puede editar si está disponible
        if (mesa.estado !== MESA_STATES.AVAILABLE) {
            return err(new BadRequestError('Solo se pueden editar mesas que estén en estado "disponible".'));
        }

        // Si se cambia el número, verificar que no exista otra mesa con ese número
        if (numero !== undefined && numero !== mesa.numero) {
            const existente = await this.mesasRepo.findByNumero(numero);
            if (existente) {
                return err(new ConflictError(`Ya existe una mesa con el número ${numero}.`));
            }
        }

        const updated = await this.mesasRepo.update(id, numero, capacidad, zona);
        if (!updated) {
            return err(new BadRequestError('No se pudo actualizar la mesa.'));
        }

        return ok(true);
    }

    async updateEstado(id: number, estado: MesaState, clienteReserva?: string): Promise<Result<{ mesa_id: number; numero: number; estado: string }, AppError>> {
        const mesaResult = await this.getById(id);
        if (mesaResult.isErr()) {
            return err(mesaResult.error);
        }

        const mesa = mesaResult.value;

        // Validación: no se puede poner fuera de servicio si está reservada
        if (mesa.estado === MESA_STATES.RESERVED && estado === MESA_STATES.OUT_OF_SERVICE) {
            return err(new BadRequestError('No se puede poner fuera de servicio una mesa reservada. Primero libere la reserva.'));
        }

        // Validación: no se puede reservar si está fuera de servicio
        if (mesa.estado === MESA_STATES.OUT_OF_SERVICE && estado === MESA_STATES.RESERVED) {
            return err(new BadRequestError('No se puede reservar una mesa fuera de servicio. Primero actívela.'));
        }

        // Si el estado ya es el deseado, retornar éxito sin actualizar (idempotencia)
        if (mesa.estado === estado && (!clienteReserva || mesa.cliente_reserva === clienteReserva)) {
            return ok({
                mesa_id: id,
                numero: mesa.numero,
                estado
            });
        }

        const updated = await this.mesasRepo.updateEstado(id, estado, clienteReserva);
        if (!updated) {
            return err(new BadRequestError('No se pudo actualizar el estado de la mesa.'));
        }

        eventBus.emitEvent('mesa:estado_cambiado', {
            mesaId: id,
            estado,
            mesaNumero: mesa.numero
        });

        return ok({
            mesa_id: id,
            numero: mesa.numero,
            estado
        });
    }

    async remove(id: number): Promise<Result<{ success: boolean; message: string }, AppError>> {
        const mesaResult = await this.getById(id);
        if (mesaResult.isErr()) {
            return err(mesaResult.error);
        }

        const mesa = mesaResult.value;
        if (mesa.estado !== MESA_STATES.AVAILABLE) {
            return err(new BadRequestError('Solo se pueden eliminar mesas que estén en estado "disponible".'));
        }

        await this.mesasRepo.delete(id);
        return ok({ success: true, message: `Mesa #${mesa.numero} eliminada correctamente.` });
    }
}
