import { IMesasRepository, MesaEntity } from '@/repositories/interfaces/IMesasRepository';
import { ICuentaRepository } from '@/repositories/interfaces/ICuentaRepository';
import { AppError, NotFoundError, BadRequestError, ConflictError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';
import { Result, ok, err } from '@/core/result/Result';
import { MESA_STATES, MESA_MESSAGES, type MesaState } from '@/constants/index.js';

export class MesasService {
    constructor(
        private readonly mesasRepo: IMesasRepository,
        private readonly cuentasRepo?: ICuentaRepository
    ) {}

    async getAll(): Promise<Result<MesaEntity[], AppError>> {
        const mesas = await this.mesasRepo.findAll();
        return ok(mesas);
    }

    async getById(id: number): Promise<Result<MesaEntity, NotFoundError>> {
        const mesa = await this.mesasRepo.findById(id);
        if (!mesa) {
            return err(new NotFoundError(MESA_MESSAGES.NOT_FOUND(id)));
        }
        return ok(mesa);
    }

    async create(numero: number, capacidad = 4, zona?: string): Promise<Result<MesaEntity, ConflictError>> {
        const existente = await this.mesasRepo.findByNumero(numero);
        if (existente) {
            return err(new ConflictError(MESA_MESSAGES.DUPLICATE_NUMBER(numero)));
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
            return err(new BadRequestError(MESA_MESSAGES.ONLY_EDIT_WHEN_AVAILABLE));
        }

        // Si se cambia el número, verificar que no exista otra mesa con ese número
        if (numero !== undefined && numero !== mesa.numero) {
            const existente = await this.mesasRepo.findByNumero(numero);
            if (existente) {
                return err(new ConflictError(MESA_MESSAGES.DUPLICATE_NUMBER(numero)));
            }
        }

        const updated = await this.mesasRepo.update(id, numero, capacidad, zona);
        if (!updated) {
            return err(new BadRequestError(MESA_MESSAGES.UPDATE_FAILED));
        }

        return ok(true);
    }

    async updateEstado(id: number, estado: MesaState, clienteReserva?: string | null): Promise<Result<{ mesa_id: number; numero: number; estado: string }, AppError>> {
        const mesaResult = await this.getById(id);
        if (mesaResult.isErr()) {
            return err(mesaResult.error);
        }

        const mesa = mesaResult.value;

        // Validación: no se puede poner fuera de servicio si está reservada
        if (mesa.estado === MESA_STATES.RESERVED && estado === MESA_STATES.OUT_OF_SERVICE) {
            return err(new BadRequestError(MESA_MESSAGES.CANNOT_FOS_RESERVED));
        }

        // Validación: no se puede reservar si está fuera de servicio
        if (mesa.estado === MESA_STATES.OUT_OF_SERVICE && estado === MESA_STATES.RESERVED) {
            return err(new BadRequestError(MESA_MESSAGES.CANNOT_RESERVE_FOS));
        }

        // Validación: no se puede reservar ni poner fuera de servicio una mesa
        // con cuenta/pedido abierto; debe estar disponible primero
        if (
            this.cuentasRepo &&
            (estado === MESA_STATES.RESERVED || estado === MESA_STATES.OUT_OF_SERVICE)
        ) {
            const cuentaAbierta = await this.cuentasRepo.findByMesaId(id);
            if (cuentaAbierta) {
                return err(new BadRequestError(MESA_MESSAGES.CANNOT_RESERVE_OR_FOS_OPEN_ACCOUNT));
            }
        }

        // Si el estado ya es el deseado, retornar éxito sin actualizar (idempotencia)
        if (mesa.estado === estado && (!clienteReserva || mesa.cliente_reserva === clienteReserva)) {
            return ok({
                mesa_id: id,
                numero: mesa.numero,
                estado
            });
        }

        // Conservar el nombre del cliente mientras la mesa esté 'reservada' o
        // 'disponible' (recién liberada, para mostrar para quién era la reserva).
        // Se limpia al entrar a estados de servicio activo. undefined = no tocar.
        const conservaReserva = estado === MESA_STATES.RESERVED || estado === MESA_STATES.AVAILABLE;
        const reservaFinal = conservaReserva ? clienteReserva : null;
        const updated = await this.mesasRepo.updateEstado(id, estado, reservaFinal);
        if (!updated) {
            return err(new BadRequestError(MESA_MESSAGES.STATE_UPDATE_FAILED));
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
            return err(new BadRequestError(MESA_MESSAGES.ONLY_DELETE_WHEN_AVAILABLE));
        }

        await this.mesasRepo.delete(id);
        return ok({ success: true, message: `Mesa #${mesa.numero} eliminada correctamente.` });
    }
}
